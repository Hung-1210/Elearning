# syntax=docker/dockerfile:1

# ---- Build (Debian/glibc vì Vite dùng binary native) ----
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
RUN test -n "$VITE_API_URL" || (echo "Thiếu build arg VITE_API_URL" && exit 1)
RUN VITE_API_URL="$VITE_API_URL" npm run build

# ---- Serve bằng Nginx ----
FROM nginx:1.27-alpine
ENV TZ=Asia/Ho_Chi_Minh
COPY --from=build /app/dist /usr/share/nginx/html
# Cấu hình site được gắn từ deploy/nginx vào /etc/nginx/templates (xem docker-compose.yml)