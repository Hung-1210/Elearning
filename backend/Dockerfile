# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV TZ=Asia/Ho_Chi_Minh

# ---- Thư viện production (có build bcrypt nếu không tải được bản dựng sẵn) ----
FROM base AS deps
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---- Build TypeScript ----
FROM base AS build
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- Runtime ----
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=deps  --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./
# Backend ghi file vào <cwd>/uploads và <cwd>/private-uploads, nên WORKDIR phải là /app
RUN mkdir -p uploads private-uploads && chown -R node:node /app
USER node
EXPOSE 3001
CMD ["node", "dist/server.js"]