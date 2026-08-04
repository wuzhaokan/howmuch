#!/usr/bin/env bash
# =============================================================================
#  HowMuch 数据恢复脚本（Linux / macOS）
#  用法：./restore.sh [备份文件名]
#
#  不传参数 → 自动使用 ./backup/ 下最新的一个备份文件。
#  传参数可写完整路径，或只写文件名（会在 ./backup/ 下查找）。
#
#  警告：恢复会覆盖当前数据卷里的所有内容，且无法撤销，请确认无误。
# =============================================================================
set -e
cd "$(dirname "$0")"

FILE="${1:-}"
if [ -z "$FILE" ]; then
  FILE=$(ls -t backup/howmuch-*.tar.gz 2>/dev/null | head -n1)
fi
# 允许只给文件名（在 backup/ 下查找）
if [ ! -f "$FILE" ] && [ -f "backup/$FILE" ]; then
  FILE="backup/$FILE"
fi
if [ ! -f "$FILE" ]; then
  echo "未找到备份文件。"
  echo "用法： ./restore.sh backup/howmuch-YYYYMMDD-HHMM.tar.gz"
  exit 1
fi

VOLUME="howmuch_data"
echo "==> 从 $FILE 恢复到数据卷 $VOLUME ..."
docker compose down
docker run --rm -v "$VOLUME":/data -v "$PWD/$FILE":/backup/in.tar.gz:ro alpine \
  sh -c "rm -rf /data/* && tar xzf /backup/in.tar.gz -C /data"
docker compose up -d

echo "==> 恢复完成！访问 http://localhost:9001 查看数据。"
