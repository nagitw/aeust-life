FROM node:24-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY dist/ ./dist/

RUN mkdir -p /app/data && chown -R node:node /app
USER node

CMD ["node", "dist/main.js"]
