# 《空之轨迹 the 1st》与《火焰纹章 风花雪月》迁移前记录

2026-12-12 在 `main` 的 `c974bec8fa111ce4901f2f83307bafd95605ff6f` 完成基线检查。与设计版本相同。检查前后 `git status --short` 为空，暂存区和工作区均无改动。Git 2.56.1.windows.2，pnpm 10.33.2，项目 Node.js 24.22.2。

| 工作区原稿，路径相对 games/ | 行数 | UTF-8 去 BOM、换行统一为 LF 后的 SHA-256 |
| --- | ---: | --- |
| Trails in the Sky 1st Chapter/空之轨迹1st_角色培养攻略.md | 4114 | `0a90998904624654a1f1c193daa7ae2089af8cfb3c2ddd695c3eb12875b986cd` |
| Fire Emblem Three Houses/全角色培养攻略（完整版）.md | 2722 | `53b8c41f73f7f6bdb6f1b020b0ecd165a15a75ada21a6f21bd17d940b087c6bd` |

| 在仓库根运行 | 结果 |
| --- | --- |
| `pnpm check` | 内容路径、发布状态与引用通过。Astro 检查 28 个文件，0 错误、0 警告、0 提示 |
| `pnpm build` | Astro 构建 216 页，Pagefind 扫描 240 个 HTML 并生成索引，240 个 HTML 的站内链接、书签和资源检查通过 |

本地未设置站点域名，跳过 sitemap。内容加载器提示 links 和 tools 目录为空。两项命令退出码均为 0。
