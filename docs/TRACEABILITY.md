# 追踪矩阵（Traceability）

本文件回答两件事：客户的 5 条验收标准分别落在哪些文件/结果上；rubric 的 34 条各自由什么证据支撑。所有「自评」为交付方自测，不是第三方或人类专家认证。

## 一、买方 5 条验收标准

| # | 标准 | 交付物 / 结果 | 位置 |
|---|---|---|---|
| 1 | 四部分齐全，同一目录/仓库 | 原始需求 `task/original-request.md`；输入 `task/inputs/`（来源项目与改编映射、设计稿、面料表、场景预设、验收用例、说明）；参考成品 `reference/`（源码、测试、verify、e2e、证据）；rubric `task/rubric.md` + `rubric.json` | 本包；`README.md` 目录树 |
| 2 | 干净环境可启动、与需求逐条对应、达可交付水准 | 零依赖；`npm test` 38/38；`npm run verify` 17/17；`npm run e2e` 30/30（Chrome headless）；`npm start` 提供页面；截图 5 张；URL `?t=2.5&paused=1` 可重放、控件/交互后的 `#state=` 快照 reload 精确；需求 R1–R4 的功能/数值见 `docs/verification-report.md` | `reference/README.md`、`docs/verification-report.md`、`reference/evidence/`、`docs/screenshots/` |
| 3 | rubric 对视觉/功能/定量可判定 | 34 条（V7/F8/Q14/S5），19 条关键项；每条为是/否 + 检查方法；通过规则：关键项全「是」且 ≥31/34 | `task/rubric.md`、`task/rubric.json`；本文件下表 |
| 4 | 素材来源与授权覆盖训练并允许改写 | 来源路径：真实公开项目 PositionBasedDynamics（Jan Bender；MIT；commit 可查）的 Web 教学化改编；Web 改编/场景/数据/设计/参考实现/文档为本单 AI 代理编写并披露；原创代码 MIT、原创文档/数据/设计 CC BY 4.0、源项目 MIT 许可与署名随包；依许可条款可用于训练/评测/改写（原文未逐字列明 AI 训练，未单独书面授权/豁免）；无真实数据/凭证/PII/无权第三方内容 | `SOURCES_AND_LICENSES.md`、`task/inputs/source-project.md`、`LICENSE-PBD.txt`、`LICENSE-CODE.txt`、`LICENSE-DOCS.md`、`LICENSE-CC-BY-4.0.txt` |
| 5 | 指定场景/题型、不重复 | 物理与工程仿真 · 布料模拟 · 专家；PBD 真实项目的 Web 改编 + 本单原创场景/数据/设计/代码；本地 670 条历史题目索引关键词扫描 0 匹配（见下） | 本文件 S4；`task/original-request.md`；`reference/README.md` |

## 二、Rubric 34 条：参考实现自评（全部「是」，待独立评审复核）

图例：C = 关键项。视觉项为自评（固定视口截图 + DOM 检查），不声称人类专家评审。

| ID | C | 自评 | 证据 / 复跑方式 |
|---|---|---|---|
| V1 |  | 是 | `docs/screenshots/desktop.png`（1440×900）；e2e E1 断言 `scrollWidth<=1440`、舞台 1048 px、面板 392 px、16 个控件/读数（含 Seam 按钮与 Seam gap）在视口内；设计稿 `task/inputs/design-mock.svg`。 |
| V2 |  | 是 | `desktop.png`（Silk、3 个夹点、球体、地面网格、接触阴影）；`banner.png`（Denim 靛蓝）；材质/视图切换由 e2e E9 覆盖。 |
| V3 |  | 是 | `strain.png`；e2e E3 断言 `view=strain`、图例可见、峰值应变 8.1% > 5%；渲染器 0–20% 色带，`legend` 刻度 0/10/20%。 |
| V4 |  | 是 | `wire.png`；e2e E15 真实拖动后 `solver.cut` 由 0 增至 42；渲染器跳过被移除结构边所在的 quad。 |
| V5 |  | 是 | `mobile.png`（390×844@2x）；e2e E6 断言 `innerWidth=390`、`scrollWidth<=390`、舞台高 ≥330、面板宽 392→390、控件横向不越界。 |
| V6 |  | 是 | `index.html` 的 label/output、`role="radiogroup"`、`aria-live`、`aria-label`、canvas `tabindex="0"`/`aria-describedby="kbd-help"`、`:focus-visible`；e2e E13 模拟 `prefers-reduced-motion: reduce`，断言默认暂停；E18/E19 聚焦 Reset/Gust 按 Space 走原生按钮激活；E20/E21 画布方向键+Enter 执行 Pin/Cut/Grab；`S`/Seam 按钮/`aria-pressed` 由静态测试与 e2e E29/E30 覆盖；静态测试检查语义属性与键盘帮助。 |
| V7 |  | 是 | e2e 每个场景重置错误数组并监听 `Runtime.exceptionThrown` + `Log.entryAdded` + `Network.requestWillBeSent`；E1/E17 断言 0 运行时错误、0 远程请求；`#hud-hash` 为 8 位十六进制。 |
| F1 | C | 是 | `npm test` 38/38、`npm run verify` 17/17；`npm start` 后 HTTP 200；零依赖，无 `npm install`。静态测试检查 package.json 无依赖字段、无远程 URL/fetch。 |
| F2 |  | 是 | e2e E7：点击 Pause 后继续运行 450 ms 时间前进；再次 Pause 后 300 ms 时间不变；`advance(2)` 与两次 `advance(1)` 的 hash 相同（测试/verify Q7）。 |
| F3 | C | 是 | e2e E5：`?scene=banner` → 943 顶点/5340 约束/11 夹点/Denim；E10：切换场景 + Reset 回到同状态。`npm test` 断言三预设计数；`verify` EX1。 |
| F4 |  | 是 | e2e E8：wind 10、gravity 5、damping 0.5、bend 80 后 `solver.config` 与 `#wind-out` 同步；`bendCompliance` 随 Flex 改变；静态测试检查 4 个 range 的 label/output。 |
| F5 |  | 是 | e2e E11：暂停时点 Gust 恢复播放，`gustTimer>0`，1.7 s 后为 0；`verify` Q14：风 0 时 0.7 s 平均 z −0.23489。 |
| F6 | C | 是 | e2e E14 真实鼠标拖动：0.65 s 内被抓质点位移 >1 cm、夹点 y 保持 0.9；E15 Cut 后 cut=42；E16 Pin 后夹点数 +1；指针模式 radio 与 cursor 在 main.js 中切换。 |
| F7 | C | 是 | e2e E12 同一 URL 两次 hash 相同；E2 URL `t=2.5&paused=1` 时间为 2.5；E22 暂停时切 Denim 后 `#state=` URL reload 的 hash/time/active/pins/strain/KE 逐项一致；E23 风调到 12 后同样精确；E24 暂停时 pin+cut 后同样精确；E25–E27 覆盖 t=0（显式 paused）键盘 Pin、鼠标 Pin、键盘 Cut 后 URL 含 `#state=` 且 reload 的 pins/cut/active/hash 一致；E28 覆盖 `?t=12&paused=1`（720 tick 累计 12.000000000000176）的 Pin+Cut 重载；E29/E30 覆盖 Seam 按钮/`seam=1`/`#state=` 与 seam 指标重载；Node snapshot 测试验证位置/速度/active/pins/time/gust/torn/cut 往返与后续步进一致；`parseParams` 单测、`history.replaceState` 在控件/交互事件中调用。 |
| F8 |  | 是 | `setMaterial` 单测（Q13）；e2e E9 切 Denim；撕裂 Q9；读数由 e2e E1/E8/E11 与 `getStats()` 对比；`Seam gap`/seam 指标由 e2e E29/E30 与 D6 覆盖；暂停冻结由 E7 覆盖。 |
| Q1 | C | 是 | verify Q1：位移 −4.98675、vy −9.81，与解析式一致；solver 单测同断言。 |
| Q2 | C | 是 | verify Q2：最大位移 0 m；单测断言三个夹点 `invMass=0`、位置不变。 |
| Q3 | C | 是 | verify Q3：0.000298 ≤ 0.0005；单测（阈值 0.0005）。 |
| Q4 | C | 是 | verify Q4：0.201896518 = exp(−1.6)；单测同。 |
| Q5 | C | 是 | verify Q5：最小球面间隙 1e-9、地面 0.3807、球面 2 cm 内 144 点；单测断言不穿透与 ≥50 接触。 |
| Q6 | C | 是 | verify Q6：Δx +0.2072、Δz −0.2951；风 0 均值 ≤2.3e-4；单测。 |
| Q7 | C | 是 | verify Q7：两次与拆分 hash 均 `37216e9e`，seed 1/2 不同；单测逐位比较位置；静态测试确认源码无 `Math.random`/`Date.now`（求解器）。 |
| Q8 | C | 是 | verify Q8：mean 0.4108%、peak 8.073%，独立重算一致；单测 841/4758/3/0/0。 |
| Q9 | C | 是 | verify Q9：torn 13、active 56、total 69；单测断言 ≥1 且 active=total−torn。 |
| Q10 | C | 是 | verify Q10：0.48638 vs 0.45447（差 0.03191 > 0.015）；compliance 0.02125/0.34；单测隔离 `shearCompliance=0`。 |
| Q11 | C | 是 | verify Q11（三场景）：最大速度 0.419/1.184/0.035；峰值应变 8.82%/3.93%/17.95%；torn/cut=0；单测 `advance(5)`。 |
| Q12 |  | 是 | verify Q12：grab 22 点移动 0.199 m、剪 26 条、夹持冻结；单测 `applyGrabList` / `cutAt` / `togglePin`；e2e E14–E16 真实指针。 |
| Q13 |  | 是 | verify Q13：mass 1.090561e-3、aero 1.35、breakForce 40、bend alpha 0.012、位置不变；单测含剪切/弯曲 alpha。 |
| Q14 |  | 是 | verify Q14：0.7 s 平均 z −0.23489、timer 0.7→0；单测。 |
| S1 | C | 是 | 目录树四部分齐全（本文件上文与 `README.md`）；静态测试断言 `task/` 文件与 rubric 34 条。 |
| S2 | C | 是 | `SOURCES_AND_LICENSES.md` 逐项表与“条款对应”（MIT 的 use/modify/distribute、CC BY 4.0 Section 2(a)(1) 的复制/分享/改编；原文未逐字命名 AI 训练）、`task/inputs/source-project.md`（PBD 仓库/作者/commit/ClothDemo/MIT 映射）、`LICENSE-PBD.txt`、`LICENSE-CODE.txt`、`LICENSE-CC-BY-4.0.txt`、MIT/CC BY 4.0 声明、AI 改编作者披露；未分发源项目源码/素材，无其他第三方素材；静态测试检查许可文件存在。 |
| S3 | C | 是 | `npm test`/`verify` 可复跑；`reference/evidence/verify-results.json` 与 `e2e-results.json`；`docs/SHA256SUMS.txt` 逐文件哈希。 |
| S4 | C | 是 | Web 改编、三预设、设计、参考实现、测试与文档为本单编写，源项目 PBD（MIT）已署名且未复制源码；本地索引扫描见下；无其他订单的题面/代码/素材。 |
| S5 |  | 是 | `README.md`「范围与修改边界」、`reference/README.md`、`SOURCES_AND_LICENSES.md` 第五节；基础侧缝纳入、服装版型/多片裁片/工业缝制排除；验收窗口 3 轮修订。 |

统计：34/34 自评「是」；19/19 关键项。`npm run verify` 的 17 条检查（Q1–Q14 + EX1，其中 Q11 三场景）与 38 个 Node 测试（config + solver + snapshot + seam + static）及 30 条浏览器 e2e 全部通过。

## 三、本地去重扫描（S4 的证据）

- 输入：团队可检索的 `catalog.txt`（670 行历史题目索引）。
- 关键词：`布料`、`cloth`、`XPBD`、`fabric`、`textile`、`织物`、`服装`。
- 结果：**0 条匹配**（2026-12-25 扫描）。
- 说明：索引完整度以本地文件为准；平台完整 B1 清单未在本地提供。若买家提供全量清单，可在验收前用题面/关键词指纹逐题比对。
- 相似但不同题材：热传导（#13804）、二维流体（#13549）、轨道衰减/再入（#8230）、抛体/浮力等；本题主题为布料 XPBD，三维球体/地面碰撞、剪切/弯曲/撕裂/抓取。
- 来源项目（S2/S4）：真实公开项目 PositionBasedDynamics，作者 Jan Bender，MIT，commit `f8bf0670f95d94cd3231fedc3777c193dc369e02`；`task/inputs/source-project.md` 记录仓库、ClothDemo、改编映射与未复制声明。这是第二条来源路径“基于真实项目制作”的基础，不是虚构客户或虚构项目。

## 四、参考实现与任务 rubric 的关系

- `task/rubric.md/json` 是用于评价**解题者交付**的 34 条标准；本文件的 34 条自评是把同一标准应用到**参考实现**上的结果。
- rubric 的阈值与 `reference/tests`、`verify.mjs` 的断言来自同一组实测值；`task/inputs/acceptance-cases.md` 给出可执行输入与预期。
- visual 项（V1–V7）主要靠截图与浏览器 DOM/布局断言；如评审需要，可在新环境重跑 `npm run e2e` 重拍。
- 明确不声称：第三方认证、人类专家评审、Firefox/Safari/真机验证、长期高负载性能、真实面料参数标定。

## 五、收官综合探索（2026-12-28 追加 D1–D9）

| ID | 验收点 | 证据 / 复跑 |
|---|---|---|
| D1 | 求解退化：零力 hash 不变、夹持位移 0、同 seed 确定 | `npm run degenerate -- --station solver`；`verify` Q1/Q2/Q7 |
| D2 | 碰撞退化：无球体 gap=Infinity、球/地不穿透 | `npm run degenerate -- --station collision`；`verify` Q5 |
| D3 | 撕裂退化：`tear=false` 无 torn；低阈值有 torn | `npm run degenerate -- --station tearing`；`verify` Q9 |
| D4 | 侧缝退化：off 与基础布料一致；on 收紧且基础 constraints 仍 4758 | `npm run degenerate -- --station seam`；`npm test` seam；e2e E29/E30 |
| D5 | 数据联动：fabric/scene/seam JSON 与运行时一致；非法值拒绝 | `npm run degenerate -- --station data`；`npm test` config |
| D6 | 指标统一：`getModuleMetrics` = `getStats` = 直接测量；快照一致 | `npm run degenerate -- --station metrics`；`reference/docs/METRICS.md` |
| D7 | 收官演示脚本：7 站、跳站、`--all` | `npm run demo -- --list`；`npm run demo -- --station seam`；`npm run demo -- --all` |
| D8 | 干净环境：单独复制 `reference/` 可测、可验证、可启动 | `docs/FINAL-ACCEPTANCE.md` §3；standalone 36 pass+2 skip、verify 17/17、degenerate 6/6、HTTP 200 |
| D9 | 验收清单/预览：原 34 + D1–D9 全覆盖，预览与完整提交分离 | `ACCEPTANCE-CHECKLIST.md`、`PREVIEW.md`、`docs/FINAL-ACCEPTANCE.md` |

## 六、复跑命令

```bash
cd reference
npm test          # 38/38
npm run verify    # 17/17 -> evidence/verify-results.json
npm run e2e       # 30/30 -> ../docs/screenshots + evidence/e2e-results.json（需 Node 22+ 与 Chrome/Edge）
npm start         # http://127.0.0.1:4173/
```

哈希清单：`docs/SHA256SUMS.txt`（生成于最终打包前；若评审后修改文件需重算）。
