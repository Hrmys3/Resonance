# Resonance / 共鸣

## 环境要求

- Node.js 22.12+
- npm

## 运行

```bash
npm ci
npm run dev
```

在浏览器中打开终端显示的地址。`npm ci` 会按 `package-lock.json` 安装依赖。

## 命令

| 命令                       | 作用                                                                |
| -------------------------- | ------------------------------------------------------------------- |
| `npm run dev`            | 启动 Vite 开发服务器。                                              |
| `npm run build`          | 运行 TypeScript 类型检查并构建生产文件到 `dist/`。                |
| `npm run preview`        | 本地预览 `dist/` 中最近一次构建的结果；先运行 `npm run build`。 |
| `npm test`               | 运行音频和共鸣系统的自动化测试。                                    |
| `npm run format`         | 使用 Prettier 格式化项目文件，会修改文件。                          |
| `npm run format:check`   | 检查项目格式，不修改文件。                                          |
| `npm run export:preview` | 导出单文件预览 `Resonance.html`，并写入 `dist/index.html`。     |

`npm run export:preview` 会覆盖 `dist/index.html`，且导出的预览通过 CDN 加载依赖。

## 浏览器检查

先在一个终端启动开发服务器：

```bash
npm run dev
```

再在另一个终端运行：

```bash
node scripts/browser-check.mjs
```

此检查使用 Playwright 验证浏览器中的交互，并生成 `preview.png`。
