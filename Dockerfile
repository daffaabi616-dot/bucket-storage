FROM node:20-alpine

WORKDIR /app

# Aplikasi tidak memakai dependensi eksternal (hanya modul bawaan Node.js)
COPY package.json ./
COPY server.js ./
COPY src ./src
COPY public ./public
COPY scripts ./scripts
COPY seed-assets ./seed-assets

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV DATA_DIR=/data/db
ENV STORAGE_DIR=/data/storage

RUN mkdir -p /data/db /data/storage
VOLUME ["/data"]
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health || exit 1

CMD ["node", "server.js"]
