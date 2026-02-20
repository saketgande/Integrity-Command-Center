FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application
COPY app.py .

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD python -c "import psycopg2; psycopg2.connect(host='postgres', database='integrity_command_center', user='icc_user', password='icc_password')" || exit 1

CMD ["python", "-u", "app.py"]
