# HowMuch 资产持有成本看板

> 理解拥有的代价，看清每一件东西的持有成本。

**HowMuch** 是一款个人资产管理工具，帮你计算每一件物品的「日均持有成本」，并在拥有多年之后回顾自己的真实幸福感。数据完全保存在你自己的设备上，不经过任何第三方服务器。

---

## 它能帮你做什么（三大功能）

1. **真实记录当下实际成本**：客观记录买入价、维修/配件流水、按实际持有天数累计的机会成本与残值，算出每件东西「今天为止一共花了多少」「平均每天花多少」。
2. **辅助决策（预演）**：在购买前，用「预期持有年限」预测「假如我拥有它 X 年，总成本会是多少」，提前多年知道结果，判断值不值得拥有。（此功能在详情页以「预期总成本」形式提供，未来会独立成预演工具。）
3. **回顾真实幸福感**：拥有一段时间后，用「当前满意度 − 购买前期待值」得到幸福指数——高=买对了，低=后悔了。

## 功能特性

- 📊 **日均 / 总成本看板**：首页一眼看到每件资产的持有成本、已使用天数、今日账单。
- 🆕 **新拥有登记**：买入价、机会成本利率、预期持有年限、预估退役残值一目了然。
- 🔧 **成本流水**：记录维修、配件等额外支出，自动并入持有成本。
- 😊 **幸福指数**：满意度与期待值的差值，直观反映「买得值不值」。
- 🗂️ **分类管理**：数码 / 服饰 / 交通工具 / 家居 / 其他。
- 🔒 **多用户隔离**：家庭成员各自账号、数据互不可见；管理员可统一开关注册。
- 💾 **一键备份 / 恢复**：一条脚本导出所有数据，换机器也不怕。
- 🐳 **容器化部署**：一条命令拉起，升级无感，数据不丢。

---

## 快速开始

你有两种方式启动 HowMuch，任选其一。

### 方式 A：一键脚本（最简单，推荐）

1. 把整个项目文件夹下载 / 拷贝到你的电脑。
2. 在终端里运行启动脚本：
   - Linux / macOS：`./deploy.sh`
3. 第一次会生成一份 `.env` 配置文件。请打开它，把 `PB_ADMIN_PASSWORD` 改成一个**至少 10 位**的强密码，然后**再运行一次脚本**。
4. 脚本会自动拉取镜像并启动。打开浏览器访问：

```
http://localhost:9001
```

> 首次启动会自动建好数据库并创建管理员账号，无需任何手动配置。

### 方式 B：用 Docker Compose 命令

如果你更习惯命令行，也可以手动执行：

```
# 1. 生成配置文件
cp .env.example .env
# 2. 编辑 .env，把 PB_ADMIN_PASSWORD 改成强密码
# 3. 启动
docker compose up -d
```

然后同样访问 `http://localhost:9001`。

> **关于镜像地址**：部署脚本和 `docker-compose.yml` 里默认镜像名是
> `ghcr.io/wuzhaokan/howmuch:latest`（即本项目在 GitHub 上自动构建并发布的公开镜像），
> 运行 `./deploy.sh` 即可直接拉取，无需修改。
> 如果你把项目 fork 到自己账号后自己推镜像，把 `wuzhaokan` 换成**你自己的** GitHub 用户名，
> 或设置环境变量 `IMAGE=ghcr.io/你的名/howmuch:latest` 覆盖。

---

## 配置说明（`.env` 与 `docker-compose.yml`）

敏感凭证放在 `.env`（由 `.env.example` 复制而来）；端口、时区、PocketBase 版本等配置直接写在 `docker-compose.yml` 里。常用项：

| 配置项 | 说明 | 默认值 | 配置位置 |
| --- | --- | --- | --- |
| `PB_ADMIN_EMAIL` | 超级管理员邮箱（用于登录管理后台 `/_/`） | `admin@example.com` | 在 `.env` |
| `PB_ADMIN_PASSWORD` | 超级管理员密码，**必须至少 10 位** | 请务必修改 | 在 `.env` |
| 宿主机端口 | 浏览器访问用的端口 | `9001` | 在 `docker-compose.yml` |
| `TZ`（时区） | 时区 | `Asia/Shanghai` | 在 `docker-compose.yml` |
| `PB_VERSION` | PocketBase 后端版本（一般无需改） | `0.39.10` | 在 `docker-compose.yml` |

> `.env` 里含有密码，**已被 `.gitignore` 忽略，不会上传到任何代码仓库。**

---

## 数据备份与恢复

你的全部数据（账号、资产、流水）都保存在 Docker 数据卷 `howmuch_data` 中。
建议定期备份，换机器或升级前也先备一份。

### 备份

- Linux / macOS：`./backup.sh`

备份文件会生成在 `./backup/howmuch-YYYYMMDD-HHMM.tar.gz`。

### 恢复

- Linux / macOS：`./restore.sh`（不带参数自动用最新备份）

也可以指定某个备份文件：

```
./restore.sh backup/howmuch-20260804-1530.tar.gz
```

> ⚠️ 恢复会**覆盖**当前所有数据且无法撤销，请确认选对了文件。

---

## 升级指南

HowMuch 升级时**不会丢失数据**（数据在独立数据卷里）。两种方式：

### 用一键脚本升级

直接再跑一次 `./deploy.sh`，脚本会拉取最新镜像并重启。

### 用命令升级

```
docker compose pull
docker compose up -d
```

想升级 PocketBase 后端版本，改 `docker-compose.yml` 里的 `PB_VERSION` 后执行
`docker compose up -d --build` 即可。

---

## 安全与访问范围

- **仅本机访问（默认）**：默认只绑定 `127.0.0.1`，只有这台电脑能打开。
- **家里局域网访问**：编辑 `docker-compose.yml`，把端口行改成
  `"9001:8090"`（去掉前面的 `127.0.0.1`），其他手机/电脑用
  `http://<这台电脑的局域网IP>:9001` 访问。
- **不要直接暴露到公网**：在没有反向代理 + HTTPS 之前，不要把端口开到公网。
  若必须公网访问，至少需要：用 Caddy / Nginx 终止 TLS、关闭开放注册改为手动开号、
  并加上访问限速。

> 🔑 **两套账号别混淆**：管理后台 `/_/` 的「超级管理员」只用来管数据库；
> 日常记账要在前端（`http://localhost:9001`）注册普通账号。

---

## 技术栈

- **前端**：Vue 3（Composition API）+ Vite + Tailwind CSS
- **后端**：PocketBase（极简开源后端，自带数据库与 API）
- **运行**：Docker 多阶段构建，单容器约 28MB，支持 amd64 / arm64
- **镜像仓库**：GitHub Container Registry (GHCR)

---

## 给开发者

### 本地用源码构建镜像

默认 `docker compose up -d` 是从 GHCR 拉取已发布镜像；想用本地源码构建，加 `--build`：

```
docker compose up -d --build
```

### 开发热更新

改 `frontend/` 源码想浏览器实时刷新：

```
docker compose --profile dev up
```

访问 `http://127.0.0.1:5173`。

---

## 部署前准备（发布你自己的镜像）

如果你想把 HowMuch 构建成自己的公开镜像，供他人或自己在别处拉取：

1. **一个公开的 GitHub 仓库**：把代码推送上去（`git push` 到 `main` 分支即触发构建）。
2. **（通常不需要）访问令牌**：GitHub Actions 默认用内置的 `GITHUB_TOKEN` 就能推送
   GHCR，**无需任何额外 Secret**。仅当你的组织禁用了该权限时，才需要准备一个带
   `write:packages` 权限的 Personal Access Token，存为仓库 Secret 名 `GHCR_PAT`，
   并把工作流里的登录密码改为 `${{ secrets.GHCR_PAT }}`。
3. **把镜像设为公开**：推送成功后，到仓库的 **Packages** 页面，找到 `howmuch`，
   在设置里把可见性改为 **Public**——这样别人无需登录就能拉取。
   （GHCR 容器包默认是私有的，不手动改公开则只有你自己能拉。）

完成后，其它机器只需 `./deploy.sh` 即可一键拉取运行。

---

## 常见问题

**Q：访问 `http://localhost:9001` 打不开？**
A：确认 Docker 正在运行；执行 `docker compose ps` 看 `howmuch` 状态是否为 `Up (healthy)`；
查看日志 `docker compose logs -d howmuch`。

**Q：忘记超级管理员密码？**
A：执行 `docker compose exec howmuch pocketbase superuser upsert 你的邮箱 新密码10位以上 --dir=/pb/pb_data`

**Q：数据存在哪？重装系统会丢吗？**
A：数据在 Docker 数据卷 `howmuch_data`，不在项目文件夹里。重装系统前请先跑
`backup.sh` 导出；重装后 `restore.sh` 即可还原。

**Q：镜像名里的 `wuzhaokan` 是什么？**
A：是发布本镜像的 GitHub 用户名（项目仓库 `wuzhaokan/howmuch`）。如果你 fork 后自己推镜像，
把 `wuzhaokan` 换成你自己的用户名即可；或设置环境变量 `IMAGE=ghcr.io/你的名/howmuch:latest` 覆盖。

---

## 项目渊源与开源协议

本项目基于 [gzchenjin](https://github.com/gzchenjin) 的 HowMuch 开源项目二次开发。
原版是一个 PocketBase 单页原型，老哥貌似沉迷种地无心管理这个项目；本版本在其基础上重写为 Vue 3 + Vite 前端，
新增成本流水、机会成本、幸福指数、多用户隔离、容器化部署与自动构建发布等能力。
所有东西都是用免费的token弄的，能用就行吧，主要是为了能容器化。

遵循 MIT 协议开源，版权声明同时保留原作者与本项目作者，详见 `LICENSE`。
