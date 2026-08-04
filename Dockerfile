# =============================================================
#  HowMuch —— 资产持有成本管理工具
#  三阶段构建：前端产物 → PocketBase 二进制 → 极简运行时（~28MB）
# =============================================================

# PocketBase 版本集中在这里锁定。
# 必须 >= 0.23，因为迁移脚本用的是新版扁平字段格式与 new Collection() API。
ARG PB_VERSION=0.39.10


# ---------- Stage 1: Vite + Vue 3 真实构建 ----------
# 用 $BUILDPLATFORM 固定在本机架构(amd64)上构建前端：前端产物与 CPU 架构无关，
# 构建完直接 COPY 进任意目标平台即可。这能避免多架构构建时让 QEMU 模拟去跑 npm，
# 否则在 arm64 下极慢且容易失败。
FROM --platform=$BUILDPLATFORM node:22-alpine AS frontend-builder
WORKDIR /app

# 利用 Docker 层缓存：依赖不变时这层不重建（package-lock.json 保证可复现）
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build      # 产物输出到 /app/dist


# ---------- Stage 2: 下载并校验 PocketBase 二进制 ----------
FROM alpine:3.21 AS downloader

ARG PB_VERSION
# buildx 会自动注入 TARGETARCH；普通 docker build 未注入时回退到 amd64
ARG TARGETARCH=amd64

RUN apk add --no-cache ca-certificates unzip wget

WORKDIR /tmp
RUN set -eux; \
    case "${TARGETARCH}" in \
      amd64)  PB_ARCH=amd64 ;; \
      arm64)  PB_ARCH=arm64 ;; \
      arm)    PB_ARCH=armv7 ;; \
      *) echo "unsupported arch: ${TARGETARCH}" >&2; exit 1 ;; \
    esac; \
    BASE="https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}"; \
    ZIP="pocketbase_${PB_VERSION}_linux_${PB_ARCH}.zip"; \
    wget -q -O "${ZIP}" "${BASE}/${ZIP}"; \
    # 供应链校验：比对官方发布的 SHA256，防止下载到被篡改的二进制
    wget -q -O checksums.txt "${BASE}/checksums.txt"; \
    grep " ${ZIP}\$" checksums.txt | sha256sum -c -; \
    unzip -q "${ZIP}" -d /pb; \
    chmod +x /pb/pocketbase; \
    /pb/pocketbase --version


# ---------- Stage 3: 运行时 ----------
FROM alpine:3.21

RUN apk add --no-cache ca-certificates tzdata wget \
 && addgroup -S -g 1001 pocketbase \
 && adduser  -S -u 1001 -G pocketbase pocketbase

ENV TZ=Asia/Shanghai

WORKDIR /pb

COPY --from=downloader /pb/pocketbase /usr/local/bin/pocketbase

# 前端产物与数据库迁移脚本随镜像分发。
# 这两者都是无状态的：删掉容器重建即可，唯一需要持久化的只有 pb_data。
COPY --from=frontend-builder --chown=pocketbase:pocketbase /app/dist/ /pb/pb_public/
COPY --chown=pocketbase:pocketbase pb_migrations/ /pb/pb_migrations/

COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
 && mkdir -p /pb/pb_data \
 && chown -R pocketbase:pocketbase /pb

# 非 root 运行：即便应用被攻破，也拿不到容器内的 root 权限
USER pocketbase

EXPOSE 8090
VOLUME ["/pb/pb_data"]

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -q --spider http://127.0.0.1:8090/api/health || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["serve", "--http=0.0.0.0:8090"]
