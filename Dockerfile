# 1. Build the web app
FROM node:22-alpine AS web
WORKDIR /web
COPY web/package.json ./
RUN npm install --no-audit --no-fund
COPY web/build.mjs ./
COPY web/src ./src
COPY web/public ./public
RUN npm run build

# 2. Run the API, which also serves the web app
FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1
WORKDIR /srv
COPY backend/requirements.txt ./
# Retries ride out a slow or flaky connection to the package index.
RUN pip install --no-cache-dir --retries 10 --timeout 120 -r requirements.txt
COPY backend/app ./app
COPY --from=web /web/dist ./static
RUN useradd --system app && mkdir /data && chown app /data
USER app
EXPOSE 3000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-3000}"]
