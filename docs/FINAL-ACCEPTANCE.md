# 收官综合探索：验收映射与证据

**订单**：ClawHunt #13696 — 布料模拟 · 物理与工程仿真 · 专家  
**代码提交**：`45c55e9b288e3fb2adc9a991a5a631089e62e413`（功能/测试/侧缝/演示/验收文档；最终仓库提交以交付说明中的 main 提交为准）  
**验收范围**：原 34 条 rubric（`task/rubric.md/json`）+ 本次追加 D1–D9（`task/inputs/final-acceptance.md`）  
**性质**：交付方自测与独立复跑入口，不是第三方认证；标注 `external` 的条件仍需买方确认。

## 1. 追加 D1–D9

| ID | 要求 | 实现 / 证据 | 当前结果 | 复核入口 |
|---|---|---|---|---|
| D1 | 求解退化 | 零力静止 hash 不变、夹持 2 s 位移 0、同 seed 确定性；`getStats()` 与应变独立重算一致 | PASS（zeroForce `a2b3e66f`，pinShift 0，deterministic `96306f83`；verify Q1/Q2/Q7） | `npm run degenerate -- --station solver`；`npm run verify` |
| D2 | 碰撞退化 | 无球体 `sphereGap=Infinity`，静止布料在地面上方；开启碰撞后 3 s 球/地最小间隙 ≥ 0 | PASS（degenerate `sphereGap 0.08394`、`floorGap 0.29756`；verify Q5 `1e-9`/`0.3807`，无穿透） | `npm run degenerate -- --station collision`；`npm run verify` |
| D3 | 撕裂退化 | `tear=false` + 低阈值无 torn；`tear=true` + 张力 + 0.05 N 阈值撕裂且 active 减少 | PASS（disabledTorn 0；enabledTorn 820、active 4520；verify Q9 13/69） | `npm run degenerate -- --station tearing`；`npm run verify` |
| D4 | 缝合（侧缝）退化 | 关闭时 seamActive 0 且 hash/约束数与基础布料相同；开启时 29 对中 28 对可动边收紧、顶行两端被夹持的一对保持 1.5 m，基础 constraints 保持 4758；默认 Drape 在 compliance 0.8 下 torn=0；可暂停时开关 | PASS（gap mean 1.5→0.3172；pairs/active 29 含 pinned pair；seam 测试 5 项含默认不撕裂；e2e E29/E30） | `npm run degenerate -- --station seam`；`npm test`；`npm run e2e` |
| D5 | 数据联动退化 | fabric/scene/seam JSON 与运行时一致；mass 公式；非法 scene/seam/URL 值拒绝 | PASS（mass 0.0010905612；data station） | `npm run degenerate -- --station data`；`npm test` |
| D6 | 指标口径统一 | `getModuleMetrics()` 五组指标与 `getStats()`、直接测量、`#state` 重载一致；公式见 `reference/docs/METRICS.md` | PASS（metrics station；meanStrain 0.01247、seamGapMean 0.3273、seamActive 29、snapshot restore） | `npm run degenerate -- --station metrics`；`reference/docs/METRICS.md` |
| D7 | 收官演示脚本 | 7 站编号菜单；`--station` 跳站、`--list`、`--all`；站点串联 D1–D6 与浏览器验收链接 | PASS（`npm run demo -- --list` 7 站；`npm run degenerate` 6/6 Node 站） | `npm run demo` / `npm run demo -- --station seam` / `npm run demo -- --all` |
| D8 | 干净环境独立打开 | 仅复制 `reference/` 到空目录（无 `task/`）：测试、verify、degenerate、demo、`npm start` | PASS（36 pass + 2 expected package-tree skips；verify 17/17；degenerate 6/6；`npm start` HTTP 200，标题 `Atelier Cloth Lab · XPBD motion study`） | 见 §3 |
| D9 | 验收清单 / 预览 | 原 34 + D1–D9 全部复选框；预览入口与完整提交分离记录 | PASS（`ACCEPTANCE-CHECKLIST.md`、`PREVIEW.md`、本文件） | 根目录 `ACCEPTANCE-CHECKLIST.md`、`PREVIEW.md` |

## 2. 原 34 条 rubric

- 34 条：V7/F8/Q14/S5，19 条关键项；通过规则为关键项全「是」且 ≥31/34（`task/rubric.md/json`）。
- 参考成品自评：**34/34 是，19/19 关键项是**；逐条证据在 `docs/TRACEABILITY.md`，与最新 `npm test`、`verify`、`e2e`、`degenerate` 对应。
- 当前版本实测：`npm test` 38/38；`npm run verify` 17/17；`npm run e2e` 30/30；`npm run degenerate` 6/6 Node 站。物理内核（`cloth.js`、`config.js`）新增侧缝模块，既有 Q1–Q14 数值仍由 verify 复算。
- S5 范围已更新：基础侧缝属于本单；服装版型/多片裁片/工业缝制仍排除；验收窗口 3 轮修订不变。

## 3. 干净环境记录（D8）

```text
copy reference/ -> empty directory (no task/)
npm test            => 36 pass, 2 skipped (expected package-tree checks)
npm run verify      => 17/17
npm run degenerate  => 6/6 module stations (external JSON checks skipped when task/ is absent)
npm run demo -- --list => 7 stations
PORT=4199 npm start => HTTP 200, title "Atelier Cloth Lab · XPBD motion study"
```

完整包内门禁：`npm test` 38/38、`npm run verify` 17/17、`npm run e2e` 30/30、`npm run degenerate` 6/6（Node）、`npm run demo -- --all` 7 站（含 browser 站）。

## 4. 预览与完整提交

- 预览：https://laisy25.github.io/clawhunt-13696-atelier-cloth-lab/；详见 [`PREVIEW.md`](../PREVIEW.md)。
- 完整提交：本仓库当前 `main` 的最终提交；完整包含 `task/`、`reference/`、`reference/docs/METRICS.md`、`docs/`、许可与证据。
- 预览不替代完整验收；D1–D9 与 34 条均以完整提交和命令结果为准。

## 5. 外部条件（未闭合，非本轮缺陷）

- 全平台/B1 完整去重清单不可得；仅本地 670 条索引的关键词扫描记录可复核（0 匹配）。
- 若买方合同要求一份逐字写明“AI 模型训练”的单独书面授权，仍需验收前确认；MIT/CC BY 4.0 许可原文与范围已披露，未取得/不声称取得单独豁免。
- 浏览器验证为 Chrome headless；Firefox/Safari、真机与跨设备 60 fps 未验证。
- 来源路径与“由设计师、前端工程师等从业者按真实项目制作”的适用性争议由中控承担，交付已如实披露实际 AI 制作方式、原作者未参与/未背书、无来源豁免。

## 6. 预览版本记录

- 预览日期：2026-12-28（Asia/Shanghai）
- 预览构建：`gh-pages` 分支（提交 `208d996` 起），来源于 `reference/`（代码提交 `45c55e9`）。
- 预览地址：https://laisy25.github.io/clawhunt-13696-atelier-cloth-lab/ （已验证 HTTP 200，标题 `Atelier Cloth Lab · XPBD motion study`，页面含 `#seam` 与 `#stat-seam`）。如不可访问，完整包可在任何 Node 20+ 环境 `cd reference && npm start` 打开（零依赖）。
