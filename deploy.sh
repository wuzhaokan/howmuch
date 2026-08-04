#!/usr/bin/env bash
# =============================================================================
#  HowMuch 一键部署脚本（Linux / macOS）
#  用法：./deploy.sh
#
#  做了什么：
#    1) 检查本机是否装了 Docker
#    2) 首次运行自动从 .env.example 生成 .env（请你改密码后重跑）
#    3) 拉取 GHCR 上的 HowMuch 镜像并启动
#    4) 提示访问地址
#
#  镜像默认 ghcr.io/wuzhaokan/howmuch；
#  也可以在运行前 export IMAGE=ghcr.io/你的名/howmuch:latest 覆盖。
# =============================================================================
set -e
cd "$(dirname "$0")"

IMAGE="${IMAGE:-ghcr.io/wuzhaokan/howmuch:latest}"

echo "==> 检查 Docker ..."
if ! command -v docker >/dev/null 2>&1; then
  echo "未检测到 Docker。请先安装：https://docs.docker.com/get-docker/"
  exit 1
fi

echo "==> 准备配置文件 .env ..."
if [ ! -f .env ]; then
  cp .env.example .env
  echo "已根据 .env.example 生成 .env。"
  echo "请编辑 .env，把 PB_ADMIN_PASSWORD 改成一个至少 10 位的强密码，然后重新运行 ./deploy.sh"
  exit 0
fi

# 友好提醒：如果还是默认弱密码，建议改掉
if grep -q "change-me-please-1234" .env 2>/dev/null; then
  echo "⚠️  提示：.env 里仍是默认弱密码，建议改掉后再继续（ctrl+C 退出修改）。"
fi

echo "==> 拉取并启动 HowMuch（镜像：$IMAGE）..."
IMAGE="$IMAGE" docker compose up -d

echo ""
echo "==> 启动完成！"
echo "    应用地址： http://localhost:9001"
echo "    管理后台： http://localhost:9001/_/"
echo ""
echo "    数据已安全保存在 Docker 数据卷 howmuch_data 中，升级不会丢。"
echo "    定期备份请运行： ./backup.sh"
