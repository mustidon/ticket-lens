FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
RUN useradd --uid 10001 --create-home lens && mkdir /data && chown lens /data
COPY api.py desk.py index.html desk.js desk.css tickets.json ./
ENV TICKET_DB=/data/feedback.sqlite3 PYTHONDONTWRITEBYTECODE=1
USER lens
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "api:app", "--host", "0.0.0.0", "--port", "8000"]
