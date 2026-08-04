#!/usr/bin/env bash
# =============================================================================
#  HowMuch 数据备份脚本（Linux / macOS）
#  用法：./backup.sh
#
#  备份内容：Docker 数据卷 howmuch_data（含数据库、上传文件、所有账号与资产）
#  备份位置：./backup/howmuch-YYYYMMDD-HHMM.tar.gz
#
#  说明：SQLite 在运行时持续写入，故先停服务再导出，确保备份一致。
# =============================================================================
set -e
cd "$(dirname "$0")"

VOLUME="howmuch_data"
mkdir -p backup

echo "==> 数据卷：$VOLUME"
echo "==> 停止服务以安全备份 ..."
docker compose down

echo "==> 导出数据 ..."
docker run --rm -v "$VOLUME":/data -v "$PWD/backup":/backup alpine \
  tar czf "/backup/howmuch-$(date +%Y%m%d-%H%M).tar.gz" -C /data .

echo "==> 重新启动服务 ..."
docker compose up -d

echo "==> 备份完成！文件在 ./backup/"
ls -lh backup/howmuch-*.tar.gz | tail -n 3
