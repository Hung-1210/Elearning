#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."          # thư mục gốc repo (chứa docker-compose.yml)
DIR=/var/backups/elearn
DATA_DIR=./data
TS=$(date +%F_%H%M)
mkdir -p "$DIR"

# 1) Database
docker compose exec -T postgres pg_dump -U elearn_app -Fc elearning > "$DIR/db_$TS.dump"

# 2) File người dùng (private-uploads chứa dữ liệu sinh trắc học: nên mã hóa trước khi đẩy đi)
sudo tar -czf "$DIR/files_$TS.tar.gz" -C "$DATA_DIR" uploads private-uploads

# 3) File bí mật (không có trong git)
tar -czf "$DIR/secrets_$TS.tar.gz" .env backend/.env

# 4) Giữ 14 ngày
find "$DIR" -type f -mtime +14 -delete