#!/bin/sh
set -e

PB_DATA_DIR="${PB_DATA_DIR:-/pb/pb_data}"
PB_PUBLIC_DIR="${PB_PUBLIC_DIR:-/pb/pb_public}"
PB_MIGRATIONS_DIR="${PB_MIGRATIONS_DIR:-/pb/pb_migrations}"

# 首次启动时用环境变量自动创建 / 更新超级管理员，避免手动去 /_/ 点页面
# upsert 是幂等的：已存在则更新密码，不存在则创建
if [ -n "${PB_ADMIN_EMAIL}" ] && [ -n "${PB_ADMIN_PASSWORD}" ]; then
  echo "[entrypoint] 确保超级管理员存在: ${PB_ADMIN_EMAIL}"
  pocketbase superuser upsert "${PB_ADMIN_EMAIL}" "${PB_ADMIN_PASSWORD}" \
    --dir="${PB_DATA_DIR}" \
    || echo "[entrypoint] 警告: 超级管理员创建失败，可手动执行 pocketbase superuser upsert"
fi

exec pocketbase "$@" \
  --dir="${PB_DATA_DIR}" \
  --publicDir="${PB_PUBLIC_DIR}" \
  --migrationsDir="${PB_MIGRATIONS_DIR}"
