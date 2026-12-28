# Acceptance checklist — order #13696 final exploration

状态：生成于 2026-12-28；最终代码提交见仓库 `main` 当前提交（本清单随最终提交打包）。  
逐项证据见 [`docs/FINAL-ACCEPTANCE.md`](docs/FINAL-ACCEPTANCE.md)、[`docs/TRACEABILITY.md`](docs/TRACEABILITY.md) 与 `reference/evidence/`。  
所有勾选为交付方自测/自评，不是第三方认证；来源与 AI 训练单项见外部条件。

## A. 原 34 条 rubric（逐项）

- [x] V1 桌面布局：1440×900，stage/392px 面板、控件与读数在视口内 — `docs/screenshots/desktop.png`，e2e E1。
- [x] V2 视觉方向：深色舞台、暖金强调、球/地面/夹点与材质色 — `desktop.png`/`banner.png`，e2e E9。
- [x] V3 应变视图：0–20% 色带与图例 — `strain.png`，e2e E3。
- [x] V4 Wire 视图：只画生效结构边，剪切/撕裂处不画 — `wire.png`，e2e E4/E15。
- [x] V5 移动布局：390×844@2x 无横向溢出、控件可达 — `mobile.png`，e2e E6。
- [x] V6 键盘/无障碍：label、radiogroup、焦点环、canvas 键盘路径、按钮 Space/Enter — e2e E13/E18–E21，静态测试。
- [x] V7 无运行时错误/远程请求：e2e 错误/网络监听 0 — e2e E1/E17，所有场景。
- [x] F1 干净环境启动：零依赖、HTTP 200、无 `npm install` — `npm test` 38/38、`verify` 17/17、`docs/FINAL-ACCEPTANCE.md` §3。
- [x] F2 暂停/继续：固定步进冻结/恢复 — e2e E7，Q7 确定性。
- [x] F3 场景预设：Drape/Banner/Stress 与 Reset — e2e E5/E10，F3 单测。
- [x] F4 滑块联动：Wind/Gravity/Damping/Flex 与输出文本 — e2e E8，静态测试。
- [x] F5 Gust：暂停触发恢复、1.4 s 脉冲 — e2e E11，Q14。
- [x] F6 指针 G/C/P：固定抓取集、剪切、夹持、真实鼠标 — e2e E14–E16，Q12。
- [x] F7 URL 复现：`?t` 重放、控件/交互 `#state` 精确快照（t=0/t=12/seam） — e2e E12/E22–E30，snapshot 测试。
- [x] F8 材质/撕裂/读数：Denim 质量/风阻/断裂/弯曲切换，`Seam gap` 等读数与 `getStats` 一致 — Q13，e2e E9/E29/E30。
- [x] Q1 自由落体：−4.98675 m / vy −9.81 — verify Q1。
- [x] Q2 夹持不变：3 s 位移 0 — verify Q2。
- [x] Q3 拉伸回弹：0.25 s 峰值应变 0.000298 — verify Q3。
- [x] Q4 阻尼衰减：2 s KE 比 0.201896518 — verify Q4。
- [x] Q5 碰撞：球/地不穿透、接触计数 — verify Q5。
- [x] Q6 风响应：Δx +0.2072、Δz −0.2951 — verify Q6。
- [x] Q7 确定性/seed：同 hash、seed 1/2 不同 — verify Q7。
- [x] Q8 应变读数：mean 0.4108%、peak 8.073% 独立重算一致 — verify Q8。
- [x] Q9 撕裂：13 条、active 56/69 — verify Q9。
- [x] Q10 弯曲：0.03191 m 端部差 — verify Q10。
- [x] Q11 5 s 稳定：三场景最大速度/峰值应变 — verify Q11。
- [x] Q12 抓取/剪断/夹持：22 点、26 条、pin 计数 — verify Q12。
- [x] Q13 材质切换：mass 1.090561e-3、aero/breakForce/bend — verify Q13。
- [x] Q14 Gust：平均 z −0.23489、timer 回落 — verify Q14。
- [x] S1 四部分齐全：task/inputs/reference/docs/许可 — 目录树，静态题包树测试。
- [x] S2 来源/许可/署名：PBD MIT、原创 MIT/CC BY 4.0、AI 制作披露 — `SOURCES_AND_LICENSES.md`、许可原文。
- [x] S3 可复跑/哈希：38 个 Node 测试、verify/e2e 证据、SHA256SUMS — `docs/verification-report.md`。
- [x] S4 指定场景/不重复：布料 XPBD 专家、本地 670 条 0 匹配（全量清单未闭合） — `docs/TRACEABILITY.md` S4。
- [x] S5 范围/修订：基础侧缝纳入；服装版型/多片裁片/工业缝制排除；3 轮修订 — 本单 README/SOURCES。
- [x] 通过规则：34/34 自评「是」，19/19 关键项「是」（≥31/34）；参考成品自评，非第三方认证。

## B. 追加 D1–D9

- [x] D1 求解退化：`npm run degenerate -- --station solver` PASS；`npm run verify` Q1/Q2/Q7。
- [x] D2 碰撞退化：`npm run degenerate -- --station collision` PASS；无球体 gap=Infinity、球/地不穿透。
- [x] D3 撕裂退化：`npm run degenerate -- --station tearing` PASS；`tear=false` 无 torn，低阈值有 torn。
- [x] D4 侧缝退化：`npm run degenerate -- --station seam` PASS；off/on、29 对（顶行 pinned 配对无法闭合、保持 1.5 m）、默认 Drape 不撕裂、基础 constraints 仍 4758。
- [x] D5 数据联动：`npm run degenerate -- --station data` PASS；fabric/scene/seam JSON 与运行时一致，非法值拒绝。
- [x] D6 指标统一：`npm run degenerate -- --station metrics` PASS；`getModuleMetrics` = `getStats` = 直接测量，快照恢复一致；公式见 `reference/docs/METRICS.md`。
- [x] D7 收官演示脚本：`npm run demo -- --list` 7 站；`npm run demo -- --station seam`；`npm run demo -- --all`；6/6 Node 退化站。
- [x] D8 干净环境独立打开：仅复制 `reference/` 时 `npm test` 36 pass + 2 skip、`npm run verify` 17/17、`npm run degenerate` 6/6、`npm start` HTTP 200、`npm run demo -- --list` 7 站。
- [x] D9 验收清单/预览：本清单 + `PREVIEW.md` + `docs/FINAL-ACCEPTANCE.md`；预览与完整提交分离记录。

## C. 命令（干净环境，无需安装）

```bash
cd reference
npm test            # 38/38 (standalone: 36 pass + 2 expected task-tree skips)
npm run verify      # 17/17
npm run e2e         # 30/30, requires Node 22+ and Chrome/Edge
npm run degenerate  # 6/6 node module stations (D1–D6)
npm run demo -- --list
npm run demo -- --station seam
npm run demo -- --all
npm start           # http://127.0.0.1:4173/
```

## D. 预览

- [x] 公开运行预览记录在 `PREVIEW.md`。
- [x] 完整提交为同一仓库最终提交；预览不替代完整验收。

## E. 未闭合外部条件（非复选框失败）

- [ ] 全平台/B1 完整去重清单 — 需买方提供清单后逐题确认；本地 670 条索引扫描 0 匹配。
- [ ] 若合同要求逐字写明 AI 训练的单独书面授权 — 需验收前确认；本包已披露 MIT/CC BY 4.0 范围，未另取单独授权/豁免。
- [ ] Firefox/Safari、真机、跨设备 60 fps — 未验证；Chrome headless 通过。
- 来源路径（真实 PBD Web 改编）与 AI 制作方式的适用性风险由中控承担；本包未虚构真人署名或委托。
