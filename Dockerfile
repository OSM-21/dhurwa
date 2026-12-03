# صورة الإنتاج: Node 22 + Chromium (لتوليد PDF عربي)
FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium ca-certificates \
 && rm -rf /var/lib/apt/lists/*
ENV CHROME_PATH=/usr/bin/chromium \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build
ENV NODE_ENV=production
# المرفقات تُحفظ في /app/uploads — اربطه بـ Volume حتى لا تضيع مع كل نشر
RUN mkdir -p /app/uploads
EXPOSE 3000
CMD ["sh", "scripts/start.sh"]
