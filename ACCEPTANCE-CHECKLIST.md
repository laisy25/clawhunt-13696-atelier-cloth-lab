# Acceptance checklist — order #13696 final exploration

状态：生成于 2026-12-28；最终代码提交见仓库 `main` 当前提交（本清单随最终提交打包）。  
逐项证据见 [`docs/FINAL-ACCEPTANCE.md`](docs/FINAL-ACCEPTANCE.md)、[`docs/TRACEABILITY.md`](docs/TRACEABILITY.md) 与 `reference/evidence/`。  
所有勾选为交付方自测/自评，不是第三方认证；来源与 AI 训练单项见外部条件。

## A. 原 34 条 rubric

- [x] V1–V7 视觉/无障碍项：对照 `task/inputs/design-mock.svg`、5 张固定视口截图、静态与浏览器检查自评通过（非人类专家评审）。
- [x] F1–F8 功能项：零依赖启动、输入同步、运行时材质、Grab/Cut/Pin、Gust、场景、URL `t` 重放与 `#state` 精确快照、键盘路径。
- [x] Q1–Q14 定量项：`npm run verify` 17/17；`npm test` 37/37；数值见 `reference/evidence/verify-results.json`。
- [x] S1–S5 题包与权利项：四部分齐全、来源可追溯、许可原文、范围/修订说明；S5 已把基础侧缝纳入、服装版型/多片裁片/工业缝制排除。
- [x] 通过规则：34/34 自评「是」，19/19 关键项「是」（≥31/34）；参考成品自评，非第三方认证。

## B. 追加 D1–D9

- [x] D1 求解退化：`npm run degenerate -- --station solver` PASS；`npm run verify` Q1/Q2/Q7。
- [x] D2 碰撞退化：`npm run degenerate -- --station collision` PASS；无球体 gap=Infinity、球/地不穿透。
- [x] D3 撕裂退化：`npm run degenerate -- --station tearing` PASS；`tear=false` 无 torn，低阈值有 torn。
- [x] D4 侧缝退化：`npm run degenerate -- --station seam` PASS；off/on、29 对、基础 constraints 仍 4758。
- [x] D5 数据联动：`npm run degenerate -- --station data` PASS；fabric/scene/seam JSON 与运行时一致，非法值拒绝。
- [x] D6 指标统一：`npm run degenerate -- --station metrics` PASS；`getModuleMetrics` = `getStats` = 直接测量，快照恢复一致；公式见 `reference/docs/METRICS.md`。
- [x] D7 收官演示脚本：`npm run demo -- --list` 7 站；`npm run demo -- --station seam`；`npm run demo -- --all`；6/6 Node 退化站。
- [x] D8 干净环境独立打开：仅复制 `reference/` 时 `npm test` 35 pass + 2 skip、`npm run verify` 17/17、`npm run degenerate` 6/6、`npm start` HTTP 200、`npm run demo -- --list` 7 站。
- [x] D9 验收清单/预览：本清单 + `PREVIEW.md` + `docs/FINAL-ACCEPTANCE.md`；预览与完整提交分离记录。

## C. 命令（干净环境，无需安装）

```bash
cd reference
npm test            # 37/37 (standalone: 35 pass + 2 expected task-tree skips)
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
