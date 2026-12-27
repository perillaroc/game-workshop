# 《幻想生活ｉ》试读与验收

[攻略编写与导入](guides.md) · [书稿、导入与恢复](../scripts/fli/README.md) · [试读范围](../scripts/fli/edition.json)

当前为 W03 本地试读。全书五卷 16 篇、235 节，选取主线与建设、边界与工具各 9 节。适用 Nintendo Switch 2 Edition 简体中文 2.2.0，单人游玩可带伙伴。网页测试不代替 17 组尚未执行的主机观察。

## 打开试读

使用仓库的 Node 24 和 pnpm 10。首次检出先运行 `pnpm install --frozen-lockfile`。在仓库根目录执行以下两步，无需游戏目录和 Python。

```sh
pnpm fli:build
pnpm fli:preview
```

打开[本地专区](http://127.0.0.1:4371/games/fantasy-life-i-the-girl-who-steals-time/)，从卷首翻页，或按五卷目录、六条路线选读。停止预览按 Ctrl+C。更新快照或样式后重新构建再预览。

- [构建脚本](../scripts/fli/build.mjs)只在临时副本中加入游戏配置、章节与插图。检查通过后替换 `.workshop-demo/fli-preview/dist/`。常规 `pnpm build` 继续生成原站 `dist/`，没有本作入口、正文或插图。
- [路由表](../scripts/fli/routes.tsv)保留全书网址。试读按书序跳过未选章节，正文保留其节号。对应目标见[快照清单](../src/data/fli/manifest.json)中每节的 `deferred`。176 个附表入口按原稿预选，最多展示五条。W04 再接入全部章节和附表。
- 只查快照可设置 `FLI_GUIDE_MODE=snapshot`。有本地原稿时，按[导入说明](../scripts/fli/README.md)先核对版本与差异，再执行 `pnpm fli:import`。不要手改生成文件。

## 复查试读

运行 `pnpm test:fli`，依次核对下列四项。浏览器测试使用 Playwright 的 Chromium，Windows 缺少该浏览器时尝试 Edge。也可用 `CHROMIUM_PATH` 指定可执行文件。若需留图，先将 `FLI_SCREENSHOTS` 设为输出目录的绝对路径。

| 命令 | 覆盖范围 |
| --- | --- |
| `pnpm test:fli-catalog` | 全书基线、样章批次、节号、分组与路径冲突。有原稿时另验锚点归属与剧透标记。 |
| `pnpm test:fli-import` | 快照、图表、出处及折叠。提供原稿时在临时目录模拟重复导入、单章更新、缺图、手改和进程中断。 |
| `pnpm fli:build --check` | 在隔离副本中校验内容、运行 Astro 检查、构建站点和搜索索引、核对链接与资源。 |
| `pnpm test:fli-reader` | 使用上一步的产物，检查 19 页的站点地图、搜索、图表、翻页与浏览器交互。若已构建普通站，另对比原有卡片及试读隔离。 |

### 重点走读

1. **开局与建设**　从 01.03 的 `#Bp15`、`#Bp16`、`#Bp17` 分别到 `#night`。翻到 07.10，打开布局图，放大、适应窗口并关闭，检查焦点及阅读位置。禁用脚本时仍可打开原图、附表与出处。
2. **人物与记录**　从 04.03 的 `#B01` 到 11.18 的 `#shrine-02` 再返回。由 05.04 回看 `#B15`。在 15.05 分别打开 `#P35-1523` 和 `#P40-0098`，同名记录按物号分开。九条考证只供查阅。
3. **剧透保护**　直接访问 01.28 的 `#E149` 和 04.06 的 `#B50`，先见提示，再主动展开。检查刷新、后退、关闭脚本与 Pagefind 结果。公开目录、摘要与结果预览均不应给出受保护的情节。
4. **阅读宽度**　在 320、390、820、1,440 像素及桌面 200% 缩放下复核。长表可用方向键在表内滚动，整页保持原宽。
