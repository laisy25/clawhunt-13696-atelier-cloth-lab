# 收官综合探索：验收映射（补充）

本文件是 2026-12-28 买方追加要求的验收口径；原有 `rubric.md` 的 34 条继续有效。本补充新增 D1–D9（均逐项可点检），不改变原报价。

| ID | 模块 / 要求 | 可点检的验收条件 | 命令 / 证据 |
|---|---|---|---|
| D1 | 求解（solver）退化验证 | 零风、零重力、无外力且无速度时，状态 hash 不漂移；夹持点 2 s 位移为 0；同参数同 seed 两次运行 hash 相同。 | `npm run degenerate -- --station solver`（Q1/Q2/Q7） |
| D2 | 碰撞（collision）退化验证 | 无球体场景 `sphereGap = Infinity`，静止布料在地面上方；开启球体/地面后 3 s 的球面、地面最小间隙 ≥ 0。 | `npm run degenerate -- --station collision`（Q5） |
| D3 | 撕裂（tearing）退化验证 | `tear=false` 时即使低 breakForce 也不产生 torn，active 约束数不变；`tear=true` + 张力 + 0.05 N 阈值时 torn > 0 且 active 减少。 | `npm run degenerate -- --station tearing`（Q9） |
| D4 | 缝合（seam）退化验证 | 侧缝关闭时 seamActive=0，且与基础布料 hash/约束数一致；开启时 29 对（Drape）左右边约束激活，其中 28 对可动边收紧，顶行两端被夹持的一对（0,0)-(28,0) 无法闭合、保持 1.5 m，基础 constraints 仍为 4758；默认 Drape 在 compliance 0.8 下 torn=0；可在暂停时开关并写入 URL 状态。 | `npm run degenerate -- --station seam`（Q8） |
| D5 | 数据联动（data linkage）退化验证 | `fabric-library.json`、`scene-presets.json`、`seam-params.json` 与运行时常量一致；质量公式 `arealMass·dx·dy` 一致；非法 scene/seam/URL 值被拒绝并提示。 | `npm run degenerate -- --station data`（Q12） |
| D6 | 指标口径统一 | 求解、碰撞、撕裂、缝合、数据五组指标由 `getModuleMetrics()` 统一定义，并与 `getStats()`、直接测量和状态快照重载逐值一致；公式与单位见 `reference/docs/METRICS.md`。 | `npm run degenerate -- --station metrics` |
| D7 | 收官演示脚本 | `npm run demo` 提供编号菜单；`npm run demo -- --station <id>` 可跳站深挖；`--list` 列站点；站点覆盖 D1–D6 与浏览器验收链接。 | `npm run demo -- --list`、`npm run demo -- --all`、`npm run demo -- --station seam` |
| D8 | 干净环境独立打开 | 仅复制 `reference/` 到空目录（无 `task/`）时，`npm test` 仍运行（题包树检查按预期 skip）、`npm run verify` 17/17、`npm start` 首页 200、`npm run degenerate` 可运行（外部 JSON 检查 skip 而非失败）、`npm run demo` 可打开菜单。 | 见 `docs/FINAL-ACCEPTANCE.md` 的「干净环境」记录 |
| D9 | 验收清单与预览 | 原 34 条 + D1–D9 全部有复选框和证据入口；`ACCEPTANCE-CHECKLIST.md` 可逐项勾；交付前先提供 `PREVIEW.md` 与公开可访问的运行预览，最终完整提交为当前提交。 | 根目录 `ACCEPTANCE-CHECKLIST.md`、`PREVIEW.md`、`docs/FINAL-ACCEPTANCE.md` |

## 退化与指标口径（统一）

- **求解**：`stateHash` = 位置按 `1e-6 m` 量化后的 FNV-1a；`time` 以固定 `1/60 s` 累积，允许 Float64 端点容差 `1e-9`。
- **应变**：只对仍生效（`active[k]=1`）的结构边计算 `(长度-静息长度)/静息长度`；`meanStrain` 为这些边的算术平均，`maxStrain` 为最大有符号应变。
- **碰撞**：`sphereGap = |p-center|-radius` 的最小值；`floorGap = y-floor` 的最小值；负数表示穿透。
- **撕裂/剪切**：`torn` 为张力阈值触发的结构边数；`cut` 为 Cut 工具移除的基础约束数；侧缝不在基础约束数组中，其状态由 `seamActive`、`seamPairs` 和 `seamGap` 单独统计。
- **缝合**：侧缝默认关闭；开启时把左右边界同一行的质点配对，目标静息长度 0.02 m、compliance 0.8 m/N；`seamGap` 为所有配对当前欧氏距离的平均/最大值（含无法闭合的 pinned 顶行配对，故 max 可保持 1.5 m），`seamActive` 为开启时的对数；默认 Drape 在 0.8 m/N 下不撕裂。
- **数据联动**：面料/场景/侧缝参数来自 `task/inputs/*.json`；运行时 `mass = arealMass·(width/cols)·(height/rows)`；非法数据被拒绝。
- **统一入口**：`ClothSolver.getModuleMetrics()` 返回 `solver/collision/tearing/seam/data` 五组；`scripts/degenerate.mjs --station metrics` 与 `docs/METRICS.md` 校验同一口径。

## 预览与节奏

买方要求中标后当天先交预览确认、再补齐全题、原报价不变、2 天交付。本包提供 `PREVIEW.md` 与公开运行预览，完整提交在同一仓库的最终提交上；不把预览当成最终验收，也不以预览替代 D1–D9 的完整证据。
