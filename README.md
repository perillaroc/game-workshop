# Perillaroc 游戏工坊

[游戏工坊](https://game-workshop.perillaroc.workers.dev/) 是我的中文游戏攻略与工具站。你可以按章节阅读攻略，也可以根据存档进度查找配队和角色培养建议。

## 游戏专区

| 游戏 | 可以查什么 |
| --- | --- |
| [火焰纹章：结合](https://game-workshop.perillaroc.workers.dev/games/fire-emblem-engage/) | 超难经典模式下的转职时机、技能继承和纹章士搭配 |
| [火焰纹章 风花雪月](https://game-workshop.perillaroc.workers.dev/games/fire-emblem-three-houses/) | 学院日历、招募条件、外传期限和各条路线的出击阵容 |
| [火焰纹章 万紫千红](https://game-workshop.perillaroc.workers.dev/games/fire-emblem-fortunes-weave/) | 含扩充票的四线流程、全员培养、委托时限、战争与救世篇合流、[离线攻略和出击手册](docs/fortunes.md) |
| [歧路旅人0](https://game-workshop.perillaroc.workers.dev/games/octopath-traveler-0/) | 各阶段的队伍搭配、前后排站位、装备和精粹出处 |
| [空之轨迹 the 1st](https://game-workshop.perillaroc.workers.dev/games/trails-in-the-sky-1st-chapter/) | 各地区的队伍配装、回路与魔法搭配、宝箱和委托 |
| [十三机兵防卫圈](https://game-workshop.perillaroc.workers.dev/games/13-sentinels-aegis-rim/) | 低剧透剧情分支、机兵培养、各波次的任务与奖励、文件及事件编号反查 |
| [符文工房 龙之天地](docs/azuma.md) | 一周目顺序、33 人培养、20 套队伍、收集地图、备料与建设预算、技能点和本地手账 |
| [幻想生活ｉ](docs/fli.md) | 五卷完整攻略、十四职配点、伙伴与同行、分期岛建、工坊备料、区域地图和三份本地旅程 |

点击页头的放大镜，或按 `Ctrl + K`（macOS 用 `⌘ + K`）搜索角色、技能或物品。专区和攻略页默认只搜当前游戏，切换到「全站」即可跨游戏搜索。

## 本地预览

仓库已包含攻略正文和数据快照，无需另备原稿。使用 Node.js 24 和 pnpm 10，在仓库根目录运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm preview
```

打开终端显示的地址即可阅读和搜索。《符文工房 龙之天地》专区位于 `/games/rune-factory-guardians-of-azuma/`。

[攻略编写与导入](docs/guides.md) · [构建与部署](docs/site.md)

## 许可协议

网站源代码、脚本和测试代码采用 [MIT 许可证](LICENSE)。游戏攻略、数据快照、插画和工坊标识不在该许可范围内。第三方素材和依赖项遵循各自的许可。
