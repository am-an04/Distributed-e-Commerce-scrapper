FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
RUN npx playwright install chromium --with-deps
COPY . .
CMD ["node", "apps/worker-node/index.js"]