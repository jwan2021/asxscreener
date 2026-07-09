# Attribution Analysis: Industrial-Grade Gap Review and Fix Plan

当前归因模块更像一个"信号收益解释器"，不是工业级 portfolio attribution。它把每笔信号收益拆成 `benchmark + sector + stock`，但没有组合权重、基准权重、日度非重叠收益和链接算法，所以不能称为标准 Brinson-Hood-Beebower (BHB) 归因。下面按严重程度列出问题和修改建议。

---

## 🔴 Category A: 逻辑错误 & 实际 Bug（Logic Bugs）

### A1. `alpha_executable` 在 Replay 后端用了 non-executable benchmark — 已确认 Bug ⚠️

**文件**

- [`strategy_replay_backtest.py`](file:///Users/don168/mycode/asxscreener/algo_src/strategy_replay_backtest.py#L384-L386)
- [`signal_audit_backtest.py`](file:///Users/don168/mycode/asxscreener/algo_src/signal_audit_backtest.py#L233-L235)

**问题**

Replay 后端在 L386 计算 `alpha_executable` 时用了 **non-executable** benchmark：

```python
# strategy_replay_backtest.py L386
df_merged['alpha_' + p + '_executable'] = df_merged['ret_' + p + '_executable'] - df_merged['bench_ret_' + p]
#                                                      ^^^^ executable price         ^^^^ theoretical price !!
```

而 Audit 后端在 L235 用了 **executable** benchmark，两边口径不一致：

```python
# signal_audit_backtest.py L235
df_merged['alpha_' + p + '_executable'] = df_merged['ret_' + p + '_executable'] - df_merged['bench_ret_' + p + '_executable']
#                                                      ^^^^ executable price         ^^^^ executable price ✅
```

**后果**

- Replay 模式下 `alpha_executable` 的数值是错的，executable 收益减去了 theoretical benchmark。
- 切换 Audit / Replay 后同一批股票的 `alpha_executable` 会有不可解释的差异。
- 前端 IR / t-stat / timing premium 全部基于 `alpha_executable`，在 Replay 模式下全部污染。

**修改建议**

Replay L386 改为：
```python
df_merged['alpha_' + p + '_executable'] = df_merged['ret_' + p + '_executable'] - df_merged['bench_ret_' + p + '_executable']
```

同样，Replay sector 层 L408 也有同样问题：
```python
# strategy_replay_backtest.py L408 (WRONG)
df_sector_subset['alpha_' + p + '_executable'] = df_sector_subset['ret_' + p + '_executable'] - df_sector_subset['bench_ret_' + p]
```
应改为 `bench_ret_' + p + '_executable'`。Audit L276 也存在相同问题。

> [!CAUTION]
> Replay 后端 **没有输出** `bench_ret_Nd_executable` 字段到 JSON 的 stock logs 里（只输出了 `bench_ret_Nd`）。所以即使前端想用 executable benchmark 做 fallback 计算也拿不到。需要后端同时输出 `bench_ret_Nd_executable`。

---

### A2. `Market Beta` 的经济含义是错的：后端实际给的是行业基准，不是大盘

**文件**

- [`signal_audit_backtest.py`](file:///Users/don168/mycode/asxscreener/algo_src/signal_audit_backtest.py#L197-L206)
- [`strategy_replay_backtest.py`](file:///Users/don168/mycode/asxscreener/algo_src/strategy_replay_backtest.py#L357-L366)
- [`attributionAnalyzer.js`](file:///Users/don168/mycode/asxscreener/src/utils/attributionAnalyzer.js#L63-L64)

**问题**

后端用 `symbol_to_bench` 把每只股票映射到 `SECTOR_META` 里的行业 benchmark，例如金融用 `^AXFJ`，矿业用 `^AXMJ`。前端却把 `bench_ret_Nd` 当成"Market Beta / 大盘贡献"。

这导致：

- `marketBeta` 不是大盘 beta，而是"该股票所属行业指数收益"。
- `sectorRotation = sectorRet - benchRet` 也不是"行业相对大盘"，而是"策略触发股票子集平均收益相对该行业 benchmark"。
- `stockAlpha = ret - sectorRet` 变成"单股相对同日同板块触发股票均值"，不是相对行业指数的纯选股 alpha。

**修改建议**

同时输出两套 benchmark：

```json
{
  "market_ret_5d": 1.2,
  "market_ret_5d_executable": 1.0,
  "sector_benchmark_ret_5d": 2.3,
  "sector_benchmark_ret_5d_executable": 2.1
}
```

前端短期拆成：

```text
marketBeta = market_ret
sectorEffect = sector_benchmark_ret - market_ret
stockAlpha = stock_ret - sector_benchmark_ret
```

不要再把 `bench_ret` 这种含糊字段用于多种含义。

---

### A3. `sector_logs.ret_Nd` 不是行业指数收益，会污染 Stock Alpha

**文件**

- [`signal_audit_backtest.py`](file:///Users/don168/mycode/asxscreener/algo_src/signal_audit_backtest.py#L254-L263)
- [`strategy_replay_backtest.py`](file:///Users/don168/mycode/asxscreener/algo_src/strategy_replay_backtest.py#L388-L393)

**问题**

`sector_logs.ret_Nd` 来自 groupby 平均：

```python
df_merged.groupby(['date', 'sector_name'])[['ret_1d', ...]].mean()
```

在 audit 里还有 subset / broad 两种口径，但前端 `computeAttribution` 直接拿 `sector_logs.ret_Nd` 当 `sectorRet`。这不是行业指数收益，而可能是"当天触发信号的股票均值"或"本地成分股等权均值"。

**后果**

当前 `stockAlpha = ret - sectorRet` 的含义不稳定。如果 `sectorRet` 是触发股票均值，某个行业内的 alpha 均值会天然接近 0；如果是本地成分股等权均值，也不是标准行业 benchmark。

**修改建议**

数据层明确三种口径，字段名写死含义：

```text
sector_signal_subset_ret_Nd     # 触发股票子集均值，用于信号质量分析
sector_universe_equal_ret_Nd    # 本系统覆盖股票池的行业等权均值
sector_benchmark_ret_Nd         # 行业指数/ETF benchmark，用于归因
```

归因默认只用 `sector_benchmark_ret_Nd`。其他两个可以保留给"信号扩散强度"或"行业热度有效性"分析。

---

### A4. 前端 Timing Premium 和 IR 始终使用 `alpha_executable`，无视用户 returnType 选择

**文件**

- [`attributionAnalyzer.js`](file:///Users/don168/mycode/asxscreener/src/utils/attributionAnalyzer.js#L64)

**问题**

前端固定使用：

```javascript
const alphaExecField = `alpha_${period}_executable`;
```

即使用户切到 theoretical，IR、t-stat、timing premium 仍然基于 executable alpha。fallback 还优先用 `ret_${period}_executable`。

**修改建议**

前端改为：

```javascript
const alphaField = isExec ? `alpha_${period}_executable` : `alpha_${period}`;
const alpha = log[alphaField] ?? (ret - benchmarkRetForSelectedReturnType);
```

后端必须同时计算并输出：

```text
market_ret_Nd
market_ret_Nd_executable
sector_benchmark_ret_Nd
sector_benchmark_ret_Nd_executable
alpha_Nd = ret_Nd - sector_benchmark_ret_Nd
alpha_Nd_executable = ret_Nd_executable - sector_benchmark_ret_Nd_executable
```

---

### A5. 多日 forward return 被逐日累加，时间序列严重双算

**文件**

- [`attributionAnalyzer.js`](file:///Users/don168/mycode/asxscreener/src/utils/attributionAnalyzer.js#L180-L217)

**问题**

归因时间序列按 entry date 分组，然后把 `ret_5d` / `ret_10d` 这种 forward return 逐日线性相加：

```javascript
cumTotal += dayTotal
```

**后果**

如果选择 5D，每一天的 5 日收益窗口互相重叠，连续累加会重复计算同一段市场波动。这不是组合 equity curve，也不是工业级 linked attribution。

**修改建议**

分两条路线：

- Signal 页面：5D/10D 图表显示 rolling average forward return，不显示 cumulative attribution。
- Portfolio 页面：只用非重叠日收益做日度归因，然后几何链接。后续可实现 Carino / Menchero / Frongello linking。

短期前端保护：当 `period !== '1d'` 时，把图表标题改为"Average Forward Attribution by Signal Date"，不要画 `cum*` 曲线。

---

### A6. Contribution % 使用 absSum 归一化，经济含义误导

**文件**

- [`attributionAnalyzer.js`](file:///Users/don168/mycode/asxscreener/src/utils/attributionAnalyzer.js#L160-L161)

**问题**

```javascript
const absSum = Math.abs(avgMarketBeta) + Math.abs(avgSectorRotation) + Math.abs(avgStockAlpha);
const pctOf = (v) => absSum > 0 ? round2((v / absSum) * 100) : 0;
```

当三个分量中有正有负时，absSum 会放大分母。例如 `market = +3%, sector = -1%, alpha = +2%`，absSum = 6，market 贡献显示为 50%，但实际 total = 4%，market 占 75%。

**后果**

用户看到的"贡献百分比"既不是占总收益的比例，也不是标准的 Brinson 拆解权重。在 sector 或 alpha 为负时表现尤其反直觉。

**修改建议**

改为两种展示之一：
- **绝对贡献**：直接显示 `+3.00%`、`-1.00%`、`+2.00%`，不做百分比归一。
- **占总收益百分比**：`pct = v / avgTotal * 100`，注意 avgTotal 接近 0 时要做保护。
- 小字标注"贡献值"而非"贡献占比"，避免误读。

---

### A7. IR / t-stat 的统计口径不工业级

**现状**

`IR = mean(alpha per signal) / std(alpha per signal)`，`tStat = IR * sqrt(n)`。

**问题**

这些 signal 不是独立同分布样本：同一天信号共享市场冲击，多日 forward return 互相重叠，同一股票重复出现也会产生相关性。因此 `sqrt(n)` 会高估显著性。

**修改建议**

短期：

- 对 signal attribution，IR 改名为 `signal_alpha_ratio`，不要给"统计学排除运气"的结论。
- t-stat 至少按 date cluster：先算每日平均 alpha，再用日期样本数计算。

中期：

- 用 Newey-West / HAC 标准误处理重叠收益和自相关。
- portfolio attribution 用日度 active return 算 tracking error 和 annualized IR：

```text
IR = annualized_active_return / annualized_tracking_error
```

---

## 🟡 Category B: 数据完整性 & 口径问题（Data Integrity）

### B1. 缺少组合权重和基准权重，无法计算工业级 Allocation / Selection / Interaction

**现状**

当前模块按 signal 等权平均，不知道真实组合是否买入、买了多少、持有几天、当天行业占组合多少，也不知道 benchmark 行业权重。

**工业级要求**

需要新增日度表：

```text
portfolio_holdings_daily:
date, symbol, sector, weight, daily_return, contribution

benchmark_sector_weights_daily:
date, sector, benchmark_weight, benchmark_sector_return
```

如果拿不到真实 ASX benchmark 成分权重，先用可解释的近似：

- 方案 A：用本系统股票池按市值加权作为 benchmark proxy。
- 方案 B：用本系统股票池等权作为 benchmark proxy。
- 方案 C：用 sector index returns，只做"行业选择 vs 个股选择"的 signal attribution，不声明 Brinson。

**修改建议**

新增 Python 后端 `portfolio_attribution.py`，基于实际组合日度净值计算：

```text
daily_portfolio_return = Σ weight_symbol * daily_return_symbol
daily_benchmark_return = benchmark daily return
daily_active_return = daily_portfolio_return - daily_benchmark_return
```

再按行业聚合 Brinson effects，并把每日 effects 输出到 JSON，前端只负责展示。

---

### B2. 过滤和样本口径不一致

**文件**

- [`BacktestView.jsx`](file:///Users/don168/mycode/asxscreener/src/components/BacktestView.jsx#L174-L189)

**问题**

`BacktestView` 把 `filteredLogs` 传给 attribution，但 `sectorLogs` 仍是全量 `backtestData.sector_logs`。由于 sector key 是 `date|sector`，大部分时候能匹配，但当用户切换 signal type、onlyRadar、ticker 过滤时，行业对照仍来自全局 sector log，可能与当前样本定义不一致。

**修改建议**

Signal attribution 应该用明确的 benchmark series，不依赖当前筛选后的 sector signal logs。若仍保留 subset sector return，则必须基于同一批 `filteredLogs` 在前端重新聚合，不能混用全局 `sector_logs`。

---

### B3. `sectorMap` 覆盖不全 — Unknown 行业会导致归因退化

**文件**

- [`BacktestView.jsx`](file:///Users/don168/mycode/asxscreener/src/components/BacktestView.jsx#L65-L74)
- [`attributionAnalyzer.js`](file:///Users/don168/mycode/asxscreener/src/utils/attributionAnalyzer.js#L96-L101)

**问题**

`sectorMap` 仅从 `mainData.sectors` 构建。如果某股票不在当日 `data.json` 的 sectors 里（例如被删除或新加的股票），`sectorMap[log.symbol]` 返回 `undefined`，归因代码会：

```javascript
const sectorRet = sectorEntry ? sectorEntry.ret : benchRet;
// 当 sectorEntry 为 null 时，sectorRotation = benchRet - benchRet = 0
// stockAlpha = ret - benchRet = alpha
```

这意味着未覆盖的股票把全部超额归到 `stockAlpha`，行业效应被强制为 0，会让 `stockAlpha` 的均值偏高。

**修改建议**

- 后端在 stock log 里直接输出 `sector_name` 字段（已有 `sector_name` 列），不要让前端重新映射。
- 或者前端做合并：优先用 log 自带的 sector_name，fallback 用 sectorMap。
- 添加 coverage 指标：`sectorBenchmarkCoverage = 有行业 benchmark 的信号占比`。

---

### B4. Replay 后端 stock logs 不输出 `bench_ret_Nd_executable`

**文件**

- [`strategy_replay_backtest.py`](file:///Users/don168/mycode/asxscreener/algo_src/strategy_replay_backtest.py#L343-L346)

**问题**

Replay 后端在计算 benchmark returns 时只计算了 theoretical 的 `bench_ret_Nd`：
```python
'bench_ret_1d': (close_b.shift(-1) - close_b) / close_b * 100,
# ... 没有 bench_ret_1d_executable
```

而 Audit 后端 L182-L185 计算了两套。这意味着 Replay 模式下前端无法获取 executable benchmark，所有依赖 `bench_ret_Nd_executable` 的计算路径都会失败或 fallback。

**修改建议**

Replay 后端补充计算 `bench_ret_Nd_executable` 并输出到 JSON logs：
```python
'bench_ret_1d_executable': (close_b.shift(-1) - open_b.shift(-1)) / open_b.shift(-1) * 100,
'bench_ret_3d_executable': (close_b.shift(-3) - open_b.shift(-1)) / open_b.shift(-1) * 100,
'bench_ret_5d_executable': (close_b.shift(-5) - open_b.shift(-1)) / open_b.shift(-1) * 100,
'bench_ret_10d_executable': (close_b.shift(-10) - open_b.shift(-1)) / open_b.shift(-1) * 100,
```

---

## 🟢 Category C: UI/UX 问题（User Experience）

### C1. 先明确产品目标：不要把信号归因伪装成工业级 BHB

**现状**

[`attributionAnalyzer.js`](file:///Users/don168/mycode/asxscreener/src/utils/attributionAnalyzer.js#L1-L22) 文件头注释声称是 "BHB (Brinson-Hood-Beebower) Inspired Return Attribution Engine"。[`BacktestView.jsx`](file:///Users/don168/mycode/asxscreener/src/components/BacktestView.jsx#L553) 的 tab 描述也写着 "BHB 模型"。

**问题**

这只能解释"某个信号后来赚/亏的钱来自大盘、行业、还是个股相对行业"，但工业级归因关心的是组合每天真实持仓相对基准的 active return。当前缺少 BHB 所需的：
- portfolio sector weight `w_p,i`
- benchmark sector weight `w_b,i`
- 非重叠日度收益
- 几何链接算法

**修改建议**

短期保留当前页面，但改名为"Signal Attribution / 信号归因"，不要叫 BHB 或工业级归因。中期新增真正的"Portfolio Attribution / 组合归因"，使用 `portfolio_logs` 或新增 `portfolio_holdings_daily` 生成日度权重、日度收益和行业敞口。

具体 UI 文案修改清单：
- `attributionAnalyzer.js` L4: 改为 "Signal Return Attribution Engine"
- `BacktestView.jsx` L553: 去掉 "(BHB 模型)" 描述
- Tab label `attrTabLabel`: 改为 "Signal Attribution / 信号归因"
- Tab tooltip L504: 去掉 BHB 相关描述

---

### C2. Residual 恒等于 0，没有诊断价值

**文件**

- [`attributionAnalyzer.js`](file:///Users/don168/mycode/asxscreener/src/utils/attributionAnalyzer.js#L108)
- [`bv_MetricCardGrid.jsx`](file:///Users/don168/mycode/asxscreener/src/components/bv_MetricCardGrid.jsx#L135-L145)

**问题**

当前定义下：

```text
benchRet + (sectorRet - benchRet) + (ret - sectorRet) = ret
```

所以 residual 理论上必然是 0。UI 把它展示成"模型精度验证"会误导用户，以为 residual 为 0 代表模型靠谱。

**修改建议**

Signal 页面删除 residual card，改成 `coverage / data_quality`：

```text
sectorBenchmarkCoverage = 有行业 benchmark 的信号占比
marketBenchmarkCoverage = 有大盘 benchmark 的信号占比
```

Portfolio Brinson 页面里再显示真正的 unexplained / linking residual。

---

### C3. Timing Premium 硬编码 zone 列表，遗漏 `watch` 以外的 zones

**文件**

- [`attributionAnalyzer.js`](file:///Users/don168/mycode/asxscreener/src/utils/attributionAnalyzer.js#L164)

**问题**

```javascript
const ZONES = ['momentum', 'accumulation', 'watch'];
```

但 `BacktestView` 和后端支持 `distribution` / `distribution_lite` (bear zones)。当 `signalType = 'bear'` 时，所有信号的 zone 都不在这三个中，`zoneStats` 为空，timing premium card 始终显示 `-`。

**修改建议**

动态提取 zones：

```javascript
const allZones = [...new Set(perTrade.map(t => t.zone).filter(Boolean))];
allZones.forEach(zone => { ... });
```

或分 bull / bear 两组：
```javascript
const BULL_ZONES = ['momentum', 'accumulation', 'watch'];
const BEAR_ZONES = ['distribution', 'distribution_lite'];
```

---

### C4. 图表在 `period !== '1d'` 时标题和语义误导

**文件**

- [`bv_AttributionTimeseries.jsx`](file:///Users/don168/mycode/asxscreener/src/components/bv_AttributionTimeseries.jsx#L227-L231)

**问题**

当选择 5D/10D 时，图表副标题写 "等权平均累计"，但如 A5 所述，这个累积曲线是重叠 forward return 的简单加法，经济含义有误。

**修改建议**

- `period === '1d'`: 保留 cumulative 曲线。
- `period !== '1d'`: 改为 bar chart 或 rolling average 展示，标题改为 "Average Forward Attribution by Signal Date (5D)"，明确表示不是 equity curve。
- 或直接隐藏 cum 系列，只显示 day-level 的柱状图。

---

### C5. IR card 的 tooltip 和解释文案对 t-stat 做了过强的统计推断

**文件**

- [`bv_MetricCardGrid.jsx`](file:///Users/don168/mycode/asxscreener/src/components/bv_MetricCardGrid.jsx#L153-L155)

**问题**

Tooltip 声称：
> "n >= 30 且 IR >= 0.5 时，在统计学上大概率可以排除运气干扰，判定为实力驱动。"

但如 A7 所述，signal 之间不独立（同日 signal 共享 market shock、forward return 重叠），标准 t-test 的前提条件不满足。

**修改建议**

短期：
- 文案改为"指示性参考"而非"统计学排除运气"。
- 添加 disclaimer："由于同日信号的相关性和多日收益的重叠效应，该 t 值可能高估统计显著性。"

长期：
- 后端实现 date-clustered t-stat 并传到前端。

---

## 📋 工业级实施路线

### Phase 1: 快速止血（1-2天）

| 项 | 优先级 | 修改 |
|---|---|---|
| A1 | 🔴 P0 | 修复 Replay 后端 `alpha_executable` 使用错误 benchmark |
| B4 | 🔴 P0 | Replay 补齐 `bench_ret_Nd_executable` 输出 |
| A4 | 🔴 P0 | 前端 alpha 字段跟随 returnType |
| C1 | 🟡 P1 | 文案从 BHB 改成 Signal Attribution |
| C2 | 🟡 P1 | 删除或降级 residual card |
| C3 | 🟡 P1 | timing zones 动态提取 |
| A6 | 🟡 P1 | 修复 contribution % 用 absSum 的误导展示 |

### Phase 2: 正确的信号归因（3-5天）

| 项 | 修改 |
|---|---|
| A2 | 后端输出 `market_ret_*` 和 `sector_benchmark_ret_*` 两套 benchmark |
| A3 | 前端使用 `sector_benchmark_ret`，不再用 subset/broad 均值 |
| A5 | `period !== '1d'` 时不画 cumulative 曲线 |
| B2 | 修复 sectorLogs 过滤口径 |
| B3 | 改用后端输出的 sector_name 或添加 coverage 指标 |
| A7 | IR 改成 date-clustered signal alpha ratio |
| C5 | IR 文案改为指示性参考 |

### Phase 3: 真正组合级 Brinson 归因（长期）

- 后端记录每日组合持仓权重。
- 建立 benchmark sector weights proxy。
- 按日计算 Allocation、Selection、Interaction。
- 用日度 active return 做几何链接和 annualized IR。
- 前端新增 Portfolio Attribution 页面，和 Signal Attribution 分开。

**建议最终信息架构**

```text
Signal Attribution
  - Market move
  - Sector benchmark effect
  - Stock vs sector benchmark alpha
  - Signal zone timing
  - Coverage / sample quality

Portfolio Attribution
  - Active return
  - Allocation effect
  - Selection effect
  - Interaction effect
  - Linking residual
  - Tracking error / annualized IR
```

---

## 🔎 总结

当前代码的主要问题不是一两个公式 bug，而是把"信号级 forward-return 分解"包装成了"工业级 BHB 组合归因"。加上 Replay 后端存在已确认的 `alpha_executable` 计算错误、前端 returnType 选择被忽略、contribution % 数学误导等具体 bug，用户看到的归因数据在多个维度上不可信。

最佳修改方向是：**先修复 P0 数据 bug → 改名和修正 benchmark 口径 → 再新增真正的组合日度权重归因引擎**。
