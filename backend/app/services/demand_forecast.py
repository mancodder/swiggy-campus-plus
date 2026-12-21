from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any, Dict, List
import numpy as np
from sklearn.linear_model import Ridge
from sklearn.preprocessing import OneHotEncoder
from sqlalchemy.orm import Session
from app.models import HistoricalDemand


MEAL_PERIODS = ["Breakfast", "Lunch", "Evening Snacks", "Dinner", "Late Night"]
PERIOD_WINDOWS = {
    "Breakfast": "7:30 AM – 10:00 AM",
    "Lunch": "12:00 PM – 2:30 PM",
    "Evening Snacks": "4:30 PM – 6:30 PM",
    "Dinner": "8:00 PM – 10:00 PM",
    "Late Night": "10:30 PM – 1:30 AM",
}


def _build_features(records: List[HistoricalDemand], encoder: OneHotEncoder | None = None):
    cats = [[r.meal_period] for r in records]
    if encoder is None:
        encoder = OneHotEncoder(sparse_output=False, handle_unknown="ignore")
        cat_mat = encoder.fit_transform(cats)
    else:
        cat_mat = encoder.transform(cats)

    num_rows = []
    for r in records:
        dow = r.day_of_week
        angle = 2 * np.pi * dow / 7.0
        num_rows.append([
            1.0 if r.is_weekend else 0.0,
            np.sin(angle),
            np.cos(angle),
            1.0 if r.meal_period == "Dinner" and r.is_weekend else 0.0,
            1.0 if r.meal_period == "Late Night" and dow in (4, 5) else 0.0,
        ])
    X = np.hstack([cat_mat, np.array(num_rows, dtype=float)])
    return X, encoder


def generate_pulse_analytics(db: Session, target_day: str = "next_day") -> Dict[str, Any]:
    rows = db.query(HistoricalDemand).order_by(HistoricalDemand.date_str.asc()).all()
    if not rows:
        return {
            "is_simulated": True,
            "data_label": "Simulated Demonstration Data",
            "model_info": {"name": "Ridge Regression", "status": "insufficient_data"},
            "data_quality": {},
            "summary": {},
            "meal_period_forecast": [],
            "cuisine_breakdown": [],
            "restaurant_demand": [],
            "daily_trend": [],
            "restaurant_insights": [],
        }

    # Check date completeness (identify partial days with < 5 meal periods recorded)
    periods_per_date: Dict[str, set] = defaultdict(set)
    for r in rows:
        periods_per_date[r.date_str].add(r.meal_period)

    all_dates_sorted = sorted(periods_per_date.keys())
    complete_dates = [d for d in all_dates_sorted if len(periods_per_date[d]) >= len(MEAL_PERIODS)]
    partial_dates = [d for d in all_dates_sorted if len(periods_per_date[d]) < len(MEAL_PERIODS)]

    # Check missing calendar gaps inside the complete date span
    missing_dates = []
    if len(complete_dates) >= 2:
        start_dt = datetime.strptime(complete_dates[0], "%Y-%m-%d").date()
        end_dt = datetime.strptime(complete_dates[-1], "%Y-%m-%d").date()
        cursor = start_dt
        complete_set = set(complete_dates)
        while cursor <= end_dt:
            ds = cursor.strftime("%Y-%m-%d")
            if ds not in complete_set and ds not in partial_dates:
                missing_dates.append(ds)
            cursor += timedelta(days=1)

    complete_date_set = set(complete_dates)

    # Aggregate strictly COMPLETE days for Ridge Regression training so sparse live checkout
    # rows never bias historical averages or RMSE!
    daily_period_map: Dict[tuple, Dict[str, Any]] = {}
    for r in rows:
        if r.date_str not in complete_date_set:
            continue
        key = (r.date_str, r.meal_period)
        if key not in daily_period_map:
            daily_period_map[key] = {
                "date_str": r.date_str,
                "day_of_week": r.day_of_week,
                "is_weekend": r.is_weekend,
                "meal_period": r.meal_period,
                "order_count": 0,
                "group_orders_count": 0,
                "weighted_aov_sum": 0.0,
            }
        daily_period_map[key]["order_count"] += r.order_count
        daily_period_map[key]["group_orders_count"] += r.group_orders_count
        daily_period_map[key]["weighted_aov_sum"] += r.avg_order_value * r.order_count

    agg_items = [
        HistoricalDemand(
            date_str=v["date_str"],
            day_of_week=v["day_of_week"],
            is_weekend=v["is_weekend"],
            meal_period=v["meal_period"],
            cuisine="All",
            restaurant_name="All",
            order_count=v["order_count"],
            group_orders_count=v["group_orders_count"],
            avg_order_value=v["weighted_aov_sum"] / max(1, v["order_count"]),
        )
        for v in sorted(daily_period_map.values(), key=lambda x: (x["date_str"], MEAL_PERIODS.index(x["meal_period"]) if x["meal_period"] in MEAL_PERIODS else 99))
    ]

    X, encoder = _build_features(agg_items)
    y = np.array([a.order_count for a in agg_items], dtype=float)

    model = Ridge(alpha=1.5)
    model.fit(X, y)
    preds_train = model.predict(X)
    residuals = y - preds_train
    rmse = float(np.sqrt(np.mean(residuals ** 2)))
    r2_score = float(model.score(X, y))

    period_stds: Dict[str, float] = {}
    for mp in MEAL_PERIODS:
        mp_res = [residuals[i] for i, a in enumerate(agg_items) if a.meal_period == mp]
        period_stds[mp] = float(np.std(mp_res)) if len(mp_res) > 2 else max(rmse * 0.6, 4.0)

    # Forecast target date relative to latest COMPLETE day
    latest_date = datetime.strptime(complete_dates[-1], "%Y-%m-%d")
    if target_day == "weekend":
        days_ahead = (5 - latest_date.weekday()) % 7 or 7
        forecast_dt = latest_date + timedelta(days=days_ahead)
        forecast_label = f"Upcoming Weekend ({forecast_dt.strftime('%a, %d %b')})"
    else:
        forecast_dt = latest_date + timedelta(days=1)
        forecast_label = f"Next Day Forecast ({forecast_dt.strftime('%a, %d %b')})"

    forecast_rows = [
        HistoricalDemand(
            date_str=forecast_dt.strftime("%Y-%m-%d"),
            day_of_week=forecast_dt.weekday(),
            is_weekend=forecast_dt.weekday() >= 5,
            meal_period=mp,
            cuisine="All",
            restaurant_name="All",
            order_count=0,
            group_orders_count=0,
            avg_order_value=0.0,
        )
        for mp in MEAL_PERIODS
    ]
    X_future, _ = _build_features(forecast_rows, encoder=encoder)
    y_future = np.maximum(5.0, model.predict(X_future))

    hist_period_avgs = {}
    for mp in MEAL_PERIODS:
        vals = [a.order_count for a in agg_items if a.meal_period == mp]
        hist_period_avgs[mp] = round(float(np.mean(vals)), 1) if vals else 0.0

    meal_period_forecast = []
    for i, mp in enumerate(MEAL_PERIODS):
        pred = round(float(y_future[i]), 0)
        std = max(period_stds[mp], 3.5)
        lower = max(4, int(round(pred - 1.28 * std)))
        upper = int(round(pred + 1.28 * std))
        hist_avg = hist_period_avgs[mp]
        uplift_pct = round(((pred - hist_avg) / max(hist_avg, 1.0)) * 100, 1)
        half_width = round((upper - lower) / 2.0, 1)
        # Honest statistical uncertainty metric (NOT falsely called "model accuracy"!)
        relative_spread_pct = round((half_width / max(pred, 1.0)) * 100, 1)

        meal_period_forecast.append({
            "meal_period": mp,
            "time_window": PERIOD_WINDOWS[mp],
            "predicted_orders": int(pred),
            "historical_avg": hist_avg,
            "lower_bound": lower,
            "upper_bound": upper,
            "interval_label": "80% prediction interval",
            "relative_spread_pct": relative_spread_pct,
            "uplift_vs_avg_pct": uplift_pct,
            "demand_level": (
                "Peak"
                if pred >= np.percentile(y_future, 75)
                else ("High" if pred >= np.mean(y_future) else "Moderate")
            ),
        })

    # Breakdowns across ALL stored rows (noting partial today separately)
    cuisine_totals: Dict[str, int] = defaultdict(int)
    rest_totals: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"orders": 0, "group_orders": 0, "aov_sum": 0.0})
    daily_totals: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"orders": 0, "group_orders": 0, "aov_sum": 0.0})

    total_orders = 0
    total_group_orders = 0
    total_rev = 0.0

    for r in rows:
        cuisine_totals[r.cuisine] += r.order_count
        rest_totals[r.restaurant_name]["orders"] += r.order_count
        rest_totals[r.restaurant_name]["group_orders"] += r.group_orders_count
        rest_totals[r.restaurant_name]["aov_sum"] += r.avg_order_value * r.order_count

        daily_totals[r.date_str]["orders"] += r.order_count
        daily_totals[r.date_str]["group_orders"] += r.group_orders_count
        daily_totals[r.date_str]["aov_sum"] += r.avg_order_value * r.order_count

        total_orders += r.order_count
        total_group_orders += r.group_orders_count
        total_rev += r.avg_order_value * r.order_count

    cuisine_breakdown = sorted(
        [
            {
                "cuisine": c,
                "orders": cnt,
                "share_pct": round(cnt * 100.0 / max(1, total_orders), 1),
            }
            for c, cnt in cuisine_totals.items()
        ],
        key=lambda x: x["orders"],
        reverse=True,
    )

    restaurant_demand = sorted(
        [
            {
                "restaurant_name": name,
                "orders": stats["orders"],
                "group_orders": stats["group_orders"],
                "group_share_pct": round(stats["group_orders"] * 100.0 / max(1, stats["orders"]), 1),
                "avg_order_value": round(stats["aov_sum"] / max(1, stats["orders"]), 0),
            }
            for name, stats in rest_totals.items()
        ],
        key=lambda x: x["orders"],
        reverse=True,
    )

    # Trend chart strictly uses COMPLETE sorted days so partial today never causes a fake cliff to 1!
    daily_trend = [
        {
            "date": d[5:],
            "full_date": d,
            "total_orders": daily_totals[d]["orders"],
            "group_orders": daily_totals[d]["group_orders"],
            "individual_orders": max(0, daily_totals[d]["orders"] - daily_totals[d]["group_orders"]),
            "avg_order_value": round(daily_totals[d]["aov_sum"] / max(1, daily_totals[d]["orders"]), 0),
        }
        for d in complete_dates[-14:]
    ]

    peak_period = max(meal_period_forecast, key=lambda x: x["predicted_orders"])
    late_period = next((m for m in meal_period_forecast if m["meal_period"] == "Late Night"), None)
    top_rest = restaurant_demand[0] if restaurant_demand else None
    top_cuisine = cuisine_breakdown[0] if cuisine_breakdown else None

    insights = [
        {
            "type": "peak_window",
            "title": "Peak Campus Demand Window",
            "message": (
                f"Your restaurant may experience higher demand during {peak_period['time_window']} "
                f"({peak_period['predicted_orders']} predicted orders vs {peak_period['historical_avg']} historical avg; "
                f"80% prediction interval: {peak_period['lower_bound']}–{peak_period['upper_bound']})."
            ),
            "metric": f"{peak_period['predicted_orders']} est. orders",
            "explanation": (
                f"Driven by {forecast_dt.strftime('%A')} day-of-week effect and the "
                f"{peak_period['meal_period']} baseline across {len(complete_dates)} complete simulated days."
            ),
        },
    ]
    if top_rest and top_cuisine:
        insights.append({
            "type": "cuisine_opportunity",
            "title": "High-Conversion Campus Combo Opportunity",
            "message": (
                f"{top_cuisine['cuisine']} leads with {top_cuisine['share_pct']}% of simulated orders. "
                f"{top_rest['restaurant_name']} sees {top_rest['group_share_pct']}% group-order participation."
            ),
            "metric": f"{top_cuisine['share_pct']}% share",
            "explanation": "Ranked by total simulated order volume summed across all complete and partial cohort records.",
        })
    if late_period:
        insights.append({
            "type": "late_night",
            "title": "Late-Night Hostel Cluster Signal",
            "message": (
                f"Study-night orders ({late_period['time_window']}) are forecast at "
                f"{late_period['predicted_orders']} orders (80% interval: {late_period['lower_bound']}–{late_period['upper_bound']}; "
                f"±{late_period['relative_spread_pct']}% spread)."
            ),
            "metric": f"±{late_period['relative_spread_pct']}% spread",
            "explanation": "80% prediction interval reflects historical residual spread — NOT model accuracy.",
        })

    return {
        "is_simulated": True,
        "data_label": "Simulated Demonstration Data — Bennett University Campus Cohort",
        "forecast_label": forecast_label,
        "data_quality": {
            "date_range": f"{complete_dates[0]} to {complete_dates[-1]}",
            "complete_days": len(complete_dates),
            "partial_days_excluded_from_fit": partial_dates,
            "missing_dates_count": len(missing_dates),
            "live_checkout_orders_today": sum(daily_totals[d]["orders"] for d in partial_dates),
        },
        "model_info": {
            "name": "Scikit-learn Ridge Regression (alpha=1.5)",
            "features": "One-hot meal period, cyclical day-of-week (sin/cos), weekend interaction",
            "training_samples": len(agg_items),
            "r2_score": round(r2_score, 3),
            "rmse_orders": round(rmse, 2),
            "interval_method": "80% prediction interval (±1.28 × residual std)",
            "interval_note": (
                "An 80% prediction interval indicates the range expected to contain ~80% of future "
                "observations under stationary errors — it is NOT an 80% model accuracy score."
            ),
        },
        "summary": {
            "total_orders": total_orders,
            "total_group_orders": total_group_orders,
            "group_participation_pct": round(total_group_orders * 100.0 / max(1, total_orders), 1),
            "avg_order_value": round(total_rev / max(1, total_orders), 0),
            "peak_period": peak_period["meal_period"],
            "peak_window": peak_period["time_window"],
            "top_cuisine": top_cuisine["cuisine"] if top_cuisine else "North Indian",
            "top_restaurant": top_rest["restaurant_name"] if top_rest else "Domino's Pizza",
        },
        "meal_period_forecast": meal_period_forecast,
        "cuisine_breakdown": cuisine_breakdown,
        "restaurant_demand": restaurant_demand,
        "daily_trend": daily_trend,
        "restaurant_insights": insights,
    }
