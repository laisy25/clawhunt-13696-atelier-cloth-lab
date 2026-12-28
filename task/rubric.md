# Atelier Cloth Lab — 验收 rubric（34 条，全部为「是 / 否」）

适用对象：按 [`original-request.md`](original-request.md) 与 `inputs/` 交付的布料模拟视觉编程作品。
配套机器可读版本：[`rubric.json`](rubric.json)（字段 `id / title / group / criterion / check / critical`）。

- 组别与条数：视觉与交互表面 V1–V7（7）；功能 F1–F8（8）；定量物理与数据 Q1–Q14（14）；题包、权利与范围 S1–S5（5）。
- **通过规则**：19 条关键项（Q1–Q11、F1、F3、F6、F7、S1–S4）必须全部为「是」，且 34 条中至少 31 条为「是」。
- 每条只判「是 / 否」，不设部分分。检查命令以参考实现 `reference/` 为准；候选实现可替换为等价的脚本/浏览器操作，但必须能复现观察结果。
- 参考实现的逐项自评与证据索引见 `../docs/TRACEABILITY.md`；视觉项以固定视口截图核对，不声称人类专家评审。

## 视觉与交互表面

| ID | 关键 | 验收条件（是 / 否） | 怎么查 |
|---|---|---|---|
| V1 | 否 | 1440×900 下左侧舞台与 392 px 面板并排；标题、场景说明、HUD、全部控件与 7 个读数（含 Seam gap）无遮挡、无裁切、无横向溢出；配色与 `design-mock.svg` 一致（#070a0f / #e4ba78，衬线标题 + 无衬线正文）。 | 截 `docs/screenshots/desktop.png`；`documentElement.scrollWidth <= 1440`；逐个控件 bounding box 在视口内。 |
| V2 | 否 | Shaded 视图有平滑棚拍光照与褶皱；球体、地面网格、接触阴影可见；Silk 与 Denim 颜色/光泽明显不同；三个夹持点有标记。 | 看 `desktop.png`（silk）与 `?scene=banner&paused=1&t=2` 的 denim 截图；确认球体、地面网格、三个金色夹点；切换材质后颜色与高光改变。 |
| V3 | 否 | Strain 视图按 0–20% 局部边长应变着色并显示对应图例；夹持点/接触区出现高应变暖色；被剪断或撕裂的 quad 不涂层。 | 打开 `?scene=drape&view=strain&t=2.5&paused=1`；图例刻度为 0/10/20%；静止区域为青绿、夹持与接触处变暖；切口处不绘制。 |
| V4 | 否 | Wire 视图只画仍生效的结构边；被剪断/撕裂的 quad 不填充；Cut 后出现可见缺口且模拟仍稳定。 | 打开 `?view=wire&t=2.5&paused=1`，切到 Cut 横穿布料；`solver.cut > 0`；缺口处 quad 消失（`docs/screenshots/wire.png`）。 |
| V5 | 否 | 390×844 下舞台高度 ≥ 330 px，面板在下方堆叠，全部控件可达，文字不裁切，`documentElement.scrollWidth <= 390`。 | Chrome 设备度量 390×844、DPR 2；检查 `scrollWidth` 与控件 bounding box；截 `docs/screenshots/mobile.png`。 |
| V6 | 否 | 控件有 label 与单位；canvas 有 `role="img"`、`aria-label`、`tabindex="0"`，方向键移动键盘指针，Enter 执行当前 Pointer 动作（Grab/Cut/Pin），Esc 释放抓取，`S` 切换 Seam；`:focus-visible` 可见；聚焦按钮的 Space/Enter 激活按钮，不被全局快捷键抢占；状态区 `aria-live="polite"`；`prefers-reduced-motion: reduce` 默认暂停。 | 检查 `index.html` 的 label/for、output/for、`role="radiogroup"`、`aria-live`、`aria-label`、tabindex 与键盘帮助；Tab 到 canvas 用方向键+Enter 测三种 Pointer；聚焦 Reset/Gust/Seam 按 Space，断言 Reset 时间归零、Gust timer > 0、Seam 切换；按 S；模拟 reduced-motion 后重载断言暂停。 |
| V7 | 否 | 页面无 console error / 失败网络请求，2 秒内完成首帧，无远程资源；启动后 HUD 显示 8 位 hash 与数值。 | CDP 监听 `Runtime.exceptionThrown`、`Log.entryAdded` 与网络请求；断言 0 error、无远程请求、`#hud-hash` 为 8 位十六进制。 |

## 功能

| ID | 关键 | 验收条件（是 / 否） | 怎么查 |
|---|---|---|---|
| F1 | 是 | Node 20+ 即可；无需 `npm install`、无需联网；`npm start` 提供页面，`npm test` 通过，`npm run verify` 全部 PASS。 | 把 `reference/` 复制到空目录，依次跑 `npm test`、`npm run verify`、`npm start`；访问首页返回 200 和 `index.html`。 |
| F2 | 否 | 模拟固定 1/60 s 一帧并子步进；暂停冻结时间与状态，继续播放不追帧；每帧最多补 4 步；`advance(2)` 与两次 `advance(1)` 状态一致。 | 浏览器暂停 0.5 s 后读 `#hud-time`；Node 中分别调用 `advance(2)` 与 `advance(1)`×2，比较 `stateHash()`。 |
| F3 | 是 | Drape / Banner / Stress 三个预设各自加载网格、夹持、材质、参数、球体与默认视图；Reset 回到同一状态；顶点/约束数分别为 841/4758、943/5340、841/4758。 | 逐个切换场景，对照 `inputs/scene-presets.json`；Reset 后 hash 与同一场景全新加载一致。 |
| F4 | 否 | Wind / Gravity / Damping / Flex 滑块即时改写求解器，显示带单位的值（m/s、m/s²、/s、%），并夹紧到范围；Flex 只改弯曲顺应性。 | 拖动每个滑块，核对 `solver.config` 与输出文本；Flex=0/100 时弯曲约束 alpha 分别为 `FABRICS[material].bendCompliance × 0.25/4`。 |
| F5 | 否 | Gust 产生 1.4 s、+6 m/s 的平滑脉冲并衰减到 0；暂停时按 Gust 会恢复播放；不产生 NaN；Drape/Banner 可见响应。 | 风为 0 时 `triggerGust()`；0.7 s 后平均 z < -0.05 m 且 timer > 0；再过 1.0 s timer 恰为 0，状态有限。 |
| F6 | 是 | Grab 拖动时持续抓住按下时选中的质点集，已固定夹点不动；Cut 移除局部约束与对应 quad；Pin 切换夹持；光标与提示随模式变化。 | 用 CDP 鼠标从自由质点拖动：其 z 位移且三个夹点仍在 y=0.9；切 Cut 拖动后 `solver.cut > 0`；切 Pin 点击自由质点，pin 数变化。 |
| F7 | 是 | scene/material/wind/gravity/damping/bend/view/mode/seed/t/paused/seam 经 URL 往返；`?t=<秒>` 先快进再按需暂停；同一 URL 两次加载 hash 相同；改控件或 pin/cut（含暂停在 t=0 与 t=12 端点）后生成的 URL（含序列化状态快照，可在 fragment 中）reload 后 hash 与读数一致；12 s 内快照精确。 | 加载 `?scene=banner&material=silk&wind=8&gravity=9&damping=0.4&bend=70&view=wire&mode=cut&seed=7&t=2&paused=1` 两次比较；暂停时改材质/风，捕获 URL 重载比较 hash 与读数；执行 pin/cut 后捕获重载比较 pins/cut/active/hash；切换 Seam 后捕获重载比较 seamActive/seamGap/hash；在 paused t=0 用键盘/鼠标 pin 与键盘 cut 后重载比较；在 t=12（720 tick 累计 12.000000000000176）pin+cut 后重载比较；确认 `?t=` 重放仍可用且控件变化后 URL 更新。 |
| F8 | 否 | Silk/Denim 实时切换会更新质量、风阻、断裂阈值、弯曲顺应性与配色，且不会瞬移粒子；读数显示 active edges、pins、torn/cut、动能、平均/峰值应变与 `Seam gap`，运行中更新、暂停时冻结。 | `setMaterial('denim')` 后核对 `invMass` 与 `aero` 变化、位置不变；在 1×10 条带上触发撕裂；切换 Seam 并核对 `#stat-seam`/Seam gap；比较 `#stat-*` 与 `solver.getStats()`。 |

## 定量物理与数据

| ID | 关键 | 验收条件（是 / 否） | 怎么查 |
|---|---|---|---|
| Q1 | 是 | 风 0、重力 9.81、阻尼 0、无夹持、关闭碰撞；60 步 × 1/60 s、单子步时位移为 −4.98675 m、速度为 −9.81 m/s（容差 1e-6）。 | Node：`drape` 设 `wind=0, gravity=9.81, damping=0, substeps=1, pins=[], sphere=null, floor=-1000, tear=false`；`advance(1)` 后对照 −9.81·h²·n(n+1)/2 与 −9.81·h·n。 |
| Q2 | 是 | Drape 在 6 m/s 风与 9.81 m/s² 重力下运行 3 s，三个夹持质点位移 ≤ 1e-12 m，`invMass` 保持 0。 | 记录 (0,0)、(14,0)、(28,0) 初值，`advance(3)` 后比较；`pinCount() === 3`。 |
| Q3 | 是 | 8×1 条带（左端两点固定）沿 x 拉伸 30%，在 6 子步 × 4 迭代下 0.25 s 后峰值结构应变 ≤ 0.05%。 | 设 `cols=8, rows=1, width=0.8, height=0.06, topY=0.55, pins=[[0,0],[0,1]]`，无风/重力/碰撞，`damping=1`；x 绕固定端放大 1.3 后 `advance(0.25)`，读 `measureStrain().max`。 |
| Q4 | 是 | 无重力无风、阻尼 0.4 /s、初始均匀速度 1.5 m/s 的布，2 s 后动能比为 exp(−1.6) = 0.201897（容差 1e-6）。 | Node：关闭碰撞，速度全设为 [1.5,0,0]；记录 KE，`advance(2)`，比较 KE/KE0；阻尼 0.8 时应为 exp(−3.2)。 |
| Q5 | 是 | 默认 Drape 运行 3 s 后，无质点穿入球体超过 1e-6 m 或低于地面；至少 50 个质点在球面 2 cm 内；动能有限。 | `advance(3)` 后断言 `minSphereDistance() >= -1e-6`、`minFloorDistance() >= -1e-6`、球面 2 cm 内计数 ≥ 50、位置有限。 |
| Q6 | 是 | 2 s 后，风 8 m/s 相对无风使平均 x 至少增加 0.04 m、平均 z 至少减少 0.25 m；风 0 时平均 x、z 与 0 的偏差 ≤ 1e-3 m。 | Node 比较 `drape(wind=0)` 与 `drape(wind=8)` 的均值。 |
| Q7 | 是 | 相同配置与 seed 两次运行位置和 hash 完全一致；`advance(2)` 等于两次 `advance(1)`；seed 1 与 2 在风下结果不同；求解器不受 `Math.random`/系统时间影响。 | Node 比较 hash 与位置；拆分步进比较；seed 1/2 各跑 1.5 s 后 hash 不同；grep 源码无 `Math.random`/`Date.now`。 |
| Q8 | 是 | `getStats()` 的平均/峰值结构应变与从有效结构边独立重算的结果误差 ≤ 1e-9；Drape 报告 841 顶点、4758 约束。 | `advance(2)` 后按 `(|x_i−x_j|−rest)/rest` 重算，比较 `measureStrain()` 与 `getStats()`；核对计数。 |
| Q9 | 是 | 1×10 Silk 条带（0.2×1.0 m、单端固定、重力 9.81）在 `breakForce=0.05 N` 下 1 s 内至少断 1 条结构边；`activeCount = total − torn`；状态有限。 | Node：条带 `cols=1, rows=10, width=0.2, height=1.0, topY=0.8, pins=[[0,0]]`，球/地面关闭；`advance(1)`；断言 `torn >= 1`。 |
| Q10 | 是 | 8×1 悬臂（左端两点固定，重力 9.81，阻尼 1.2，关闭剪切以隔离弯曲）4 s 后，Flex 0 的端部比 Flex 100 少下垂至少 1.5 cm；有效弯曲顺应性分别为 0.02125 与 0.34 m/N。 | Node 运行两组（`shearCompliance=0`），比较 (8,0) 质点 y；核对 `bendCompliance` 与 `0.085×0.25/4` 一致。 |
| Q11 | 是 | 三个预设各 5 s 后位置与速度有限，最大速度 < 45 m/s，平均应变 < 3%，峰值应变 < 35%，默认无撕裂/剪切。 | Node：逐场景 `advance(5)`，断言有限性、最大速度、应变上界、`torn===0`、`cut===0`。 |
| Q12 | 否 | `collectGrab` 返回固定质点集；`applyGrabList` 持续将该集合拉向目标且不动夹点；`cutAt` 精确返回并计数局部移除的约束；`togglePin` 切换 `invMass` 并冻结/释放质点。 | Node：围绕自由质点收集后向 +0.2 m 拉 6 次，断言位移 > 0.03 m 且三个夹点仍在 0.9；在三维质点处剪断，`removed >= 5`；两次 `togglePin` 检查 `invMass` 与冻结位置。 |
| Q13 | 否 | `setMaterial` 更新 `arealMass`、`invMass`、`aero`、`breakForce`、弯曲顺应性与配色，不瞬移粒子；非法材质返回 false。 | Node：记录位置后 `setMaterial('denim')`，断言 mass = 0.38×dx×dy、`invMass = 1/mass`、`aero=1.35`、`breakForce=40`、Flex 50 时弯曲 alpha = 0.012，位置不变；`advance(0.3)` 有限；非法名返回 false。 |
| Q14 | 否 | 风 0 时触发 Gust，0.7 s 后平均 z < −0.05 m 且 timer 仍为正；再 1 s 后 timer 恰为 0；状态有限。 | Node：`drape(wind=0)`，`triggerGust()`，`advance(0.7)`，断言平均 z 与 timer；`advance(1)` 后 `gustTimer === 0`。 |

## 题包、权利与范围

| ID | 关键 | 验收条件（是 / 否） | 怎么查 |
|---|---|---|---|
| S1 | 是 | 同一目录含 `original-request.md`、`inputs/`（来源项目、设计稿、面料库、场景预设、验收用例、README）、`reference/`（可运行实现、测试、验证）与 `rubric.md/json`；README 索引，TRACEABILITY 表覆盖每条 rubric。 | 查看 `project/` 树；打开 README 与 `docs/TRACEABILITY.md`。 |
| S2 | 是 | 所有素材为原创或可追溯；本题是真实公开项目 PositionBasedDynamics（Jan Bender；MIT）的 Web 教学化改编，`source-project.md` 记录仓库/commit/ClothDemo 映射；原创代码 MIT、原创文档/数据/设计 CC BY 4.0、源项目 MIT 许可与署名保留；许可不限制用途，但原文未逐字列明 AI 训练，未单独书面授权/豁免；披露 AI 改编作者；无真实客户数据、凭证、PII 或无权第三方内容。 | 读 `SOURCES_AND_LICENSES.md`、`LICENSE-CODE.txt`、`LICENSE-DOCS.md`、`LICENSE-PBD.txt`、`task/inputs/source-project.md`；核对源项目仓库/commit/MIT 与每个资产的来源行；确认许可范围/AI 训练措辞、AI 与源项目作者披露、无内置第三方字体/代码与 PII。 |
| S3 | 是 | 干净副本中 `npm test`、`npm run verify` 通过；verify 写出机器可读证据；报告数字与当前代码一致；包内文件有 SHA-256 清单。 | 复制 `reference/` 到临时目录跑测试与 verify；对照 `evidence/verify-results.json` 与 `docs/verification-report.md`；重算 `docs/SHA256SUMS.txt`。 |
| S4 | 是 | Web 改编、三预设、面料表、设计稿、参考实现、测试与文档为本单编写，并基于已署名的真实项目 PBD（MIT；未复制源码）；不复制其他订单；本地目录关键词扫描未发现布料/XPBD 题材。 | 检查 `original-request.md`、inputs、`source-project.md` 与源码头；对目录检索 布料/cloth/XPBD/fabric/textile/织物/服装，结果写入 `docs/TRACEABILITY.md`；确认 PBD 署名与无其他订单复用。 |
| S5 | 否 | 范围外事项明确（自碰撞、布-布碰撞、服装版型/多片裁片、离线烘焙、后端/账号、原生 App、生产级 CAD）；基础侧缝已纳入范围；报价覆盖验收窗口内至多 3 轮修订。 | 读 README 范围段与 `SOURCES_AND_LICENSES.md` 限制段；确认排除清单、基础侧缝的包含关系与 3 轮修订条款。 |
