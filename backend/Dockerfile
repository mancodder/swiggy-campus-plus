FROM python:3.12-slim

WORKDIR /app

COPY requirements.txt .
RUN python -m pip install --no-cache-dir --upgrade pip && python -m pip install --no-cache-dir -r requirements.txt

COPY app ./app

# Create a non-root user (required/recommended on Hugging Face Spaces)
RUN useradd -m -u 1000 user && chown -R user:user /app
USER user

ENV DATABASE_URL=sqlite:////app/swiggy_campus.db
ENV CORS_ORIGINS=*
ENV AI_PROVIDER=auto
ENV SWIGGY_MCP_URL=https://mcp.swiggy.com/food

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
