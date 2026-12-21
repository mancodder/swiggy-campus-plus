import random
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session
from app.models import (
    CampusDrop,
    DropParticipant,
    FoodItem,
    HistoricalDemand,
    Order,
    Restaurant,
    User,
)

# High-resolution, category-appropriate Unsplash food photography URLs
IMG = {
    "pizza": "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=800&q=80",
    "pizza_pepperoni": "https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&fit=crop&w=800&q=80",
    "pizza_veg": "https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=800&q=80",
    "garlic_bread": "https://images.unsplash.com/photo-1619535860434-ba1d8fa12536?auto=format&fit=crop&w=800&q=80",
    "burger": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80",
    "burger_veg": "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=800&q=80",
    "fries": "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=800&q=80",
    "biryani": "https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80",
    "biryani_veg": "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=800&q=80",
    "north_indian": "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=800&q=80",
    "paneer": "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=800&q=80",
    "chole": "https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=800&q=80",
    "dal": "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80",
    "noodles": "https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=800&q=80",
    "momos": "https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80",
    "fried_rice": "https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=800&q=80",
    "dosa": "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80",
    "idli": "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80",
    "roll": "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=800&q=80",
    "sandwich": "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=800&q=80",
    "salad_protein": "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=800&q=80",
    "pasta": "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=800&q=80",
    "chicken_bowl": "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?auto=format&fit=crop&w=800&q=80",
}


def seed_database(db: Session) -> None:
    if db.query(Restaurant).count() > 0:
        return

    now = datetime.now(timezone.utc)

    # 1. Seed 20 demonstration Bennett University students
    students_spec = [
        ("Aarav Sharma", "aarav.sharma@bennett.demo", "Block B Hostel", 4800, 220, ["North Indian", "Biryani", "Spicy"], "Any", "Dinner (8 PM - 10 PM)"),
        ("Ananya Verma", "ananya.verma@bennett.demo", "Block A Hostel", 4200, 190, ["South Indian", "Sandwiches", "Pizza"], "Veg", "Dinner (8 PM - 10 PM)"),
        ("Rohan Gupta", "rohan.gupta@bennett.demo", "Block B Hostel", 5200, 250, ["Burgers", "Pizza", "Rolls"], "Non-Veg", "Late Night (10:30 PM - 1 AM)"),
        ("Priya Nair", "priya.nair@bennett.demo", "Block C Hostel", 4000, 180, ["South Indian", "North Indian"], "Veg", "Lunch (12 PM - 2:30 PM)"),
        ("Kabir Malhotra", "kabir.m@bennett.demo", "Block D Hostel", 5500, 260, ["Biryani", "High Protein", "Spicy"], "Non-Veg", "Dinner (8 PM - 10 PM)"),
        ("Ishita Jain", "ishita.j@bennett.demo", "Block A Hostel", 3800, 160, ["Chinese", "Rolls", "Spicy"], "Veg", "Evening Snacks (4:30 PM - 6:30 PM)"),
        ("Vivaan Mehta", "vivaan.m@bennett.demo", "Block B Hostel", 4600, 200, ["Pizza", "Burgers", "Late Night"], "Any", "Late Night (10:30 PM - 1 AM)"),
        ("Diya Kapoor", "diya.k@bennett.demo", "Block C Hostel", 4400, 200, ["Sandwiches", "High Protein", "Salads"], "Veg", "Lunch (12 PM - 2:30 PM)"),
        ("Arjun Reddy", "arjun.r@bennett.demo", "Block D Hostel", 5000, 230, ["Biryani", "Spicy", "South Indian"], "Non-Veg", "Dinner (8 PM - 10 PM)"),
        ("Sneha Iyer", "sneha.i@bennett.demo", "Block A Hostel", 3900, 175, ["South Indian", "North Indian"], "Veg", "Breakfast (8 AM - 10 AM)"),
        ("Siddharth Joshi", "sid.j@bennett.demo", "Block B Hostel", 4700, 210, ["Rolls", "Chinese", "Spicy"], "Non-Veg", "Dinner (8 PM - 10 PM)"),
        ("Meera Kulkarni", "meera.k@bennett.demo", "Block C Hostel", 4100, 180, ["North Indian", "Pizza"], "Veg", "Dinner (8 PM - 10 PM)"),
        ("Devansh Tiwari", "devansh.t@bennett.demo", "Block D Hostel", 3600, 150, ["Rolls", "Burgers", "Budget"], "Any", "Evening Snacks (4:30 PM - 6:30 PM)"),
        ("Riya Bansal", "riya.b@bennett.demo", "Block A Hostel", 4300, 195, ["Chinese", "Pizza", "Spicy"], "Veg", "Late Night (10:30 PM - 1 AM)"),
        ("Karan Chauhan", "karan.c@bennett.demo", "Block B Hostel", 5300, 240, ["Biryani", "High Protein", "North Indian"], "Non-Veg", "Dinner (8 PM - 10 PM)"),
        ("Tanvi Saxena", "tanvi.s@bennett.demo", "Block C Hostel", 4000, 185, ["Sandwiches", "Pizza"], "Veg", "Evening Snacks (4:30 PM - 6:30 PM)"),
        ("Nikhil Yadav", "nikhil.y@bennett.demo", "Block D Hostel", 4500, 200, ["North Indian", "Biryani", "Spicy"], "Non-Veg", "Dinner (8 PM - 10 PM)"),
        ("Pooja Aggarwal", "pooja.a@bennett.demo", "Block A Hostel", 3700, 165, ["North Indian", "South Indian"], "Veg", "Lunch (12 PM - 2:30 PM)"),
        ("Aditya Singh", "aditya.s@bennett.demo", "Block B Hostel", 4900, 220, ["Burgers", "Rolls", "Late Night"], "Any", "Late Night (10:30 PM - 1 AM)"),
        ("Shruti Mishra", "shruti.m@bennett.demo", "Block C Hostel", 4200, 190, ["Chinese", "North Indian", "Spicy"], "Veg", "Dinner (8 PM - 10 PM)"),
    ]

    users = []
    for name, email, loc, budget, max_b, prefs, diet, win in students_spec:
        parts = name.split()
        initials = (parts[0][0] + (parts[1][0] if len(parts) > 1 else "")).upper()
        u = User(
            name=name,
            email=email,
            college="Bennett University, Greater Noida",
            location=loc,
            budget=float(budget),
            max_order_budget=float(max_b),
            preferences=prefs,
            dietary=diet,
            preferred_window=win,
            avatar_initials=initials,
            is_demo=True,
        )
        db.add(u)
        users.append(u)
    db.flush()

    # 2. Seed 8 sample restaurants (demo catalog)
    restaurants_spec = [
        {
            "name": "Domino's Pizza",
            "cuisine": "Pizza",
            "cuisines": ["Pizza", "Italian", "Fast Food"],
            "rating": 4.3,
            "rating_count": "4.8K+",
            "delivery_time_mins": 26,
            "avg_price_for_one": 195,
            "distance_km": 1.9,
            "image_url": IMG["pizza"],
            "banner_tag": "Most Joined Drop",
            "is_veg_only": False,
            "description": "Student-favourite pizzas, garlic breads and late-night combos near Greater Noida.",
            "peak_window": "8 PM – 11 PM",
        },
        {
            "name": "Biryani Blues",
            "cuisine": "Biryani",
            "cuisines": ["Biryani", "Hyderabadi", "North Indian"],
            "rating": 4.5,
            "rating_count": "3.1K+",
            "delivery_time_mins": 30,
            "avg_price_for_one": 185,
            "distance_km": 2.6,
            "image_url": IMG["biryani"],
            "banner_tag": "Spicy Campus Hit",
            "is_veg_only": False,
            "description": "Authentic handi dum biryani bowls packed with aroma, spice and hearty portions.",
            "peak_window": "8 PM – 10 PM",
        },
        {
            "name": "Burger Singh",
            "cuisine": "Burgers",
            "cuisines": ["Burgers", "Fast Food", "Beverages"],
            "rating": 4.2,
            "rating_count": "2.4K+",
            "delivery_time_mins": 24,
            "avg_price_for_one": 155,
            "distance_km": 2.1,
            "image_url": IMG["burger"],
            "banner_tag": "Budget Value",
            "is_veg_only": False,
            "description": "Big Punjabi-style burgers, peri-peri fries and crispy snack boxes made for hostel cravings.",
            "peak_window": "5 PM – 11 PM",
        },
        {
            "name": "Haldiram's Express",
            "cuisine": "North Indian",
            "cuisines": ["North Indian", "Thali", "Street Food"],
            "rating": 4.4,
            "rating_count": "5.2K+",
            "delivery_time_mins": 28,
            "avg_price_for_one": 170,
            "distance_km": 3.0,
            "image_url": IMG["north_indian"],
            "banner_tag": "Pure Veg Thalis",
            "is_veg_only": True,
            "description": "Wholesome North Indian thalis, chole bhature, rajma chawal and paneer bowls.",
            "peak_window": "12 PM – 2 PM & 8 PM",
        },
        {
            "name": "Wok Express",
            "cuisine": "Chinese",
            "cuisines": ["Chinese", "Asian", "Momos"],
            "rating": 4.3,
            "rating_count": "1.9K+",
            "delivery_time_mins": 27,
            "avg_price_for_one": 165,
            "distance_km": 2.3,
            "image_url": IMG["noodles"],
            "banner_tag": "Fiery Wok Bowls",
            "is_veg_only": False,
            "description": "Build-your-own spicy wok bowls, schezwan noodles, crispy chilli paneer and momos.",
            "peak_window": "7 PM – 10:30 PM",
        },
        {
            "name": "Sagar Ratna Kitchen",
            "cuisine": "South Indian",
            "cuisines": ["South Indian", "Tiffin", "Healthy"],
            "rating": 4.5,
            "rating_count": "2.7K+",
            "delivery_time_mins": 22,
            "avg_price_for_one": 140,
            "distance_km": 1.8,
            "image_url": IMG["dosa"],
            "banner_tag": "Pure Veg Classic",
            "is_veg_only": True,
            "description": "Crisp ghee roast dosas, fluffy idlis, sambar vada and light comforting meals.",
            "peak_window": "8 AM – 10 AM & 8 PM",
        },
        {
            "name": "Faasos Wraps & Rolls",
            "cuisine": "Rolls",
            "cuisines": ["Rolls", "Wraps", "North Indian"],
            "rating": 4.2,
            "rating_count": "2.1K+",
            "delivery_time_mins": 21,
            "avg_price_for_one": 145,
            "distance_km": 2.0,
            "image_url": IMG["roll"],
            "banner_tag": "Late Night Open",
            "is_veg_only": False,
            "description": "Stuffed kathi rolls, tikka wraps and protein-rich masala bowls built for desk eating.",
            "peak_window": "9 PM – 1 AM",
        },
        {
            "name": "FreshPress Cafe",
            "cuisine": "Sandwiches",
            "cuisines": ["Sandwiches", "Salads", "High Protein"],
            "rating": 4.4,
            "rating_count": "1.1K+",
            "delivery_time_mins": 23,
            "avg_price_for_one": 175,
            "distance_km": 1.7,
            "image_url": IMG["sandwich"],
            "banner_tag": "High Protein Picks",
            "is_veg_only": False,
            "description": "Grilled sourdough sandwiches, peri-peri chicken bowls and paneer macro boxes.",
            "peak_window": "12 PM – 6 PM",
        },
    ]

    restaurants = []
    rest_by_name = {}
    for spec in restaurants_spec:
        r = Restaurant(**spec, is_open=True, external_source="demo")
        db.add(r)
        restaurants.append(r)
        rest_by_name[spec["name"]] = r
    db.flush()

    # 3. Seed 36+ realistic food items
    # tuple: (rest_name, name, desc, category, price, orig_price, is_veg, is_spicy, is_high_protein, is_late_night, is_filling, serves, rating, prep, kcal, protein, img_key)
    items_spec = [
        # Domino's Pizza (5)
        ("Domino's Pizza", "Peppy Paneer Pizza (Med)", "Spiced paneer chunks, crisp capsicum and fiery red paprika on cheesy crust.", "Pizza", 199, 259, True, True, False, True, True, 2, 4.4, 24, 610, 21, "pizza_veg"),
        ("Domino's Pizza", "Margherita Cheese Burst", "Classic gooey mozzarella pizza with signature tangy herb tomato sauce.", "Pizza", 149, 199, True, False, False, True, True, 1, 4.3, 20, 520, 17, "pizza"),
        ("Domino's Pizza", "Indi Tandoori Chicken Pizza", "Smoky tandoori chicken, onion, mint mayo swirl and green chilli kick.", "Pizza", 219, 289, False, True, True, True, True, 2, 4.5, 26, 650, 29, "pizza_pepperoni"),
        ("Domino's Pizza", "Stuffed Garlic Breadsticks", "Freshly baked garlic bread loaded with corn, jalapenos and molten cheese.", "Sides", 129, 159, True, True, False, True, False, 2, 4.4, 18, 390, 11, "garlic_bread"),
        ("Domino's Pizza", "Squad 3-Pizza Feast Box", "Value combo of 3 regular pizzas crafted for hostel study nights.", "Combos", 449, 599, True, False, False, True, True, 3, 4.5, 28, 1450, 48, "pizza"),

        # Biryani Blues (5)
        ("Biryani Blues", "Hyderabadi Chicken Dum Biryani Bowl", "Fiery masala marinated chicken layered with fragrant saffron basmati rice & raita.", "Biryani", 189, 249, False, True, True, True, True, 1, 4.6, 26, 640, 31, "biryani"),
        ("Biryani Blues", "Fiery Paneer 65 Biryani Bowl", "Crispy spicy paneer 65 tossed over aromatic dum-cooked biryani rice.", "Biryani", 179, 229, True, True, True, True, True, 1, 4.4, 25, 580, 22, "biryani_veg"),
        ("Biryani Blues", "Subz Nizami Veg Biryani", "Slow-cooked spiced vegetables with mint, caramelised onions & cooling raita.", "Biryani", 149, 189, True, True, False, True, True, 1, 4.3, 24, 520, 13, "biryani_veg"),
        ("Biryani Blues", "Boneless Chicken Bonanza Biryani", "Extra tender boneless spicy chicken chunks packed with protein and masala.", "Biryani", 229, 299, False, True, True, True, True, 1, 4.6, 28, 690, 38, "biryani"),
        ("Biryani Blues", "Royal Handi for 3 (Veg)", "Shareable handi of Hyderabadi veg biryani with 3 raitas and mirchi ka salan.", "Combos", 469, 599, True, True, False, True, True, 3, 4.5, 32, 1520, 36, "biryani_veg"),

        # Burger Singh (5)
        ("Burger Singh", "Udta Punjab 2.0 Chicken Burger", "Juicy spicy masala chicken patty with makhani chilli glaze and crisp lettuce.", "Burgers", 149, 189, False, True, True, True, True, 1, 4.4, 18, 510, 24, "burger"),
        ("Burger Singh", "United States of Punjab Veg Burger", "Crispy spiced veg patty stacked with jalapenos, cheese and tandoori sauce.", "Burgers", 109, 139, True, True, False, True, True, 1, 4.2, 16, 440, 12, "burger_veg"),
        ("Burger Singh", "Amritsari Murgh Makhani Meal", "Spicy chicken burger + peri-peri fries + chilled masala cola combo.", "Combos", 199, 269, False, True, True, True, True, 1, 4.4, 20, 740, 27, "burger"),
        ("Burger Singh", "Chilli Peri-Peri Fries (Large)", "Crisp golden fries tossed in tangy fiery campus-favourite peri-peri dust.", "Sides", 99, 129, True, True, False, True, False, 2, 4.3, 14, 380, 5, "fries"),
        ("Burger Singh", "Dilli-6 Double Cheese Crunch", "Double crunchy paneer-aloo patty topped with melted cheddar & mint mayo.", "Burgers", 139, 179, True, False, False, True, True, 1, 4.2, 18, 530, 15, "burger_veg"),

        # Haldiram's Express (5)
        ("Haldiram's Express", "Special Deluxe Veg Thali", "Dal makhani, shahi paneer, seasonal sabzi, jeera rice, 2 butter naans & sweet.", "Thali", 199, 249, True, False, True, False, True, 1, 4.5, 25, 760, 23, "north_indian"),
        ("Haldiram's Express", "Punjabi Chole Bhature (2 pcs)", "Tangy spicy Amritsari chole paired with two fluffy bhature and pickled onion.", "North Indian", 139, 169, True, True, False, False, True, 1, 4.6, 20, 620, 15, "chole"),
        ("Haldiram's Express", "Kadhai Paneer Rice Bowl", "Boldly spiced kadhai paneer & bell peppers served over steamed basmati rice.", "North Indian", 169, 209, True, True, True, True, True, 1, 4.4, 22, 540, 22, "paneer"),
        ("Haldiram's Express", "Homestyle Rajma Chawal Bowl", "Comforting slow-simmered red kidney bean curry with fluffy jeera rice.", "North Indian", 129, 159, True, False, True, True, True, 1, 4.5, 18, 490, 18, "dal"),
        ("Haldiram's Express", "Dal Makhani & 3 Butter Roti", "Creamy overnight-simmered black lentils with three soft whole-wheat rotis.", "North Indian", 159, 199, True, False, False, True, True, 1, 4.4, 22, 560, 17, "dal"),

        # Wok Express (5)
        ("Wok Express", "Spicy Schezwan Hakka Noodles", "Wok-tossed smoky noodles coated in house red chilli schezwan garlic sauce.", "Chinese", 149, 189, True, True, False, True, True, 1, 4.3, 19, 490, 11, "noodles"),
        ("Wok Express", "Chilli Paneer Fried Rice Bowl", "Crisp paneer tossed in hot soy-chilli sauce paired with burnt garlic rice.", "Chinese", 179, 229, True, True, True, True, True, 1, 4.4, 22, 600, 21, "fried_rice"),
        ("Wok Express", "Fiery Kurkure Veg Momos (8 pcs)", "Crunchy golden momos served with signature spicy red Himalayan chutney.", "Momos", 129, 159, True, True, False, True, False, 1, 4.5, 16, 410, 10, "momos"),
        ("Wok Express", "Pepper Chicken Kung Pao Bowl", "Protein-packed chicken cubes tossed with peanuts, dried chillies & rice.", "Chinese", 195, 249, False, True, True, True, True, 1, 4.5, 23, 570, 32, "chicken_bowl"),
        ("Wok Express", "Midnight Wok Trio Box (Serves 3)", "Schezwan noodles, veg fried rice, and 8 spicy momos for hostel squads.", "Combos", 419, 549, True, True, False, True, True, 3, 4.4, 27, 1480, 32, "noodles"),

        # Sagar Ratna Kitchen (4)
        ("Sagar Ratna Kitchen", "Mysore Masala Dosa", "Crisp crepe layered with fiery red garlic chutney and spiced potato filling.", "South Indian", 139, 169, True, True, False, False, True, 1, 4.6, 18, 430, 10, "dosa"),
        ("Sagar Ratna Kitchen", "Rava Onion Paneer Dosa", "Crunchy semolina dosa stuffed with mildly spiced paneer, onion and chillies.", "South Indian", 159, 199, True, True, True, False, True, 1, 4.4, 20, 470, 16, "dosa"),
        ("Sagar Ratna Kitchen", "Steamed Idli Sambar (3 pcs)", "Light fluffy rice cakes served with piping hot lentil sambar & coconut chutney.", "South Indian", 99, 129, True, False, False, False, False, 1, 4.5, 14, 310, 11, "idli"),
        ("Sagar Ratna Kitchen", "Ghee Podi Uttapam", "Thick savoury pancake topped with spicy gun-powder podi and pure cow ghee.", "South Indian", 129, 159, True, True, False, False, True, 1, 4.4, 17, 420, 12, "idli"),

        # Faasos Wraps & Rolls (4)
        ("Faasos Wraps & Rolls", "Double Chicken Tikka Roll", "Char-grilled spicy chicken tikka rolled inside flaky laccha paratha & onions.", "Rolls", 169, 219, False, True, True, True, True, 1, 4.4, 18, 520, 30, "roll"),
        ("Faasos Wraps & Rolls", "Chilli Paneer Cheese Melt Wrap", "Spicy paneer cubes drizzled with fiery chipotle & molten cheese in a wrap.", "Rolls", 149, 189, True, True, True, True, True, 1, 4.3, 17, 480, 19, "roll"),
        ("Faasos Wraps & Rolls", "Masala Egg Double Roll", "Two masala-spiced omelettes wrapped with green chutney & pickled onions.", "Rolls", 119, 149, False, True, True, True, True, 1, 4.3, 15, 430, 19, "roll"),
        ("Faasos Wraps & Rolls", "Fiery Bhuna Chicken Overload Box", "Hearty rice & spicy slow-cooked bhuna chicken bowl ideal for dinner.", "Bowls", 189, 239, False, True, True, True, True, 1, 4.5, 22, 590, 34, "chicken_bowl"),

        # FreshPress Cafe (4)
        ("FreshPress Cafe", "Grilled Peri-Peri Chicken Bowl", "Lean herb-grilled chicken breast, quinoa rice, roasted veggies & high protein dip.", "High Protein", 199, 259, False, True, True, True, True, 1, 4.6, 20, 460, 42, "salad_protein"),
        ("FreshPress Cafe", "Tandoori Paneer Protein Sandwich", "Toasted multigrain sourdough packed with 120g grilled paneer & mint yoghurt.", "Sandwiches", 149, 189, True, True, True, True, True, 1, 4.4, 16, 440, 26, "sandwich"),
        ("FreshPress Cafe", "Mediterranean Chickpea Power Salad", "Crunchy veggies, spiced chickpeas, feta crumbles & zesty lemon dressing.", "Salads", 139, 179, True, False, True, False, False, 1, 4.3, 15, 360, 16, "salad_protein"),
        ("FreshPress Cafe", "Creamy Arrabbiata Penne Pasta", "Al dente penne tossed in spicy roasted garlic chilli tomato sauce & herbs.", "Pasta", 179, 219, True, True, False, True, True, 1, 4.3, 21, 510, 14, "pasta"),
    ]

    food_items_by_rest = {}
    all_food_items = []
    for row in items_spec:
        r_name, name, desc, cat, price, orig, is_veg, is_spicy, is_hp, is_ln, is_fill, serves, rating, prep, kcal, prot, img_k = row
        rest = rest_by_name[r_name]
        fi = FoodItem(
            restaurant_id=rest.id,
            name=name,
            description=desc,
            category=cat,
            price=float(price),
            original_price=float(orig),
            is_veg=is_veg,
            is_spicy=is_spicy,
            is_high_protein=is_hp,
            is_late_night=is_ln,
            is_filling=is_fill,
            serves=serves,
            rating=rating,
            prep_time_mins=prep,
            calories=kcal,
            protein_g=prot,
            image_url=IMG[img_k],
            availability=True,
        )
        db.add(fi)
        all_food_items.append(fi)
        food_items_by_rest.setdefault(r_name, []).append(fi)
    db.flush()

    # 4. Seed 8 Active Campus Drops (matches dashboard KPI "08")
    drops_spec = [
        ("Domino's Night Pizza Run", "Domino's Pizza", "Pizza", "Block B Hostel Gate", "Dinner (8 PM - 10 PM)", 20, 12, 9, users[2]),
        ("Biryani Blues Block B Feast", "Biryani Blues", "Biryani", "Block B Hostel Gate", "Dinner (8 PM - 10 PM)", 16, 11, 22, users[4]),
        ("Burger Singh Exam Fuel Drop", "Burger Singh", "Burgers", "Central Library Courtyard", "Late Night (10:30 PM - 1 AM)", 15, 9, 34, users[6]),
        ("Haldiram's Pure Veg Dinner", "Haldiram's Express", "North Indian", "Block A Hostel Gate", "Dinner (8 PM - 10 PM)", 14, 10, 18, users[1]),
        ("Wok Express Spicy Squad", "Wok Express", "Chinese", "Block C Hostel Gate", "Dinner (8 PM - 10 PM)", 12, 8, 28, users[5]),
        ("Faasos Late-Night Roll Drop", "Faasos Wraps & Rolls", "Rolls", "Block D Hostel Gate", "Late Night (10:30 PM - 1 AM)", 14, 7, 42, users[10]),
        ("Sagar Ratna Light Dinner", "Sagar Ratna Kitchen", "South Indian", "Block A Hostel Gate", "Dinner (8 PM - 10 PM)", 12, 6, 39, users[3]),
        ("FreshPress Gym Macro Drop", "FreshPress Cafe", "High Protein", "Sports Complex Lounge", "Dinner (8 PM - 10 PM)", 10, 6, 47, users[7]),
    ]

    drops = []
    for gname, r_name, cat, loc, window, target, curr_count, mins_left, creator in drops_spec:
        rest = rest_by_name[r_name]
        drop = CampusDrop(
            group_name=gname,
            restaurant_id=rest.id,
            restaurant_name=rest.name,
            category=cat,
            creator_id=creator.id,
            pickup_location=loc,
            ordering_window=window,
            target_participants=target,
            current_participants=curr_count,
            status="active",
            created_at=now - timedelta(minutes=20),
            expiry_time=now + timedelta(minutes=mins_left),
        )
        db.add(drop)
        db.flush()
        drops.append(drop)

        # Seed sample participants (skip user[0] Aarav so the demo flow lets him join fresh!)
        candidate_users = [u for u in users[1:] if u.id != creator.id]
        chosen_users = [creator] + candidate_users[: max(0, curr_count - 1)]
        menu = food_items_by_rest[r_name]
        for idx, pu in enumerate(chosen_users):
            pick = menu[idx % len(menu)]
            qty = 1 if idx % 4 != 0 else 2
            dp = DropParticipant(
                drop_id=drop.id,
                user_id=pu.id,
                order_total=round(pick.price * qty, 2),
                selected_items=[{
                    "food_item_id": pick.id,
                    "name": pick.name,
                    "price": pick.price,
                    "qty": qty,
                    "is_veg": pick.is_veg,
                    "image_url": pick.image_url,
                }],
                checked_out=(idx < curr_count - 2),
                joined_at=now - timedelta(minutes=max(2, 18 - idx)),
            )
            db.add(dp)

    # 5. Seed realistic past orders for Aarav Sharma (users[0]) so Smart Savings is immediately rich
    primary_user = users[0]
    past_orders_spec = [
        (2, "Biryani Blues", 189, 3.0, 7.0, 15.0, 184.0, 47.0, True),
        (5, "Domino's Pizza", 199, 2.5, 7.0, 18.0, 190.5, 50.5, True),
        (8, "Haldiram's Express", 169, 3.0, 7.0, 14.0, 165.0, 46.0, True),
        (11, "Wok Express", 179, 35.0, 7.0, 0.0, 221.0, 0.0, False),
        (14, "Faasos Wraps & Rolls", 169, 3.5, 7.0, 12.0, 165.5, 43.5, True),
        (18, "Burger Singh", 199, 3.0, 7.0, 16.0, 193.0, 48.0, True),
        (22, "Biryani Blues", 229, 35.0, 7.0, 0.0, 271.0, 0.0, False),
        (26, "FreshPress Cafe", 199, 3.5, 7.0, 12.0, 197.5, 43.5, True),
    ]
    for days_ago, r_name, sub, deliv, plat, disc, total, sav, is_grp in past_orders_spec:
        rest = rest_by_name[r_name]
        sample_item = food_items_by_rest[r_name][0]
        db.add(Order(
            user_id=primary_user.id,
            drop_id=drops[0].id if is_grp else None,
            restaurant_id=rest.id,
            restaurant_name=r_name,
            items=[{
                "food_item_id": sample_item.id,
                "name": sample_item.name,
                "price": sample_item.price,
                "qty": 1,
                "is_veg": sample_item.is_veg,
            }],
            subtotal=sub,
            delivery_fee=deliv,
            platform_fee=plat,
            discount=disc,
            total=total,
            estimated_savings=sav,
            is_group_order=is_grp,
            status="completed_demo",
            created_at=now - timedelta(days=days_ago),
        ))

    # 6. Seed 28 days of synthetic historical demand across 5 meal periods for Scikit-learn forecasting
    rng = random.Random(42)
    base_date = now.date() - timedelta(days=28)
    period_baselines = {
        "Breakfast": 28,
        "Lunch": 62,
        "Evening Snacks": 46,
        "Dinner": 112,
        "Late Night": 68,
    }
    cuisine_weights = [
        ("North Indian", "Haldiram's Express", 0.21, 172),
        ("Pizza", "Domino's Pizza", 0.17, 215),
        ("Biryani", "Biryani Blues", 0.16, 196),
        ("Chinese", "Wok Express", 0.13, 175),
        ("Burgers", "Burger Singh", 0.11, 162),
        ("Rolls", "Faasos Wraps & Rolls", 0.09, 154),
        ("South Indian", "Sagar Ratna Kitchen", 0.07, 138),
        ("Sandwiches", "FreshPress Cafe", 0.06, 182),
    ]

    for day_offset in range(28):
        dt = base_date + timedelta(days=day_offset)
        dow = dt.weekday()
        is_wknd = dow >= 5
        date_str = dt.strftime("%Y-%m-%d")
        for period, base_orders in period_baselines.items():
            # Weekend & exam-week bump simulation
            mult = 1.0
            if is_wknd and period in ("Dinner", "Late Night", "Evening Snacks"):
                mult = 1.24
            elif dow in (4,) and period == "Late Night":
                mult = 1.32
            elif is_wknd and period == "Breakfast":
                mult = 0.78
            total_slot_orders = max(12, int(round(base_orders * mult + rng.gauss(0, base_orders * 0.08))))

            for cuisine, r_name, share, base_aov in cuisine_weights:
                c_orders = max(1, int(round(total_slot_orders * share * rng.uniform(0.82, 1.18))))
                grp_rate = 0.44 if period in ("Dinner", "Late Night") else 0.28
                grp_cnt = min(c_orders, max(0, int(round(c_orders * grp_rate * rng.uniform(0.8, 1.2)))))
                aov = round(base_aov * rng.uniform(0.93, 1.12), 2)
                db.add(HistoricalDemand(
                    date_str=date_str,
                    day_of_week=dow,
                    is_weekend=is_wknd,
                    meal_period=period,
                    cuisine=cuisine,
                    restaurant_name=r_name,
                    order_count=c_orders,
                    group_orders_count=grp_cnt,
                    avg_order_value=aov,
                    campus_location="Bennett University",
                ))

    db.commit()
