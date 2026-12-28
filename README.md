# Atelier Cloth Lab — B1 Visual Coding 物理与工程仿真 · 布料模拟 · 专家

一道完整的视觉编程题包：**原始需求、输入素材、可运行参考成品、逐条可判定的 rubric** 四部分在同一目录；主题为浏览器里的确定性 XPBD 布料模拟（面料剪切/弯曲、风、球体与地面碰撞、张力撕裂、局部剪切、指针交互、可复现 URL、定量测试）。本题是真实公开项目 **PositionBasedDynamics**（作者 Jan Bender；MIT；含 ClothDemo 与 PBD/XPBD 约束）的 Web 教学化改编；Web 改编、场景/面料数据、设计、参考实现、测试与文档由本单 AI 编码代理独立完成（未复制源项目源码）。来源、作者与许可披露见 `SOURCES_AND_LICENSES.md` 与 `task/inputs/source-project.md`。

> 状态说明：`reference/` 中的代码、测试与浏览器检查已在本机跑通（下文数字为当前版本实测）；视觉项为对照设计稿和固定视口截图的**自评**，不是人类专家或第三方验收。评审可自行复跑全部命令。

**收官预览**：https://laisy25.github.io/clawhunt-13696-atelier-cloth-lab/ （`gh-pages` 分支；完整包为同一仓库 `main`）。验收清单见 `ACCEPTANCE-CHECKLIST.md`，补充验收映射见 `docs/FINAL-ACCEPTANCE.md`，演示入口为 `npm run demo` / `npm run degenerate`。

## 目录

```
README.md                       本文件
SOURCES_AND_LICENSES.md         逐项来源、许可、合规、限制
LICENSE-CODE.txt                本单原创代码 MIT
LICENSE-DOCS.md                 本单原创文档/数据/设计 CC BY 4.0（说明）
LICENSE-CC-BY-4.0.txt           CC BY 4.0 法律文本全文
LICENSE-PBD.txt                 来源项目 PositionBasedDynamics 的 MIT 许可（第三方署名）
PREVIEW.md                      公开运行预览入口、预览日期/构建
ACCEPTANCE-CHECKLIST.md         原 34 条 + D1–D9 的逐项验收复选框

task/
  original-request.md           原始需求（四轮演进：物理 → 交互 → 可复现 → 视觉/交付）
  inputs/
    README.md                   输入说明与坐标/单位约定
    source-project.md           来源项目核查（PBD、Jan Bender、MIT、commit、ClothDemo）与改编映射
    design-mock.svg             1440×900 视觉方向稿（原创 SVG，无外链）
    fabric-library.json         Silk / Denim 合成参数 + Flex 映射
    scene-presets.json          Drape / Banner / Stress 三预设
    seam-params.json            侧缝（缝合）配对、rest 与 compliance
    acceptance-cases.md         A1–A14 / B1–B7 / D1–D9 可执行验收用例
    final-acceptance.md         2026-12-28 追加的 D1–D9 收官验收口径
  rubric.md                     34 条是/否 rubric 的可读版
  rubric.json                   机器可读版（19 条关键项，通过规则）

reference/
  README.md                     参考成品说明、架构、URL 参数、实测数字、限制
  docs/METRICS.md               五模块统一指标与退化口径
  package.json                  零依赖；start / test / verify / degenerate / demo / e2e
  index.html, styles.css        页面与视觉
  src/config.js                 面料/场景/侧缝常量、校验、URL 解析
  src/sim/cloth.js              XPBD 求解器（含侧缝模块；Node 与浏览器共用，无 DOM）
  src/renderer.js               Canvas 2D 渲染（无 WebGL/外部素材）
  src/main.js                   启动、控件、固定步进循环、指针/键盘、URL 同步
  src/snapshot.js               精确状态快照编解码（#state= URL）
  tests/                        node:test：config、solver、seam、snapshot、静态/题包树
  scripts/serve.mjs             零依赖静态服务器
  scripts/verify.mjs            定量验收 → evidence/verify-results.json
  scripts/degenerate.mjs        模块退化验证（D1–D6）与站点
  scripts/demo.mjs              收官演示菜单 / 跳站
  scripts/e2e.mjs               可选 Chrome DevTools 浏览器检查（30 项）
  evidence/                     verify / e2e 的机器可读结果

docs/
  verification-report.md        实测报告（命令、数字、截图清单、未验证项）
  TRACEABILITY.md               5 条买方验收标准 + 34 条 rubric + D1–D9 → 证据/检查
  FINAL-ACCEPTANCE.md           收官补充 D1–D9 的验收映射与干净环境记录
  e2e-results.json              浏览器检查结果（30/30）
  SHA256SUMS.txt                包内文件 SHA-256
  screenshots/                  desktop / strain / wire / banner / mobile
```

## 对照客户的 5 条验收标准

| 买方标准 | 交付与结果 | 复核入口 |
|---|---|---|
| 1. 四部分齐全、同一目录/仓库 | `task/`（需求、inputs、rubric）+ `reference/`（完整可运行实现、测试、验证）+ 文档与证据；README 为总索引 | 本文件目录树；`docs/TRACEABILITY.md` |
| 2. 干净环境可启动、与需求逐条对应、达可交付水准 | 零依赖；`npm test` **38/38**；`npm run verify` **17/17**；`npm run e2e` **30/30**（Chrome headless）；`npm run degenerate` 6/6 模块站；默认 Drape 在 1440×900 与 390×844 渲染；`?t=2.5&paused=1` 重放、控件/交互后（含 t=0、t=12 边界与 seam）`#state=` 快照 reload 得到相同 hash/读数 | 下文「复跑」；`reference/README.md`；`docs/verification-report.md`；`docs/FINAL-ACCEPTANCE.md` |
| 3. rubric 对视觉/功能/定量各有是/否条件 | 34 条（V7 + F8 + Q14 + S5），其中 19 条关键项；每条含可观察条件与检查方法；通过规则：关键项全「是」且 ≥31/34 | `task/rubric.md`、`task/rubric.json`；逐项证据 `docs/TRACEABILITY.md` |
| 4. 素材来源与授权覆盖训练、允许改写 | 来源路径：真实公开项目 PositionBasedDynamics（Jan Bender；MIT；commit 可查）的 Web 教学化改编；Web 改编/三场景/面料表/侧缝参数/设计/参考实现/测试/文档为本单 AI 代理编写并披露；原创代码 MIT、文档/数据/设计 CC BY 4.0、源项目 MIT 许可随包；依许可条款可用于训练/评测/改写（原文未逐字列明 AI 训练，未单独书面授权/豁免）；无真实数据/凭证/PII | `SOURCES_AND_LICENSES.md`、`task/inputs/source-project.md`、`LICENSE-PBD.txt`、`LICENSE-CODE.txt`、`LICENSE-DOCS.md`、`LICENSE-CC-BY-4.0.txt` |
| 5. 属于指定场景/题型、不与其他单重复 | 布料模拟（XPBD）· 物理与工程仿真 · 专家；PBD 来源项目的 Web 改编 + 本单原创场景/数据/代码；本地可检索的 670 条历史题目索引按 `布料/cloth/XPBD/fabric/textile/织物/服装` 检索 0 匹配 | `docs/TRACEABILITY.md` 的 S4；`reference/README.md` |
| 6. 收官综合探索（2026-12-28 追加） | 基础侧缝（seam）模块、五模块退化验证、统一指标；`npm run degenerate` 6/6、`npm run demo` 7 站、`ACCEPTANCE-CHECKLIST.md` 全覆盖；公开预览入口见 `PREVIEW.md` | `docs/FINAL-ACCEPTANCE.md`、`task/inputs/final-acceptance.md` |

## 来源项目与改编（真实项目 / 真实作者）

- **来源项目**：PositionBasedDynamics — https://github.com/InteractiveComputerGraphics/PositionBasedDynamics ，作者 **Jan Bender**（公开的计算机图形学研究者/工程师），**MIT**（LICENSE 原文 "Copyright (c) 2015-present, PositionBasedDynamics contributors"）；核查 commit `f8bf0670f95d94cd3231fedc3777c193dc369e02`（master，2026-12-22）。项目自 2015 年持续维护，含 `Demos/ClothDemo`、PBD/XPBD 约束、子步进与交互演示。
- **本题的改编**：把 PBD ClothDemo 的规则布料网格、固定质点、刚度/弯曲选择与 XPBD 子步进，改为浏览器里的 Web 教学 Lab（28×28/40×22、Silk/Denim、Flex、三视图、Grab/Cut/Pin、侧缝、风/碰撞/撕裂、确定性 URL 与定量测试）。原项目为 C++/OpenGL/imgui，本项目为独立 JavaScript/Canvas 实现；**没有复制**源项目源码、图片或依赖。
- **作者披露**：原项目作者为真实从业者/研究者，但**未参与本单**的 Web 改编、验收或背书；本单的改编、实现、测试与文档由 AI 编码代理完成（已披露）。题面中的工作室/委托场景为合成展示语境。详见 `task/inputs/source-project.md`。

## 参考成品是什么

一个零依赖网页：左舞台 + 右侧 392 px 控制面板（移动端上下堆叠）。

- **物理**：28×28 或 40×22 网格；结构/剪切/弯曲距离约束；固定 1/60 s × 6 子步 × 4 次 XPBD 迭代；半隐式欧拉；球体与地面解析碰撞 + 摩擦；张力超过 `breakForce` 的结构边撕裂；局部剪断；抓取用固定质点集 + 阻尼弹簧；Gust 为 1.4 s、+6 m/s 的平滑脉冲；种子化风场，风为 0 时关闭气动耦合；侧缝模块在左右边界逐行配对（rest 0.02 m、compliance 0.8 m/N），关闭时不改变基础约束；顶行两端被夹持时该对保持 1.5 m，默认 Drape seam 不撕裂。
- **三个预设**：Drape（Silk，3 夹点，球体）、Wind Banner（Denim，11 夹点，无球体）、Corner Stress（Silk，四角固定，默认 Strain 视图）。
- **缝合（侧缝）**：`Seam` 按钮 / `S` / `?seam=1` 把左右边界逐行配对；默认关闭时与基础布料完全一致；开启后缝隙收紧，面板显示 `Seam gap`；基础 constraints 计数不变。
- **界面**：Wind / Gravity / Damping / Flex 滑块；Fabric、View（Shaded/Strain/Wire）、Pointer（Grab/Cut/Pin）；Pause/Gust/Seam/Reset；实时读数（active edges、pins、torn/cut、动能、平均/峰值应变、Seam gap）；HUD 显示 FPS、时间、顶点数、8 位状态 hash。
- **可复现**：URL 支持 `scene/material/wind/gravity/damping/bend/view/mode/seed/t/paused/seam`；`?t=2.5&paused=1` 定格同一帧；同一 URL 两次加载 hash 相同；`t` 上限 12 s。
- **无障碍**：语义化 label/output/radiogroup、canvas `role=img` + `aria-label` + `tabindex="0"`、状态区 `aria-live`、可见焦点环、键盘快捷键（Space/R/G/S/1–3/M）、`prefers-reduced-motion` 默认暂停。Tab 到 canvas 后方向键移动指针、Enter 执行 Grab/Cut/Pin、Esc 释放抓取；聚焦按钮的 Space/Enter 不被全局快捷键抢占（Reset/Gust 的 Space 激活原生按钮），输入控件保留原生按键。

## 已实测的关键数字

来自当前版本的 `npm run verify`（详见 `reference/evidence/verify-results.json` 与 `docs/verification-report.md`）：

| 项目 | 结果 |
|---|---|
| 自由落体（风 0、g 9.81、60 步 × 1/60、单子步） | 位移 −4.98675 m、vy −9.81 m/s，与半隐式解析式一致（阈值 1e-6） |
| 夹持（Drape 3 s） | 3 个夹点位移 0 m |
| 30% 拉伸 8×1 条带，0.25 s | 峰值结构应变 0.000298（限 0.05%） |
| 阻尼 0.4 /s，2 s | 动能比 0.201896518 = exp(−1.6) |
| 球/地面（Drape 3 s） | 最小球面间隙 1e-9 m、地面间隙 0.3807 m、球面 2 cm 内 144 个顶点、无穿透 |
| 风 8 vs 0（2 s） | 平均 x +0.2072 m、平均 z −0.2951 m；风 0 时 |mean| ≤ 2.3e-4 m |
| 确定性 | 两次运行与 1+1 s 拆分均为 `37216e9e`；seed 1/2 为 `4a86e9dd` / `b5ad7f64` |
| 应变读数 | 平均 0.4108%、峰值 8.073%；与位置独立重算一致 |
| 张力撕裂（breakForce 0.05 N） | 13 条断开，69 → 56 条有效；状态有限 |
| 弯曲（隔离剪切） | Flex 0 / 100 端部 y = 0.48638 / 0.45447，差 3.19 cm |
| 5 s 稳定 | Drape 最大速度 0.419 / 峰值应变 8.82%；Banner 1.184 / 3.93%；Stress 0.035 / 17.95%；无撕裂/剪切 |
| 抓取 / 剪切 / 夹持 | 22 质点集合被拉动 0.199 m；26 条约束被剪断；夹持冻结/释放计数准确 |
| 材质切换 | 质量 1.090561e-3 kg、invMass 一致、aero 1.35、breakForce 40、bend alpha 0.012；切换瞬间位置不变 |
| Gust（风 0 起） | 0.7 s 时平均 z −0.23489 m；再过 1 s timer = 0 |
| 预设计数 | 顶点/约束：841/4758、943/5340、841/4758 |

浏览器侧 `npm run e2e` 30/30：1440×900 布局与控件可见、Drape `t=2.5`、Strain/Wire、Banner/Denim 网格、390×844 无横向溢出、暂停/继续、四个滑块、单选组、场景切换/重置、Gust、同 URL 同 hash、reduced-motion 默认暂停、真实鼠标 Grab/Cut/Pin、聚焦按钮 Space、canvas 键盘 Grab/Cut/Pin、材质/风/pin/cut 快照 reload 精确复现、t=0 键盘/鼠标 pin 与键盘 cut 快照、t=12 边界 pin/cut 快照、Seam 按钮与 seam 状态重载、无运行时错误与远程请求。截图在 `docs/screenshots/`（`desktop.png` 1440×900、`strain.png`、`wire.png`、`banner.png`、`mobile.png` 780×1688＝390×844@2x）。

## 复跑（5 分钟）

```bash
cd reference
npm test          # 38/38；Node 20+；约 19 s
npm run verify    # 17/17；写 evidence/verify-results.json
npm run degenerate  # 6/6；五模块退化验证 D1–D6
npm start         # http://127.0.0.1:4173/ ；可用 PORT=xxxx 改端口
# 浏览器打开：
#   http://127.0.0.1:4173/?t=2.5&paused=1
#   http://127.0.0.1:4173/?scene=banner&t=2&paused=1
#   http://127.0.0.1:4173/?view=strain&t=2.5&paused=1
#   http://127.0.0.1:4173/?view=wire&t=2.5&paused=1
npm run e2e       # 可选；需 Node 22+ 与 Chrome/Edge；重写截图与 evidence/e2e-results.json
npm run demo      # 收官站点菜单；npm run demo -- --station seam 跳站深挖
npm run demo -- --list   # 站点表
npm run demo -- --all    # 非交互跑全部站点
```

干净环境：把 `project/` 复制到空目录，不需要 `npm install`；`reference/` 的 `package.json` 没有依赖字段。`npm run e2e` 可用 `CHROME=/path/to/chrome` 指定浏览器，并要求 Node 22+（内置 WebSocket）；找不到浏览器/WebSocket 时写 `skipped=true` 的“未执行”报告并以退出码 2 结束（不伪装通过）。主验收门槛是 Node 20+ 的 `npm test` 与 `npm run verify`。

## 设计选择与难点

- **为什么用 XPBD**：可以在同一套投影迭代里表达"不可伸长结构边 + 软剪切 + 软弯曲"；柔度有物理单位（m/N），便于用 `breakForce` 做可判定的撕裂；同时用 typed array 在 JS 里保持每帧毫秒级。参考实现在本机 Node 上 Drape 约 6–8 ms/帧（不含渲染），页面按固定 1/60 s 步进，渲染帧率不影响物理结果。
- **为什么剪切必须软**：若剪切边也设为 0 顺应性，曲面在面内近似刚体，Grab 拉不动、褶皱不自然。把 `shearCompliance` 放进面料表（丝 0.8、丹宁 0.30 m/N），既保留结构不可伸长，又能让布面内剪切、被抓取、自然垂褶。
- **为什么抓取用固定质点集 + 弹簧**：按指针当前半径每帧重选会"滑脱"；固定按下时的一片，再用阻尼弹簧（k=190 s⁻²、c=24 s⁻¹）驱动，指针拉远也保持抓同一片。`collectGrab/applyGrabList` 保留为可测试的底层 API。
- **可复现的关键**：求解器不用 `Math.random`/`Date.now`；seed 只决定风的正弦相位；pin/碰撞/撕裂顺序确定；`advance(2)` 与两次 `advance(1)` 逐位一致；hash 对位置按 1e-6 m 量化后做 FNV-1a。`?t=` 仍是从零重放；控件/交互改变后，当前状态（位置、速度、active、pins、时间、gust、torn/cut）序列化到 `#state=`（完整 Float64），reload 后 hash 与读数逐项一致；**暂停在 t=0（含 reduced-motion 自动暂停）时的 pin/cut 也写入快照**；`t`/`state` 上限 12 s（Float64 720 tick 累计 12.000000000000176，快照条件留 1e-9 容差以覆盖文档端点 12 s），更晚不复现。state 在 fragment 中，不发送给静态服务器；URL 可能较长。
- **视觉**：Canvas 2D 的画家算法 + 平滑顶点法线 + 双面棚拍光/Blinn 高光；用 0–20% 应变色带显示夹持/接触区；被剪断/撕裂的 quad 不再绘制。没有 WebGL、没有图片、没有外部字体，所以在无 GPU 的干净环境也能跑。
- **专家难度的来源**：不是堆功能，而是同时满足相互拉扯的约束——不可伸长与可抓取（软剪切）、软弯曲（Flex 指数映射）、碰撞不穿透与稳定（固定步进/子步）、可撕裂与可复现（张力阈值/确定性）、视觉与数值指标一致（应变读数独立可验）、干净的 1440 与 390 布局。每题都需要用测试/截图/数值证明，而不是"看起来像布"。

## 验证状态（如实区分）

- **已实测**：上面列出的 Node 测试（38）、verify 17 项、Chrome headless e2e 30 项、degenerate 6/6、5 张截图；运行环境 Windows + Node 24 + 本机 Chrome。`reference/evidence/*.json` 是当前版本的机器输出。
- **自评**：V1–V7 视觉/可访问性项由交付方对照设计稿与截图检查；没有人类设计专家或第三方验收签署。
- **未验证**：Firefox/Safari、真实移动设备、不同 GPU/刷新率下的性能、长期（>5 s）激进的撕裂/剪切组合、真实面料参数标定；`npm run e2e` 需要 Node 22+ 的全局 WebSocket 与 Chrome/Edge，缺失时写 `skipped=true` 的未执行报告并以退出码 2 结束（不会记作通过）。
- 所有数值是交付方自测，不是第三方认证；评审可在干净环境复跑。

## 范围与修改边界

不在范围内：自碰撞、布-布碰撞、服装版型/多片裁片及工业缝制、离线烘焙/渲染、真实面料测量与参数辨识、生产级 CAD 精度、后端/账号、原生端、多用户协作。基础侧缝（side seam）已纳入本单。当前实现是实时交互演示与评测参考，不是生产布料 CAD。

验收窗口内最多 3 轮修订；新增物理项、场景、平台、后端或超出上述范围的需求另行估算。范围与许可细节见 `SOURCES_AND_LICENSES.md`。

## 许可

- `reference/` 代码：MIT（`LICENSE-CODE.txt`）。
- 题面、rubric、输入数据、设计稿、文档、截图：CC BY 4.0（`LICENSE-DOCS.md`；法律文本全文 `LICENSE-CC-BY-4.0.txt`）。
- 来源项目 PositionBasedDynamics：MIT（`LICENSE-PBD.txt`；仅作来源/方法/场景语义参考，未分发其代码或素材）。
- MIT 的授权文本包含 use / copy / modify / distribute 等权利；CC BY 4.0 Section 2(a)(1) 包含 reproduce / Share / produce Adapted Material 的权利且不按用途设限。据此，本包可用于使用、修改、再分发与衍生使用（含训练/评测/改写用途）；许可原文未逐字列明“AI 训练”，本单未取得单独的 AI 训练书面授权或豁免；若买方要求一份单独命名 AI 训练的书面授权，需在验收前确认。使用时保留署名、许可原文与改动说明。署名建议：`Atelier Cloth Lab — ClawHunt #13696 (AI coding agent)`；来源项目署名：`PositionBasedDynamics, Jan Bender and contributors, MIT`。
- 作者披露：本单的 Web 改编、参考实现、测试与文档由 AI 编码代理编写（DeepSeek Harness / lead agent，2026-12-25）；来源项目 PBD 的作者 Jan Bender 为真实研究者/工程师，但未参与本单、未验收或背书；题面委托场景为合成展示语境。
