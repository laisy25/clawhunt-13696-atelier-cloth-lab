# 来源项目：PositionBasedDynamics（真实公开项目，MIT）

本题采用客户【来源】的第二条路径：**基于真实项目制作（Web 教学化改编）**。来源项目是真实公开、由真实研究者/工程师制作并长期维护的开源项目；本单的 Web 改编、场景与素材、参考实现、测试与文档由本单 AI 编码代理完成；原项目作者与机构未参与本单，未为本单验收或背书。

## 项目事实（2026-12-25 核查）

| 项目 | 内容 |
|---|---|
| 仓库 | https://github.com/InteractiveComputerGraphics/PositionBasedDynamics |
| 作者 | Jan Bender（README 明确标注 “Author: Jan Bender”；Interactive Computer Graphics 组织维护；公开的计算机图形学研究者/工程师） |
| 许可 | **MIT**；LICENSE 原文 “Copyright (c) 2015-present, PositionBasedDynamics contributors”；全文见包根目录 `LICENSE-PBD.txt` |
| 核查 commit | `f8bf0670f95d94cd3231fedc3777c193dc369e02`（master，2026-12-22；仓库自 2015 年持续维护） |
| 布料相关代码 | `Demos/ClothDemo/main.cpp`（50×50 规则网格 / 10×10 m / 上下沿固定质点 / stretch、shear、bending 刚度选择 / 子步进）；README 的 Features 列有 PBD 与 XPBD 点-点、点-边、点-面、二面角弯曲等约束，并引用 XPBD（Macklin, Müller, Chentanez, MIG 2016） |
| 原项目定位 | 面向真实应用的 C++ 位置动力学库，含 OpenGL/imgui 演示；用于刚体、可变形体、流体与布料模拟；非为本单而作 |

## 改编映射（真实项目 → 本题）

| 真实项目中的东西 | 本题的 Web 教学化改编 |
|---|---|
| `Demos/ClothDemo` 的规则布料网格、固定质点、刚度/弯曲方法选择 | 28×28（Drape、Corner Stress）与 40×22（Wind Banner）网格；3/11/4 个夹持点；Silk/Denim 面料表；Flex 弯曲调节 |
| PBD/XPBD 点-点距离约束、弯曲约束、子步进 | 结构边/双对角剪切边/两格弯曲边的 XPBD 距离约束；固定 1/60 s、6 子步 × 4 次迭代；剪切/弯曲顺应性来自面料表，结构边不可伸长 |
| 原项目 OpenGL/imgui 实时演示与参数面板 | 纯 Canvas 2D 网页舞台 + 392 px 控制面板（移动端堆叠）；Shaded/Strain/Wire；Pause/Gust/Reset；Grab/Cut/Pin |
| 原项目的物理稳定性/交互性目标 | 种子化风场与 Gust、球体/地面解析碰撞、张力撕裂、局部剪断、固定质点集弹簧抓取、应变读数、URL 定格与状态 hash |
| 原项目的工程/验证习惯 | Node 20+ 零依赖参考实现（纯 ES 模块，Node/浏览器共用）；38 个 Node 测试、17 条 verify、30 条 Chrome e2e；34 条 rubric 与证据链 |
| MIT 许可与署名 | 包内附 `LICENSE-PBD.txt` 与来源 URL/commit；本单原创的代码/文档/视觉/数据按 MIT（代码）与 CC BY 4.0（文档/数据/设计）提供 |

## 未复制、未声称

- **没有复制** PositionBasedDynamics 的 C++ 源码、OpenGL/imgui 演示、Eigen/json 等依赖、仓库图片、README 文本或论文图表；参考实现是独立编写的 JavaScript/Canvas 代码，仅参考公开的 PBD/XPBD 方法与 ClothDemo 的场景语义。
- **没有**原项目作者、机构、审稿人或任何真实客户参与本单的制作、署名、验收或背书；没有把源项目作者列为本单作者。
- 面料参数、三场景、设计稿、需求文本、验收 rubric 与测试均为本单原创；不是真实面料测试报告，也不是真实客户委托。
- 源项目本身不随包分发；MIT 许可文本随包用于署名与合规。若后续要分发源项目代码/衍生代码，需再核对 MIT 条款并保留其版权与许可声明。

## 参考链接（公开、可核查）

- 仓库主页：https://github.com/InteractiveComputerGraphics/PositionBasedDynamics
- 许可：https://github.com/InteractiveComputerGraphics/PositionBasedDynamics/blob/master/LICENSE
- ClothDemo：https://github.com/InteractiveComputerGraphics/PositionBasedDynamics/blob/master/Demos/ClothDemo/main.cpp
- 本单核查的 commit：https://github.com/InteractiveComputerGraphics/PositionBasedDynamics/commit/f8bf0670f95d94cd3231fedc3777c193dc369e02
