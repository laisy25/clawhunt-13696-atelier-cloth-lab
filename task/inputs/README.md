# 输入素材说明

本目录是 [`../original-request.md`](../original-request.md) 的配套输入。所有文件为本单编写或引用公开来源，不含真实客户数据、真实面料检测报告、个人隐私或无权第三方图片/字体。许可与来源见包根目录的 `SOURCES_AND_LICENSES.md`（原创文档/数据/设计依 CC BY 4.0 授权使用；许可原文未逐字列明 AI 训练，未单独书面授权/豁免）。

| 文件 | 用途 | 关键内容 |
|---|---|---|
| `source-project.md` | 来源项目核查与改编映射 | 真实公开项目 PositionBasedDynamics（作者 Jan Bender；MIT；commit `f8bf0670…`；`Demos/ClothDemo`、PBD/XPBD 约束）；原项目作者为真实研究者/工程师；本题为其 Web 教学化改编，未复制源码，未声称原作者参与/背书。 |
| `design-mock.svg` | 视觉方向稿（非像素级规格） | 1440×900 版式、深色舞台 + 392 px 右侧面板、标题/说明/HUD/读数/控件分组、主色 `#070a0f` 与强调色 `#e4ba78`、丝绸与丹宁的色块方向。所有图形均为手写 SVG 路径，无外部图片与字体。 |
| `fabric-library.json` | 面料数据表 | Silk / Denim 的 `arealMass`（kg/m²）、`shearCompliance`（m/N）、`bendCompliance`（m/N，Flex 50% 基准）、`aero`（1/s）、`breakForce`（N/结构边）、`color`、`sheen`、`fault`；`flexScale` 给出 0%→×0.25、50%→×1、100%→×4 的指数映射。 |
| `scene-presets.json` | 三个场景预设 | Drape / Banner / Stress 的网格、尺寸、上沿高度、夹持点、材质、风/重力/阻尼、Flex、球体、地面、默认视图与相机。`fixedStep` 为 1/60 s × 6 子步 × 4 迭代。 |
| `acceptance-cases.md` | 可执行验收用例 | 与 rubric 的 Q1–Q14 / F 组对应的输入、操作与期望；供 `reference/` 的测试和人工复核复用。 |
| `seam-params.json` | 侧缝（缝合）参数 | 左右边界逐行配对；静息长度 0.02 m；compliance 0.8 m/N；默认关闭；顶行 pinned 配对无法闭合；与 `src/config.js` 的 `SEAM` 保持同步。 |
| `final-acceptance.md` | 收官补充验收 | 2026-12-28 追加的 D1–D9 退化验证、指标统一、收官演示脚本、干净环境、验收清单与预览要求。 |
| `README.md` | 本文件 | 文件索引、使用方式、来源说明。 |

## 使用约定

- 坐标：`+x` 向右、`+y` 向上、`+z` 朝向相机；布初始位于 `z = 0` 平面，上沿 `y = 0.9`（Banner 为 `0.86`）。风的基础方向是 `(+0.72, 0, -0.69)`，带 seed 相位扰动；风速为 0 时不做气动耦合。
- 网格：`cols × rows` 个单元、`(cols+1)(rows+1)` 个质点；`width/height` 是整块布的尺寸；`pins` 用 `[列, 行]` 网格坐标表示。
- 侧缝：`seam` 参数开启时，将左边界 `(0, r)` 与右边界 `(cols, r)` 逐行配对，目标 rest 0.02 m、compliance 0.8 m/N；它不在基础约束数组内，默认关闭，关闭时基础 hash/约束数不变。顶行两端通常被夹持，因此该对无法闭合；`seamGap` 的 mean/max 仍覆盖全部配对。
- 间距：结构边 rest 为 `dx`/`dy`，剪切边为对角线，弯曲边为 2 格跨度；stretch compliance 为 0（近不可伸长），shear 用面料 `shearCompliance`，bend 用 `bendCompliance × Flex 系数`。
- 质量：每个质点 `arealMass × dx × dy`；球体/地面碰撞为解析投影，带切向摩擦。
- 视觉资产只有 `design-mock.svg` 与运行时的程序化 Canvas 绘制；页面不加载外部字体、图片或脚本。
- `acceptance-cases.md` 中的 `buildConfig('drape', {...})` 与 `ClothSolver` 是参考实现的 API 名称；候选实现可以换成等价接口，但需保持可观察结果一致。

## 来源与许可

- **来源项目**：真实公开项目 PositionBasedDynamics（作者 Jan Bender；MIT；仓库、commit、`Demos/ClothDemo` 与许可见 `source-project.md` 与包根目录 `LICENSE-PBD.txt`）。原项目由真实研究者/工程师制作并长期维护；本题是其 Web 教学化改编，未复制其 C++ 源码、OpenGL/imgui 演示、依赖或素材，也未声称原作者参与本单或为本单背书。
- 本目录的 JSON/SVG/Markdown（包括 `source-project.md` 的核查文字）由本单 AI 编码代理编写；题面背景、品牌、三场景、面料表、设计稿与验收用例为本单原创，未从其他订单或客户材料复制。
- 许可见 `../../SOURCES_AND_LICENSES.md`：参考代码 MIT；文档、数据表与设计稿 CC BY 4.0；来源项目 MIT（署名与许可文本随包）。原创部分依许可条款可用于复制、修改、再分发与衍生使用（含训练/评测/改写用途）；许可原文未逐字列明“AI 训练”，本单未取得单独的 AI 训练书面授权或豁免；CC BY 4.0 需保留署名并标明改动。
