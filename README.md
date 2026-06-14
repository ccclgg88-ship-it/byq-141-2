# 完美分切

一款基于 Canvas 的蛋糕切割游戏。根据顾客需求精准切割蛋糕，获取高分！

## 快速开始

### 环境要求

- Node.js >= 20
- pnpm >= 9

### 安装与运行

```bash
pnpm install
pnpm dev
```

浏览器访问 `http://localhost:3000` 即可游玩。

### 构建

```bash
pnpm build
```

产物输出到 `dist/` 目录。

## 玩法说明

1. 顾客会提出切割比例需求（如 1:1、1:2、2:3 等）
2. 在蛋糕上按住鼠标/触摸拖动画出切割线
3. 释放完成切割，系统自动判定比例是否匹配
4. 切割比例越精准，得分越高
5. 👑 VIP 顾客容差减半，需要更精准的切割！
6. 连续匹配可触发连击加分
7. 失败 3 次游戏结束

## 项目结构

```
├── src/
│   ├── geometry.js    # 多边形几何运算（切割、点在多边形内判定、面积计算）
│   ├── judge.js       # 订单比例匹配判定（含 VIP 容差减半逻辑）
│   ├── game.js        # 游戏状态管理与核心循环
│   ├── renderer.js    # Canvas 渲染层
│   ├── main.js        # 入口文件
│   └── style.css      # 样式
├── tests/
│   ├── geometry.test.js
│   └── judge.test.js
├── nginx/
│   └── nginx.conf
├── .github/workflows/
│   └── ci.yml
├── Dockerfile
├── docker-compose.yml
├── vite.config.js
└── package.json
```

## Testing

使用 [Vitest](https://vitest.dev/) 进行单元测试，核心算法 `geometry.js` 和 `judge.js` 覆盖率 ≥ 80%。

```bash
# 运行测试
pnpm test

# 运行测试并生成覆盖率报告
pnpm test:coverage

# 监听模式（开发时使用）
pnpm test:watch
```

### 测试策略

- **不 mock Canvas/DOM**：核心算法 `geometry.js` 和 `judge.js` 为纯函数，无需模拟浏览器环境
- **geometry.js** 测试涵盖：`pointInPolygon`（射线法点在多边形内判定）、`cutPolygon`（多边形切割）、`polygonArea`（Shoelace 面积公式）、`polygonCentroid`、`lineIntersection`、`sideOfLine`、`polygonBounds`
- **judge.js** 测试涵盖：`calculateRatios`（面积比例计算）、`matchOrder`（比例匹配与容差判定）、`judgeCut`（完整切割判定流程）、VIP 容差减半机制、`generateOrder`（订单生成）、`formatRatio`

## CI/CD

### GitHub Actions

项目使用 GitHub Actions 进行持续集成，配置文件位于 [.github/workflows/ci.yml](.github/workflows/ci.yml)。

**触发条件**：push 到 `main` 分支 或 PR 到 `main` 分支

**CI 流程**：

1. `pnpm install` — 安装依赖
2. `pnpm test` — 运行单元测试
3. `pnpm test:coverage` — 生成覆盖率报告
4. `pnpm build` — 构建生产产物

**Node.js 矩阵**：Node 20 / Node 22

**产物上传**：
- `dist/` — 构建产物（Artifact）
- `coverage/` — 覆盖率报告（Artifact）

## Docker 部署

### 一键部署

```bash
docker compose up --build -d
```

访问 `http://localhost:8080` 即可游玩。

### 停止服务

```bash
docker compose down
```

### Dockerfile 说明

多阶段构建：

1. **构建阶段**（`node:22-alpine`）：安装依赖并执行 `pnpm build`
2. **生产阶段**（`nginx:1.27-alpine`）：仅包含构建产物 + nginx 配置

### nginx 配置特性

- **gzip 压缩**：对 JS/CSS/JSON/SVG 等静态资源启用 gzip
- **hash 资源长缓存**：`/assets/` 下带 hash 的资源缓存 1 年（`immutable`）
- **SPA fallback**：所有未匹配路径回退到 `index.html`

## 技术栈

- **构建工具**：Vite 6
- **测试框架**：Vitest 3 + @vitest/coverage-v8
- **渲染**：Canvas 2D API（纯 JS，无框架依赖）
- **CI**：GitHub Actions
- **容器**：Docker + nginx
- **包管理**：pnpm
