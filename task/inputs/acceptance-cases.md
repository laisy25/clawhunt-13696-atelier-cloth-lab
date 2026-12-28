# 验收用例（可执行）

这些用例对应 [`../rubric.md`](../rubric.md) 的 Q1–Q14 与部分 F 项。除非特别说明，均使用参考实现 `reference/src` 中的配置键（`buildConfig(scene, overrides)`）与 `ClothSolver`；候选用等价接口时以可观察结果为准。所有数值容差是验收阈值，不是展示值。

通用约定：`drape` 预设 28×28、841 顶点、4758 约束；`banner` 40×22、943 顶点、5340 约束；`stress` 28×28、841 顶点、4758 约束。默认 `substeps=6`、`iterations=4`、`fixedDt=1/60`。

| 编号 | 输入 / 操作 | 预期（是 / 否） |
|---|---|---|
| A1（Q1） | `buildConfig('drape', {wind:0, gravity:9.81, damping:0})`；改 `substeps=1`、`pins=[]`、`sphere=null`、`floor=-1000`、`tear=false`；`advance(1)`。 | 顶点 y 位移 = −9.81·h²·n(n+1)/2 = −4.98675 m（n=60，h=1/60，±1e-6）；vy = −9.81 m/s（±1e-6）；x/z 不漂移。 |
| A2（Q2） | 默认 `drape`，`advance(3)`。 | (0,0)、(14,0)、(28,0) 三个夹持质点位移 ≤1e-12 m；`invMass===0`；`pinCount()===3`。 |
| A3（Q3） | `drape` 改 `cols=8, rows=1, width=0.8, height=0.06, topY=0.55, pins=[[0,0],[0,1]]`；`wind=0, gravity=0, damping=1`；球/地面关闭；所有 x 绕固定端放大 1.3；`advance(0.25)`。 | 初始峰值应变 >20%；结束时 `measureStrain().max ≤ 0.0005`（0.05%）；状态有限。 |
| A4（Q4） | `drape` 关闭球/地面、`pins=[]`、`wind=0, gravity=0, damping=0.4`；所有速度设为 `[1.5,0,0]`；`advance(2)`。 | KE 比 = exp(−1.6) = 0.201897（±1e-6）；阻尼 0.8 时为 exp(−3.2)。 |
| A5（Q5） | 默认 `drape`，`advance(3)`。 | 所有质点到球心距离 − R ≥ −1e-6；到地面 ≥ −1e-6；距离 ≤ R+0.02 的质点数 ≥50；位置有限。 |
| A6（Q6） | 分别 `drape` 风 0 与 8，`advance(2)`。 | 平均 x：风 8 比风 0 大 >0.04 m；平均 z：小 <−0.25 m；风 0 的 |mean x|、|mean z| ≤1e-3 m。 |
| A7（Q7） | 同一配置（`wind=8`）两次 `advance(2)`；一次拆成两次 `advance(1)`；`seed=1` 与 `seed=2` 各 `advance(1.5)`。 | 前两者 hash 与位置逐位相同；seed 1/2 的 hash 不同；源码无 `Math.random`、`Date.now` 参与求解。 |
| A8（Q8） | 默认 `drape`，`advance(2)`；用每个有效结构边的 `(|x_i−x_j|−rest)/rest` 独立重算。 | 重算的 mean/max 与 `measureStrain()`、`getStats()` 差 ≤1e-9；报告顶点 841、约束 4758、pins 3、torn/cut 0。 |
| A9（Q9） | `drape` 改 `cols=1, rows=10, width=0.2, height=1.0, topY=0.8, pins=[[0,0]]`；`wind=0, gravity=9.81, damping=0.001, sphere=null, floor=-1000, bend=0, tear=true, breakForce=0.05`；`advance(1)`。 | `torn ≥ 1`；`activeCount() === constraintCount − torn`；`cut===0`；状态有限。 |
| A10（Q10） | 悬臂：`cols=8, rows=1, width=0.8, height=0.06, topY=0.55, pins=[[0,0],[0,1]]`；`wind=0, gravity=9.81, damping=1.2, sphere=null, floor=-1000, tear=false`；将 `shearCompliance=0` 以隔离弯曲；Flex 0 与 100 各 `advance(4)`。 | (8,0) 质点 y：Flex 0 比 Flex 100 高 >0.015 m；`bendCompliance` 分别为 0.02125 与 0.34 m/N。 |
| A11（Q11） | `drape`、`banner`、`stress` 各 `advance(5)`。 | 位置/速度有限；最大速度 <45 m/s；平均应变 <3%；峰值应变 <35%；默认 `torn===0`、`cut===0`。 |
| A12（Q12） | 默认 `drape` 运行 0.5 s；在自由质点处 `collectGrab(pos, 0.18)`，目标为原位置 z+0.2，调 `applyGrabList` 6 次；另在 0.5 s 后于某三维质点处 `cutAt(pos, 0.06)`；对另一自由质点 `togglePin` 两次。 | 抓取集合 ≥3 且被拉动 >0.03 m，夹点 y 保持 0.9；`cutAt` 返回 `removed ≥5` 且 `cut===removed`；pin 后 `invMass===0` 且 0.5 s 位置不变，释放后 `invMass===invMassBase`。 |
| A13（Q13） | 默认 `drape` 运行 0.5 s，记录位置；`setMaterial('denim')`；`advance(0.3)`；`setMaterial('velvet')`。 | mass = 0.38·dx·dy；`invMassBase = 1/mass`；`aero=1.35`；`breakForce=40`；Flex 50 时弯曲 alpha = 0.012；切换瞬间位置不变；0.3 s 后有限；非法材质返回 false。 |
| A14（Q14） | `drape(wind=0)`，`triggerGust()`，`advance(0.7)`；再 `advance(1)`。 | 0.7 s 后平均 z < −0.05 m 且 `gustTimer≈0.7`；再 1 s 后 `gustTimer===0`；有限。 |
| B1（F1/F2） | `npm test`、`npm run verify`、`npm start`；页面加载 `?t=2&paused=1`。 | 测试/verify 全部 PASS；HTTP 200；`state.time===2`，`state.paused===true`；HUD 时间 2.00。 |
| B2（F3/F7） | 依次加载三个预设；分别加载同一 URL 两次（例如 `?scene=banner&material=silk&wind=8&gravity=9&damping=0.4&bend=70&view=wire&mode=cut&seed=7&t=2&paused=1`）。 | 控件值为预设/URL 值；两次 hash 相同；Reset 后与全新加载同场景 hash 相同。 |
| B3（F4/F5/F8） | 改滑块、点 Gust、切材质、切视图；运行/暂停对比读数。 | 配置与输出文本同步；Gust 在 0.7 s 处平均 z < −0.05 且随后回落；材质切换不瞬移；读数与 `getStats()` 一致，暂停时不变。 |
| B4（F6/V） | 1440×900 与 390×844 截图；Grab 拖动、Cut 划线、Pin 点击；读取 `scrollWidth`。 | 视觉项按 rubric V1–V5；Grab 后自由质点移动且夹点不动；Cut 后 `cut>0` 且出现缺口；Pin 计数变化；`scrollWidth ≤ 视口宽`。 |
| B5（F7/V6） | 暂停时把材质切到 Denim、风调到 12，再执行 Pin 与 Cut；每次捕获 `location.href`、导航回该 URL，比较 hash、时间、active、pins、torn/cut、平均/峰值应变与动能；另在 `?paused=1` 的 t=0 用键盘/鼠标 Pin、键盘 Cut 后重载比较 pins/cut/active/hash；另在 `?t=12&paused=1` 执行 Pin+Cut 后重载比较（覆盖 720 tick 累计 12.000000000000176 的对应处理）；另聚焦 Reset/Gust 按 Space，Tab 到 canvas 用方向键与 Enter 执行三种 Pointer 模式。 | 重载后 hash 与上述读数逐项相同（状态快照精确，含 t=0 与 t=12 的 pin/cut）；URL 含 `state` 快照（可在 `#` fragment）；聚焦按钮的 Space 激活原生按钮（Reset 时间归零、Gust timer>0，不触发全局暂停）；canvas 的键盘抓取/剪断/夹持均生效。 |
| B6（D4/Seam） | 加载 `?wind=0&t=0.5&paused=1&scene=drape&seed=5`；点 Seam（或按 S）；恢复播放约 0.9 s 后暂停；读取 `seamActive`、`seamGapMean`、按钮 aria-pressed 与 URL；重载 URL。 | 关闭时 seamActive=0；开启后 seamActive=29，gap 从 1.5 明显收紧，按钮 aria-pressed=true，URL 含 `seam=1` 与 `#state`；重载后 seamActive/gap/hash/time 与重载前一致；基础 constraints 仍 4758。 |
| B7（D1–D9） | `npm run degenerate`、`npm run demo -- --list`、`npm run demo -- --station seam`、`npm run demo -- --all`；按 `ACCEPTANCE-CHECKLIST.md` 检查原 34 条 + D1–D9。 | 6/6 Node 退化站、7 站菜单、跳站/全站可运行；原 34 条与 D1–D9 均有可点检证据；独立 `reference/` 干净环境记录见 `docs/FINAL-ACCEPTANCE.md`。 |

## 复跑方式

```bash
cd reference
npm test          # Node 20+，零依赖，约 20 s
npm run verify    # 汇总关键定量结果并写 evidence/verify-results.json
npm run e2e       # 可选：需要 Node 22+ 与本机 Chrome/Edge；生成截图与 e2e 证据；无 WebSocket/浏览器时写未执行报告并退出码 2
npm run degenerate  # 6/6 Node 模块退化站（D1–D6）
npm run demo      # 7 站收官演示菜单（--list / --station / --all）
npm start         # http://127.0.0.1:4173/
```

复跑时请把 `reference/` 复制到空目录，确认不需要 `npm install`。浏览器验证以 Chrome 最新稳定版为准；Firefox/Safari 与真机未在本次验收中验证。
