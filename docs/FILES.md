# 项目文件

| 目录                                              | 内容                             | Git  |
| ------------------------------------------------- | -------------------------------- | ---- |
| `src/`                                            | 应用源码                         | 提交 |
| `tests/`                                          | 单元测试                         | 提交 |
| `scripts/`                                        | 构建、导出及浏览器验证脚本       | 提交 |
| `docs/development/`                               | 阶段记录、验收说明及性能对比基线 | 提交 |
| `docs/archive/`                                   | 早期 MVP 源码快照                | 提交 |
| `artifacts/screenshots/`                          | 浏览器验证截图                   | 忽略 |
| `artifacts/exports/`                              | 单文件 HTML 预览                 | 忽略 |
| `artifacts/performance/`                          | 新生成的性能报告                 | 忽略 |
| `artifacts/full-flow*/`、`artifacts/chapter-ui*/` | 完整流程报告、截图与 trace       | 忽略 |
| `dist/`                                           | Vite 生产构建                    | 忽略 |
| `node_modules/`                                   | 安装的依赖                       | 忽略 |

根目录的 HTML 文件是 Vite 入口，继续保留。历史截图与导出已移入 `artifacts/`，新的脚本输出也使用该目录。导出单文件预览不会覆盖生产构建。

`docs/development/performance/` 中的 JSON 是随优化说明保留的对比基线；新的测量输出到 `artifacts/performance/`。
