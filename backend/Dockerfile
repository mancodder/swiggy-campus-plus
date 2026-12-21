FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN python -m pip install --no-cache-dir --upgrade pip && python -m pip install --no-cache-dir -r requirements.txt

COPY app ./app

ENV DATABASE_URL=sqlite:////tmp/swiggy_campus.db
ENV CORS_ORIGINS=*
ENV AI_PROVIDER=auto
ENV SWIGGY_MCP_URL=https://mcp.swiggy.com/food
ENV PYTHONUNBUFFERED=1

EXPOSE 8000

CMD ["sh", "-c", "echo Starting uvicorn on port ${PORT:-8000} && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
