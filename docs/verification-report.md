# 验证报告（Verification Report）

**项目**：Atelier Cloth Lab（B1 Visual Coding · 物理与工程仿真 · 布料模拟 · 专家）  
**版本**：2026-12-28 最终交付候选  
**环境**：Windows；Node v24.14.0；Chrome（本机稳定版，headless/CDP）；无网络访问需求。  
**性质**：交付方自测。不是第三方认证；视觉项是自评。

## 1. 命令与总览

```bash
cd reference
npm test          # Node test runner, 38 tests
npm run verify    # 17 checks -> evidence/verify-results.json
npm run e2e       # 30 checks -> evidence/e2e-results.json + ../docs/screenshots
npm run degenerate  # 6 node stations (D1–D6)
npm run demo      # finale station menu
npm start         # http://127.0.0.1:4173/
```

| 套件 | 结果 | 覆盖 |
|---|---|---|
| `npm test` | **38 / 38 pass**（约 20 s） | 5 个 config/输入同步；17 个 solver；3 个 snapshot 编解码；5 个 seam 模块；8 个静态/可访问性/题包树 |
| `npm run verify` | **17 / 17 pass** | Q1–Q14 + EX1（Q11 三场景各一条） |
| `npm run e2e` | **30 / 30 pass** | 布局、URL、视图、场景、移动端、控件、Grab/Cut/Pin、键盘按钮/画布、精确状态快照（含 t=0/t=12）、seam 按钮/状态、无错误/无远程请求 |
| `npm run degenerate` | **6 / 6 node stations** | D1–D6：solver / collision / tearing / seam / data / metrics |
| `npm run demo` | **7 stations** | 6 个 node 站 + browser 站（跳站菜单） |
| `npm start` | HTTP 200，`index.html` | 零依赖静态服务，仅监听 127.0.0.1 |

`npm run verify` 的完整 JSON 在 `reference/evidence/verify-results.json`；e2e 在 `reference/evidence/e2e-results.json`（另见 `docs/e2e-results.json`）。任何 verify 失败会使进程以非 0 退出。

## 2. 定量结果（当前代码）

| ID | 输入 / 步骤 | 实测 | 阈值 | 结果 |
|---|---|---|---|---|
| Q1 | Drape，wind 0、g 9.81、damping 0、substeps 1、pins []、sphere null、floor −1000、tear false，`advance(1)` | 位移 −4.98675 m；vy −9.81 m/s | ±1e-6 | 通过 |
| Q2 | Drape，`advance(3)` | 三个夹点位移 0 m；pins 3 | ≤1e-12 | 通过 |
| Q3 | 8×1 条带、pins 左端 2 点、x 拉伸 30%、wind/gravity 0、damping 1、0.25 s | 峰值结构应变 0.000298 | ≤0.0005 | 通过 |
| Q4 | 无重力/风、damping 0.4、初速 1.5 m/s、2 s | KE 比 0.201896518 | exp(−1.6) ±1e-6 | 通过 |
| Q5 | Drape，`advance(3)` | 球面最小间隙 1e-9 m；地面 0.38067 m；球面 2 cm 内 144 点 | 不穿透；≥50 点 | 通过 |
| Q6 | Drape，wind 0 vs 8，2 s | mean x：0.000221 → 0.207394（Δ +0.20717）；mean z：0 → −0.295133 | Δx>0.04、Δz<−0.25、风 0 ≤1e-3 | 通过 |
| Q7 | Drape wind 8，同配置两次；1+1 s；seed 1/2 1.5 s | hash `37216e9e` / `37216e9e` / `37216e9e`；seed 1 `4a86e9dd`、seed 2 `b5ad7f64` | 相同 vs 不同 | 通过 |
| Q8 | Drape 2 s；独立重算结构边 | mean 0.4108%、peak 8.073%；841 顶点；4758 约束；3 pins | 差 ≤1e-9 | 通过 |
| Q9 | 1×10 条带 0.2×1.0 m，breakForce 0.05 N，1 s | torn 13；active 56 / 69 | ≥1；active=total−torn | 通过 |
| Q10 | 8×1 悬臂，剪切隔离，Flex 0/100，4 s | 端部 y 0.48638 vs 0.45447；差 0.03191 m；compliance 0.02125 vs 0.34 | 差 >0.015；值匹配 | 通过 |
| Q11 | Drape 5 s | max speed 0.419；mean 0.43%；peak 8.82%；torn/cut 0 | <45；mean<3%；peak<35% | 通过 |
| Q11 | Banner 5 s | max speed 1.184；mean 0.27%；peak 3.93%；torn/cut 0 | 同上 | 通过 |
| Q11 | Stress 5 s | max speed 0.035；mean 0.82%；peak 17.95%；torn/cut 0 | 同上 | 通过 |
| Q12 | Drape 0.5 s；collect + applyGrabList ×6；cutAt；togglePin | grab 22 点、位移 0.199 m；剪 26 条；pins 冻结；invMass 恢复 | 见 rubric | 通过 |
| Q13 | Drape 0.5 s → Denim | mass 1.090561e-3 kg；aero 1.35；breakForce 40；bend alpha 0.012；切换瞬间位置不变 | 数值匹配 | 通过 |
| Q14 | Drape wind 0，triggerGust，0.7 s + 1 s | 0.7 s mean z −0.23489；timer 0.7 → 0 | <−0.05；timer=0 | 通过 |
| EX1 | 三个预设 | 841/4758、943/5340、841/4758 | 匹配 | 通过 |

## 3. 浏览器检查（e2e，Chrome headless）

| ID | 检查 | 结果 / 观察 |
|---|---|---|
| E1 | 1440×900：舞台 1048 px、面板 392 px、控件/读数都在视口内、无横向溢出、无错误 | 通过 |
| E2 | `?t=2.5&paused=1`：time 2.5、Drape/Silk、841/4758/3 pins、hash 与 HUD 一致 | 通过 |
| E3 | `view=strain`：图例可见、峰值应变 >5% | 通过 |
| E4 | `view=wire`：wire 视图、图例隐藏 | 通过 |
| E5 | `?scene=banner`：Denim、943/5340/11 pins | 通过 |
| E6 | 390×844@2x：`innerWidth=390`、`scrollWidth≤390`、舞台高 ≥330、面板/控件不横向越界 | 通过 |
| E7 | Pause/Play：继续后时间前进；再次暂停后 300 ms 时间不变 | 通过 |
| E8 | 滑块：wind 10、gravity 5、damping 0.5、bend 80 生效，输出 “10.0 m/s” | 通过 |
| E9 | View/Material radio：strain + denim 即时生效 | 通过 |
| E10 | 场景选择 Banner 后 Reset：回到 t≈0、banner/denim/943 顶点 | 通过 |
| E11 | 暂停时 Gust：恢复播放，timer 1.4→0 | 通过 |
| E12 | 同一 URL 两次加载：hash 相同 | 通过 |
| E13 | `prefers-reduced-motion: reduce`：`?t=1` 无 paused 参数时仍暂停 | 通过 |
| E14 | 真实鼠标从布料中部拖动 60 px：Grab 固定集合生效、质点位移 >1 cm、夹点 y 保持 0.9 | 通过 |
| E15 | 真实鼠标在 Cut 模式横划：cut 0→42，继续运行有限 | 通过 |
| E16 | Pin 模式点击自由质点：夹点 3→4 | 通过 |
| E17 | 整个运行过程：无运行时错误、无远程请求 | 通过 |
| E18 | 聚焦 Reset 按 Space：时间归零、保持暂停；全局 Space 未抢占按钮 | 通过 |
| E19 | 聚焦 Gust 按 Space：触发 Gust、恢复播放、timer > 0 | 通过 |
| E20 | 焦点在 canvas：Enter 执行 Pin 与 Cut（夹点/剪切计数增加） | 通过 |
| E21 | 焦点在 canvas：Enter 进入键盘 Grab，方向键移动，Enter 释放 | 通过 |
| E22 | 暂停时切 Denim，捕获 `#state=` URL 并重载：hash/time/active/pins/应变/KE 逐项一致 | 通过 |
| E23 | 风调到 12，捕获并重载 URL：同样逐项一致 | 通过 |
| E24 | 暂停时键盘 Pin+Cut 后捕获并重载 URL：pins/cut/active/hash 一致 | 通过 |
| E25 | t=0、`?paused=1&mode=pin`：键盘 Enter 加夹点，URL 含 `#state=`，重载 pins/hash/time 保持 | 通过 |
| E26 | t=0、`?paused=1&mode=pin`：真实鼠标点自由质点，URL 含 `#state=`，重载 pins/hash/time 保持 | 通过 |
| E27 | t=0、`?paused=1&mode=cut`：键盘 Enter 剪断，URL 含 `#state=`，重载 cut/active/hash/time 保持 | 通过 |
| E28 | t=12 边界（720 tick 累计 12.000000000000176）：Pin+Cut 后 URL 含 `#state=`，重载 pins/cut/active/hash/time 保持 | 通过 |
| E29 | Seam 按钮：关闭→开启、29 对（顶行两端 pinned 的一对保持 1.5 m）、间隙收紧、按钮 aria-pressed、URL 含 `seam=1`/`#state=` | 通过 |
| E30 | seam 状态快照重载：seamActive/seamGapMean/seamGapMax/hash/time 一致 | 通过 |

## 4. 截图与 DOM 证据

- `docs/screenshots/desktop.png` — 1440×900，Drape，`t=2.5&paused=1`，Shaded。
- `docs/screenshots/strain.png` — 1440×900，Strain + 图例。
- `docs/screenshots/wire.png` — 1440×900，Wire。
- `docs/screenshots/banner.png` — 1440×900，Banner/Denim（wind 9、damping 0.46、flex 62、pins 11）。
- `docs/screenshots/mobile.png` — 390×844 CSS px @ DPR 2（780×1688 px）。
- e2e 还通过 CDP 读取了每个控件的 bounding box、`scrollWidth`、HUD 与状态字段；详细值在 `reference/evidence/e2e-results.json`。

截图由 `npm run e2e` 用真实页面渲染生成；不是合成图。

## 5. 验证过程中发现并修复的问题（供评审参考）

这些是交付方自测中发现并已修复的实际缺陷，说明数值/浏览器检查并非只走形式：

1. **应变着色把两条对角边误当地边**：Strain 视图一度整片偏红；修正为 a–b、b–e、e–d、d–a 四条边界后，色带恢复正常（`strain.png`）。
2. **quad 法线读取顶点数组时索引少乘 3**：导致上下半片明暗断裂；修正后 Shaded 平滑。
3. **剪切顺应性为 0 使布面内过刚**：Grab 拖动几乎无响应；将 `shearCompliance`（丝 0.8、丹宁 0.30 m/N）纳入面料表后，抓取位移可达 ~0.1–0.2 m，且默认褶皱更自然。
4. **URL 校验把缺省数值填成全局默认**：Banner/Stress 曾错误显示 Drape 的 wind/damping/flex；改为缺省不填、由场景预设决定，并加 config 单测。
5. **Grab 每帧按指针半径重选会滑脱**：改为按下时固定质点集 + 阻尼弹簧（`setGrab`），e2e 用真实鼠标验证。
6. **修改控件后 URL 只保留参数与 `t`，不能还原当前状态**：新增 `src/snapshot.js`，把完整状态（Float64 位置/速度、active、pins、time、gust timer、torn/cut）编码为 `#state=<base64url>` 并写入 fragment（不发送给服务器）；reload 时优先还原，`?t=` 仍保留从零重放语义。Node snapshot 测试与 e2e E22–E24 覆盖材质/风/pin/cut 后 reload 的 hash 与读数逐项一致。**t=0 边界**：原写入条件要求 `time > 0.005`，导致 `?paused=1` 或 reduced-motion 自动暂停在 t=0 的 pin/cut 不写 `#state`；现改为 `time <= 12 + 1e-9` 即写快照（`t` 仍只在 >0.005 时写 query）。E25–E27 分别覆盖 t=0 键盘 Pin、鼠标 Pin、键盘 Cut 后捕获/重载。**t=12 边界**：720 个 1/60 s tick 累加得到 12.000000000000176，严格 `<=12` 会漏写；1e-9 容差覆盖文档端点，E28 覆盖 t=12 Pin+Cut 重载。
7. **键盘 Space 被全局快捷键抢占，canvas 无法用键盘操作 Pointer 模式**：全局 keydown 跳过按钮/链接/可编辑元素；canvas 增加 `tabindex="0"`、键盘指针与帮助，方向键移动、Enter 执行 Grab/Cut/Pin、Esc 释放，聚焦按钮的 Space/Enter 走原生激活。e2e E18–E21 与静态测试覆盖。

修复后再次全量跑 `npm test`、`verify`、`e2e`，均为 38/38、17/17、30/30；`npm run degenerate` 6/6（D1–D6）；`npm run demo` 7 站。

## 6. 未验证 / 限制

- 没有人类设计专家或第三方验收签署；V 组为自评。
- 仅 Chrome（headless, Windows）+ Node 24 实测；Node 20 可运行 app/test/verify，但 `npm run e2e` 需要 Node 22+ 的全局 WebSocket，缺少时写 `skipped=true` 的未执行报告并退出码 2（不会被当作通过）。Firefox/Safari、真机移动端未测。
- 性能：Node 侧求解器约 6–8 ms/帧（28×28，按本机计）；未做跨设备 60 fps 保证；每帧最多补 4 个固定步。
- 长时稳定性只验证到 5 s；默认场景 5 s 内无撕裂；极端操作（长时间 Cut + 强风 + 高重力）未做参数化压力测试。
- 面料参数为合成演示值，不是实测数据；不适用于服装生产或材料工程。
- 无自碰撞/布-布碰撞/服装版型/多片裁片及工业缝制/离线烘焙/后端/账号/原生端；基础侧缝已纳入本单，这些排除在 README 与 SOURCES 中明确。

## 7. 合规复核

- 来源路径：真实公开项目 PositionBasedDynamics（Jan Bender，MIT，commit `f8bf0670f95d94cd3231fedc3777c193dc369e02`，`Demos/ClothDemo`）的 Web 教学化改编；源项目由真实研究者/工程师制作并持续维护；Web 改编、参考实现、测试与文档由本单 AI 编码代理完成并披露，未复制源项目源码/素材，未声称原作者参与或背书。证据：`task/inputs/source-project.md`、`LICENSE-PBD.txt`。
- 无真实客户数据、生产数据、凭证、密钥、个人隐私；除来源项目 PositionBasedDynamics（MIT，公开项目；未分发其源码/素材，仅附许可/署名/来源映射）外，无第三方字体/图片/代码/数据集随包；页面无远程请求（e2e E17 验证）。
- 代码 MIT，文档/数据/设计 CC BY 4.0（全文 `LICENSE-CC-BY-4.0.txt`），来源项目 MIT（`LICENSE-PBD.txt`）；MIT 授权 use/modify/distribute、CC BY 4.0 Section 2(a)(1) 为任何目的授权复制/分享/改编，可覆盖训练、评测、改写与再分发；许可原文未逐字命名“AI 训练”，本单未另取单独书面授权或豁免（若买方要求单独授权需验收前确认）；AI 改编作者与来源项目作者（未参与本单）在 `SOURCES_AND_LICENSES.md` 中披露。
- 本地 670 条历史题目索引关键词扫描 0 匹配；完整平台清单未提供，若需要可按 S4 再做逐题比对。

## 8. 收官综合探索（2026-12-28 追加）

- **五模块退化验证**：`npm run degenerate` 6/6 Node 站（D1 solver、D2 collision、D3 tearing、D4 seam、D5 data、D6 metrics）。D4 侧缝关闭时与基础布料 hash 一致、开启时 gap mean 1.5→0.3172 m、29 对（顶行两端 pinned 的一对保持 1.5 m，计入 mean/max）、基础 constraints 仍 4758；compliance 0.8 下默认 Drape torn=0；D3 关闭撕裂 torn=0、低阈值开启 torn=820。完整命令见 `task/inputs/final-acceptance.md`。
- **统一指标**：`ClothSolver.getModuleMetrics()` 的 solver/collision/tearing/seam/data 五组与 `getStats()`、直接测量及状态快照恢复一致；公式与单位见 `reference/docs/METRICS.md`，D6 站验证。
- **收官演示脚本**：`npm run demo` 7 站（solver/collision/tearing/seam/data/metrics/browser）；`--list`、`--station`、`--all` 均可用，站点含 D1–D6 与浏览器验收链接。
- **干净环境**：仅复制 `reference/` 空目录：`npm test` 36 pass + 2 个预期题包树 skip、`npm run verify` 17/17、`npm run degenerate` 6/6、`npm run demo -- --list` 7 站、`npm start` HTTP 200；完整包 `npm test` 38/38、`npm run verify` 17/17、`npm run e2e` 30/30。
- **验收映射**：`task/inputs/final-acceptance.md`（要求）、`docs/FINAL-ACCEPTANCE.md`（证据）、`ACCEPTANCE-CHECKLIST.md`（逐项复选框）、`PREVIEW.md`（公开预览）。原 34 条与 D1–D9 均覆盖；外部去重/单独 AI 训练授权仍未闭合（如实披露）。
