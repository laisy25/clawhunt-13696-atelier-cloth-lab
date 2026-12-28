# 来源、权利与许可说明

**项目**：Atelier Cloth Lab（B1 Visual Coding · 物理与工程仿真 · 布料模拟 · 专家）  
**订单**：ClawHunt #13696  
**整理日期**：2026-12-25

## 一、来源路径与作者披露

本单采用客户【来源】的**第二条路径：按真实项目制作（Web 教学化改编）**。

- **来源项目（真实、公开、可核查）**：PositionBasedDynamics，作者 **Jan Bender**（公开的计算机图形学研究者/工程师；Interactive Computer Graphics 组织维护），MIT License，仓库 `https://github.com/InteractiveComputerGraphics/PositionBasedDynamics`；核查 commit `f8bf0670f95d94cd3231fedc3777c193dc369e02`（master，2026-12-22）；含 `Demos/ClothDemo` 与 PBD/XPBD 距离、弯曲等约束。项目自 2015 年持续维护，用于真实的研究/工程与教学场景，不是为本题虚构的项目。
- **本题的改编与制作**：本题是上述真实项目的 **Web 教学化改编**；Web 参考实现、场景与面料数据、测试、视觉设计、需求整理、验收 rubric 与文档由本单 **AI 编码代理**（DeepSeek Harness / lead agent）完成（已披露）。题面背景为合成展示语境；原项目作者/机构未参与本单的改编、署名、验收或背书，本单也未把他们列为本单作者。
- **来源披露**：`task/inputs/source-project.md` 记录了源项目的仓库、作者、许可、commit、ClothDemo 路径与改编映射；`LICENSE-PBD.txt` 是源项目的 MIT 许可原文。评审可据此独立核查来源真实性。
- **未复制**：本包没有复制 PositionBasedDynamics 的 C++ 源码、OpenGL/imgui 演示、Eigen/json 等依赖、图片、README 正文或论文图表；参考实现是独立编写的 JavaScript/Canvas 代码，仅参考公开的 PBD/XPBD 方法与 ClothDemo 的场景语义。原项目代码不随包分发。
- **许可范围与条件**：本单原创代码 MIT；原创文档/数据/设计 CC BY 4.0；来源项目 MIT（署名与许可文本随包）。三个许可均不按用途限制，允许使用、复制、修改、再分发与衍生作品；**许可原文并未逐字列出“AI 训练”**，本单也没有取得单独的 AI 训练书面授权或豁免。用于训练/评测/改写时，应保留 MIT 版权与许可声明，CC BY 4.0 需署名、标明改动并附许可；是否满足买方对“AI 训练”的明示要求，由买方按许可原文与用途自行确认。

## 二、授权范围（是否可用于训练/评测/改写）

| 资产类别 | 范围 | 许可 | 许可范围与条件 |
|---|---|---|---|
| 可运行代码（`reference/index.html`、`styles.css`、`src/**`、`scripts/**`、`tests/**`） | Web 改编参考实现、测试、构建/验证脚本 | **MIT**（`LICENSE-CODE.txt`） | MIT 不限制用途：可复制、修改、再分发、商用与衍生；可用于训练/评测/改写，但原文未逐字命名“AI 训练”，本单未取得单独书面授权/豁免；需保留版权与许可声明 |
| 文档、题面、rubric、设计稿、数据表、截图、报告 | `task/**`、`docs/**`、`README.md`、`SOURCES_AND_LICENSES.md`、说明性 Markdown | **CC BY 4.0**（`LICENSE-DOCS.md`） | CC BY 4.0 不限制用途：可复制、改编、再分发、商用与衍生；可用于训练/评测/改写，但原文未逐字命名“AI 训练”，本单未取得单独书面授权/豁免；需保留署名、标明改动并附许可 |
| 面料/场景参数（`fabric-library.json`、`scene-presets.json` 与 `src/config.js` 中的同源值） | 合成演示数据（本单编写） | **CC BY 4.0** | 同上 |
| 来源项目 PositionBasedDynamics | 仅来源/方法/场景语义参考；**不随包分发其代码或素材** | **MIT**（`LICENSE-PBD.txt`） | MIT 允许使用、修改、再分发；本包仅附许可与署名、未分发其代码；未单独取得 AI 训练书面授权/豁免 |

### 条款对应：这些许可如何覆盖训练、评测、改写与再分发

- **MIT（本单代码、源项目）**：授权文本列举的权利是 “use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies” 以及 “permit persons to whom the Software is furnished to do so”，条件仅为保留版权与许可声明。用软件/数据做模型训练、评测、改写、再分发，均属于 use / modify / copy / distribute 的范围；不需要另行取得许可。MIT 原文没有出现“AI training”，因此这是对授权范围的直接适用，而不是一条单独命名的 AI 训练条款。
- **CC BY 4.0（本单文档、数据、设计）**：Section 2(a)(1) 授予 “worldwide, royalty-free, non-sublicensable, non-exclusive, irrevocable license” 以 “reproduce and Share the Licensed Material, in whole or in part” 以及 “produce, reproduce, and Share Adapted Material”，不按用途设限；Section 3 的条件是署名、标明改动并保留许可声明。训练/评测/改写/再分发分别落在复制、改编与分享（再分发）的权利范围内；许可文本没有出现“AI training”。
- **结论**：凭 MIT 与 CC BY 4.0 的现有条款，本包可用于训练、评测、改写与再分发，不需要另购许可；但本包**没有**一份单独命名“AI 训练”的授权书或豁免。若买方合同/验收要求独立的、逐字写明 AI 训练的书面授权，需在验收前确认该额外要求，本单不声称已取得。许可原文随包：`LICENSE-CODE.txt`、`LICENSE-CC-BY-4.0.txt`、`LICENSE-PBD.txt`。
- 交付方有权给出本单原创部分的上述许可：原创内容为本次编写，未使用无权对外许可的第三方素材。
- 来源项目 PBD 的 MIT 许可允许我们参考与改编；本包未分发其代码，但仍随包附其版权/许可与署名，便于合规与追溯。
- 若将本包用于模型训练，建议在数据卡/来源记录中保留：`Atelier Cloth Lab — ClawHunt #13696 (AI Web adaptation), MIT (code) / CC BY 4.0 (docs, data, design); source project: PositionBasedDynamics, Jan Bender and contributors, MIT`。
- 上述许可不包含对“ClawHunt”、PositionBasedDynamics 或任何第三方名称/标识的权利；本项目没有使用第三方商标、LOGO、字体文件或图片。

## 三、逐项来源

| 资产 | 位置 | 来源 / 生成方式 | 许可 |
|---|---|---|---|
| 来源项目核查与映射 | `task/inputs/source-project.md` | 本单 AI 编码代理编写；事实来自 PBD 公开仓库、README、LICENSE、commit 与 ClothDemo 文件（2026-12-25 核查） | CC BY 4.0（本单文字）；PBD 事实/许可属其 MIT |
| 来源项目许可原文 | `LICENSE-PBD.txt` | 取自 PBD 仓库 LICENSE（MIT，Copyright 2015-present PositionBasedDynamics contributors）；附核查 commit | MIT（第三方，随包署名） |
| CC BY 4.0 许可原文 | `LICENSE-CC-BY-4.0.txt` | 取自 Creative Commons `https://creativecommons.org/licenses/by/4.0/legalcode.txt`（2026-12-25）；完整法律文本 | CC BY 4.0（许可文本） |
| 原始需求（四轮演进） | `task/original-request.md` | 本单原创编写；场景/品牌/面料为合成展示语境；来源性质已标注为 PBD 的 Web 教学化改编 | CC BY 4.0 |
| 视觉方向稿 | `task/inputs/design-mock.svg` | 本单原创手写 SVG；仅使用系统字体族名，不含嵌入字体、位图或外链 | CC BY 4.0 |
| 面料表 | `task/inputs/fabric-library.json` | 本单原创的合成参数（silk/denim 的 areal mass、shear/bend compliance、aero、breakForce、颜色、sheen）；**不是**真实面料检测或厂商数据 | CC BY 4.0 |
| 场景预设 | `task/inputs/scene-presets.json` | 本单原创；网格、夹持、风/重力/阻尼、球体、地面、相机 | CC BY 4.0 |
| 验收用例 | `task/inputs/acceptance-cases.md` | 本单原创；与 rubric 的 Q/F 项一一对应 | CC BY 4.0 |
| Rubric | `task/rubric.md`、`task/rubric.json` | 本单原创；34 条（19 关键项） | CC BY 4.0 |
| 参考实现 | `reference/index.html`、`styles.css`、`src/**` | 本单独立编写的 JS/CSS；未复制 PBD 代码；XPBD/PBD 方法参考公开论文与 PBD 项目；不包含第三方库 | MIT |
| 渲染与设计 | Canvas 2D 程序化绘制；系统字体栈（Avenir Next/Segoe UI/system-ui、Iowan Old Style/Palatino/Georgia、ui-monospace/Consolas） | 系统字体不随包分发；仅使用浏览器自带字体 | 代码 MIT / 文档 CC BY 4.0 |
| 测试与验证脚本 | `reference/tests/**`、`scripts/verify.mjs`、`scripts/e2e.mjs`、`scripts/serve.mjs` | 本单原创；只使用 Node 标准库与 Chrome DevTools Protocol | MIT |
| 证据与截图 | `reference/evidence/**`、`docs/screenshots/**`、`docs/e2e-results.json` | 由本单代码与测试运行产生；截图为 1440×900/390×844 固定视口渲染 | CC BY 4.0 |
| 报告 | `docs/verification-report.md`、`docs/TRACEABILITY.md`、`docs/SHA256SUMS.txt` | 本单原创 | CC BY 4.0 |

## 四、方法引用

- PBD/XPBD 方法与 PBD 项目的 ClothDemo 是本题的**来源项目/方法基础**：
  - J. Bender, M. Müller, M. Macklin, *Position-Based Simulation Methods in Computer Graphics* (Eurographics Tutorial, 2015) 及 PBD 项目 README 的参考文献。
  - M. Macklin, M. Müller, N. Chentanez, *XPBD: Position-Based Simulation of Compliant Constrained Dynamics*, MIG 2016。
  - PositionBasedDynamics 仓库（`Demos/ClothDemo`、PBD/XPBD 约束与子步进）；MIT；见 `LICENSE-PBD.txt` 与 `task/inputs/source-project.md`。
- **未复制**论文作者、PBD 项目或其他项目的代码、图表或数据集；球体/地面碰撞、种子化风场、Gust、张力撕裂、剪断、抓取弹簧、固定步进、Canvas 渲染、UI、测试与文档均为本单独立实现。
- 设计稿中的版式、配色与文案为本单原创，未参考或复用任何客户品牌资料或 PBD 的界面素材。

## 五、合规检查

- **无真实生产数据**：没有客户生产数据、订单数据、面料检测报告、价格表或 CRM 记录。面料与场景参数是演示用合成值。
- **无凭证/密钥**：包内不含 API key、token、密码、cookie、连接串或环境变量导出。
- **无个人隐私**：没有姓名、邮箱、电话、头像、IP、地址或可识别个人的信息（来源项目作者 Jan Bender 的公开署名属于公开许可/归属信息，不是本单收集的隐私数据）。
- **第三方内容**：仅来源项目 PositionBasedDynamics（MIT，公开代码项目）作为来源/方法参考；未分发其源码、图片或依赖；许可文本与署名随包。无其他第三方图片、字体文件、音频、数据库或受版权保护素材。
- **公开范围**：`task/inputs/design-mock.svg` 与全部源文件可随项目公开；没有需要移除的内部材料。本包不包含内部定价、订单簿、平台控制信息或其他订单资料。
- **重复性**：本地可检索的 670 条历史题目索引中，按 `布料 / cloth / XPBD / fabric / textile / 织物 / 服装` 检索均无匹配；没有发现与“布料模拟”同题材的现有题目。索引中的热传导、流体、轨道衰减、抛体等题目与本题主题不同。完整平台清单未在本地提供；若买家提供完整 B1 清单，可在验收前用题面/关键词指纹再做逐题比对（已列入 S4）。

## 六、限制与免责

- 这是用于视觉编程评测的**参考实现与合成数据集**，不是生产级布料 CAD、服装打版工具或材料科学软件；`task/inputs/source-project.md` 说明了与真实 PBD 项目的关系与差异。
- 面料参数未经真实实验标定；数值用于演示可复现的交互与物理行为。
- 未做自碰撞、布-布碰撞、服装版型/多片裁片及工业缝制、离线烘焙、真实布料测量参数辨识、后端/账号或原生端。基础侧缝（side seam）已纳入本单，参数见 `task/inputs/seam-params.json`。
- 视觉验收为交付方按设计稿与固定视口截图自评；未声称人类设计专家评审、原项目作者评审或第三方认证。
- 修改边界：验收窗口内至多 3 轮修订；新增物理/场景/平台/后端需求另行评估。
