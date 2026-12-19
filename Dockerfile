# Playwright image already contains Chromium and its system libraries.
# Keep this tag in step with the "playwright" version in package.json.
FROM mcr.microsoft.com/playwright:v1.49.1-noble

WORKDIR /app
COPY package*.json tsconfig.json ./
RUN npm ci
COPY src ./src
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production DATA_DIR=/data
VOLUME /data
EXPOSE 8080
USER pwuser
CMD ["node", "dist/index.js"]
