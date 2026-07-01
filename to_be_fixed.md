# 股票推荐引擎 — 逻辑问题清单 (to_be_fixed.md)

> 审查范围：`algo_src/` 下所有核心模块  
> 审查时间：2026-07-01  
> 严重程度：🔴 高（影响信号准确性）/ 🟠 中（潜在误差）/ 🟡 低（代码质量/隐患）

---

## 1. `stock_analyzer.py`

### 🔴 [BUG-01] RSI 使用简单均值而非 Wilder 平滑均值
**位置**：L47-50

```python
gain = delta.where(delta > 0, 0.0).rolling(rsi_period).mean()
loss = (-delta.where(delta < 0, 0.0)).rolling(rsi_period).mean()
```

**问题**：标准 RSI（Wilder's RSI）使用指数平滑（EWM），而非简单滚动均值。当前实现与主流交易平台（TradingView、Bloomberg）的 RSI 值存在偏差，可能导致超买/超卖判定时机错误。

**建议修复**：
```python
gain = delta.where(delta > 0, 0.0).ewm(alpha=1/rsi_period, min_periods=rsi_period, adjust=False).mean()
loss = (-delta.where(delta < 0, 0.0)).ewm(alpha=1/rsi_period, min_periods=rsi_period, adjust=False).mean()
```

---

### 🟠 [BUG-02] 量比计算基准取 `iloc[-2]` 而非 `iloc[-1]`
**位置**：L79

```python
avg_vol_20 = volume.rolling(20).mean().iloc[-2]
```

**问题**：20日均量使用的是截止到昨日的均值，而非今日，与其他指标（如 `latest = df.iloc[-1]`）的时间基准不一致。虽然这可以避免当日数据泄露，但不一致性应有明确注释说明。

**建议**：添加注释说明此为有意的 look-ahead 防护设计，或统一改为 `iloc[-1]`。

---

### 🟠 [BUG-03] MA60 不足时回退为 MA20 导致 `ma_bullish` 判断失真
**位置**：L42, L87

```python
df["MA60"] = close.rolling(60).mean() if len(df) >= 60 else df["MA20"]
...
latest["Close"] > latest["MA60"]  # 实际上是 MA20，但被误当 MA60 使用
```

**问题**：当历史数据少于 60 天时，MA60 被静默替换为 MA20，`ma_bullish` 条件 `Close > MA60` 等同于 `Close > MA20`（重复条件），降低了信号门槛。数据来源是 `period="3mo"`（~65交易日），触发边界情况时有可能。

**建议修复**：当数据不足 60 日时，将 MA60 设为 `NaN` 并在 `ma_bullish` 判断中显式跳过该条件。

---

### 🟠 [BUG-04] 个股新闻舆情在分析阶段被重复拉取
**位置**：L157

```python
# 在 analyze_stock 内部，当 symbol 不在 sentiment_data 时
s_dict = fetch_ticker_news_sentiment(symbol)
```

**问题**：`analysis_engine.py` 已在步骤 4 对所有股票预抓取了 `sentiment_data`，此处的二次拉取是冗余的，会产生额外的 yfinance API 请求，增加速率限制风险。

**建议修复**：如果 `sentiment_data` 字典已存在但某 symbol 不在其中，应直接返回空舆情而非再次拉取，或在 `analysis_engine.py` 中确保所有 symbol 都被覆盖。

---

### 🟡 [BUG-05] `recently_below_ma20` 窗口遗漏昨日数据
**位置**：L96-100

```python
recently_below_ma20 = any(
    df.iloc[-i]["Close"] < df.iloc[-i]["MA20"]
    for i in range(2, min(11, len(df)))  # i=2 对应前天，遗漏了 i=1（昨日）
)
```

**问题**：范围从 `i=2` 开始（即2日前），未包含昨日（`i=1`）。如果股票昨日刚刚跌破 MA20，`recently_below_ma20` 会返回 `False`，导致潜伏区判定失误。

**建议修复**：将 `range(2, ...)` 改为 `range(1, ...)`，或明确说明排除昨日的原因。

---

### 🟡 [BUG-06] `up_days` 比较逻辑依赖位置对齐，在合并后 DataFrame 中可能出错
**位置**：L130-133

```python
recent_5d = df.iloc[-recent_days:]
prev_5d = df.iloc[-(recent_days+1):-1]
up_days = int(sum(recent_5d['Close'].values > prev_5d['Close'].values))
```

**问题**：使用 `.values` 进行逐位比较，依赖两段切片的行数严格相等。若 `df` 经过 `merge` 和 `dropna` 后行数不符预期，结果可能错位。

**建议修复**：使用 `df['Close'].diff()` 替代切片比较，或用显式索引对齐。

---

### 🟡 [BUG-07] V型反转优先级高于主升浪，可能屏蔽更强信号
**位置**：L210-221

```python
if is_v_reversal and not has_bad_news:
    signal = "V型反转 ⚡"
    zone = "momentum"
elif is_momentum:
    ...
```

**问题**：如果一只股票同时满足 V型反转和主升浪条件，信号显示为 V型反转，可能对用户产生误导（反转信号暗示之前有大跌，而主升浪暗示趋势延续）。两者语义不同。

**建议**：增加优先级说明注释，或在两者同时成立时输出组合信号如 `"V型反转+主升浪 ⚡▶"`。

---

## 2. `sector_analyzer.py`

### 🟠 [BUG-08] 黄金板块宏观乘数错误复用科技成长乘数
**位置**：L66

```python
elif "Gold" in sector_name:
    macro_bonus += y_trend * cfg["macro_bonus_tech_grow_multiplier"]  # -25.0
```

**问题**：黄金使用与科技成长股相同的乘数 `-25.0`。虽然方向正确（利率上升时黄金受压），但科技股的利率敏感度（DCF折现）与黄金的利率敏感度（机会成本）在量级上截然不同。目前黄金板块在利率小幅变动时会被过度惩罚。

**建议**：为黄金添加独立的配置参数 `macro_bonus_gold_multiplier`（建议值约 `-10`）。

---

### 🟠 [BUG-09] 舆情融合权重 `w1/w2` 语义混乱，新鲜度越高反而越忽视板块舆情
**位置**：L35-41

```python
w1 = sum((s.get("news_freshness") or 0.0) * ... for s in news_stocks)  # 新鲜度加权
w2 = 1.0 - w1
avg_sent = w1 * stock_sent + w2 * sector_sent
```

**问题**：`w1` 是成交额加权的新鲜度均值（0~1）。当所有新闻都非常新鲜时 `w1 ≈ 1.0`，个股新闻完全主导，板块舆情被忽略。当新闻非常陈旧时，`w1 ≈ 0`，板块舆情完全主导。  
这一逻辑合理，但 `w1` 依赖成交额加权平均，可能被某只超大市值股票的陈旧新闻拉偏。

**建议**：改用固定比例混合（如 60% 个股 + 40% 板块），新鲜度衰减仅用于个股权重内部的二次调节，而不直接决定两者之间的分配比例。

---

## 3. `threat_assessor.py`

### 🟠 [BUG-10] 板块惩罚分无上限，多个风险事件叠加会将热度评分强制归零
**位置**：L67-71

```python
penalty = 15 if impact == "high" else (8 if impact == "medium" else 3)
...
sector_risk_penalties[s] += penalty  # 无上限累加
```

**问题**：若 5 条高影响风险同时匹配银行板块，总惩罚为 75 分，会将任何正常热度评分直接归零。这超越了正常风控降级的范畴，可能导致板块信号完全失效。

**建议**：对每个板块的总惩罚设上限，如 `min(sector_risk_penalties[s], 40)`。

---

### 🟡 [BUG-14] 高风险预警文案阈值数字错误
**位置**：L154

```python
warnings_list.append(f"... (威胁指数 {global_threat_score:.1f} >= 10.0)，...")
```

**问题**：实际 `high_risk` 判定阈值为 `>= 12.0`（L142），但错误信息中写的是 `10.0`。用户看到错误数字会对系统风控机制产生误解。

**建议修复**：将错误信息中的 `10.0` 改为 `12.0`。

---

## 4. `analysis_engine.py`

### 🔴 [BUG-11] `halt_signals` 永远为 `False`，输出字段无意义
**位置**：L89, L195, L232

```python
halt_signals = False
# ... 以下代码中 halt_signals 从未被修改
"halt_signals": halt_signals,  # 输出永远是 False
```

**问题**：`MANUAL_HALT_SIGNALS` 用于触发 `high_risk` 状态，但 `halt_signals` 字段本身从未被设置为 `True`，即使在高风险状态下也输出 `False`，前端无法正确展示熔断状态。

**建议修复**：
```python
halt_signals = (trading_state == "high_risk") or MANUAL_HALT_SIGNALS
```

---

### 🟡 [BUG-12] `failed_count` 在 mock 模式下条件分支中存在隐患
**位置**：L144

```python
else:  # use_mock == False
    if failed_count > 0:
        data_lineage = "degraded"
```

**问题**：`failed_count` 仅在 `if not use_mock:` 块内定义。虽然当前逻辑不会引发 `NameError`（`use_mock` 初始为 False，在步骤4后才可能被设为 True），但若未来重构改变执行顺序，该隐患会变为运行时错误。

**建议修复**：在函数开头初始化 `failed_count = 0`。

---

## 5. `macro_fetcher.py`

### 🟡 [BUG-13] 新闻新鲜度计算包含全部文章，但情绪分仅基于有关键字匹配的子集
**位置**：L25-47

```python
for item in news_list:
    sentiment_score = calculate_sentiment_score(title)
    if sentiment_score is not None:
        scores.append(sentiment_score)  # 仅关键字匹配的文章参与
    # 但所有文章的新鲜度都被计入
    freshness_list.append(item_freshness)
```

**问题**：若 10 篇新闻中只有 2 篇含极性关键字，情绪分基于这 2 篇，而新鲜度基于全部 10 篇，造成指标口径不一致。

**建议修复**：只对有效匹配的新闻条目同时记录情绪分和新鲜度。

---

## 6. `db_writer.py`

### 🟡 [BUG-15] `algo_config_versions` 表的 description 字段描述过时
**位置**：L164

```python
"ASX Trader Expert Analyzer version with loose momentum (sum >= 3) and sector modifiers."
```

**问题**：描述中写 `sum >= 3`，但 `STRATEGY_CONFIG` 中 `momentum_ma_conditions_min = 2`，配置已变更但描述未同步更新，造成文档与实现不符。

**建议修复**：将描述改为读取 `STRATEGY_CONFIG` 动态生成，或更新为正确数字 `2`。

---

## 7. `signal_audit_backtest.py`

### 🟠 [BUG-16] 板块 Alpha 计算使用理论基准收益而非可执行基准收益
**位置**：L275, L304

```python
# 板块子集 Alpha — 错误：应使用 bench_ret_Xd_executable
df_sector_subset['alpha_' + p + '_executable'] = (
    df_sector_subset['ret_' + p + '_executable'] - df_sector_subset['bench_ret_' + p]
)
```

**问题**：个股 Alpha（L234）正确使用了 `bench_ret_Xd_executable`，但板块级 Alpha 的可执行版本仍使用理论基准收益（`bench_ret_Xd`），导致板块超额收益虚高。

**建议修复**：将两处板块 alpha 计算中的 `bench_ret_' + p` 改为 `bench_ret_' + p + '_executable'`。

---

### 🟡 [BUG-17] `"多头排列"` 被纳入触发信号审计，但属于观望区
**位置**：L310

```python
base_triggers = ['主升浪 ▶', ..., '多头排列']
```

**问题**：`"多头排列"` 对应的 `zone = "watch"`，不属于强力买入信号，将其纳入触发信号审计会混淆回测统计，使总体胜率偏高。

**建议**：将 `"多头排列"` 从 `base_triggers` 移至单独的弱信号类别，或为其建立独立的回测统计分组。

---

## 8. `strategy_config.py`

### 🟠 [BUG-18] `NXT.AX` / `TNE.AX` 同时出现在两个板块，导致板块归属不确定
**位置**：L103-110

```python
"科技/软件 Technology": [
    ..., "NXT.AX", "TNE.AX", ...
],
"AI基建 AI Infra": [
    "NXT.AX", "TNE.AX", ...
],
```

**问题**：`NXT.AX`（NextDC）和 `TNE.AX`（TechnologyOne）同时出现在两个板块中。在 `analysis_engine.py` 的热力评分注入和 `db_writer.py` 的信号写入中，`symbol_to_sector` 字典只会保留最后一次映射，导致这两只股票的板块归属随代码执行顺序漂移，结果不确定。

**建议**：同一股票不应出现在多个板块。`NXT.AX` 仅归入 `AI基建`，`TNE.AX` 仅归入 `科技/软件`。

---

## 汇总

| ID | 严重程度 | 文件 | 核心问题 | 影响 |
|----|--------|------|---------|------|
| BUG-01 | 🔴 高 | stock_analyzer.py | RSI 使用 SMA，非 Wilder EWM | 信号时机偏移 |
| BUG-11 | 🔴 高 | analysis_engine.py | halt_signals 永远为 False | 熔断状态前端显示错误 |
| BUG-02 | 🟠 中 | stock_analyzer.py | 量比基准取昨日均量，未注释 | 微小偏差 |
| BUG-03 | 🟠 中 | stock_analyzer.py | MA60 回退为 MA20 静默替换 | 信号门槛降低 |
| BUG-04 | 🟠 中 | stock_analyzer.py | 新闻舆情在分析阶段重复拉取 | 速率限制风险 |
| BUG-08 | 🟠 中 | sector_analyzer.py | 黄金复用科技成长乘数 | 黄金板块评分失真 |
| BUG-09 | 🟠 中 | sector_analyzer.py | 舆情融合权重设计缺陷 | 板块舆情过度依赖新鲜度 |
| BUG-10 | 🟠 中 | threat_assessor.py | 惩罚分无上限 | 板块强制归零 |
| BUG-16 | 🟠 中 | signal_audit_backtest.py | 板块 Alpha 可执行版本计算错误 | 超额收益虚高 |
| BUG-18 | 🟠 中 | strategy_config.py | NXT.AX/TNE.AX 双板块归属 | 板块归属不确定 |
| BUG-05 | 🟡 低 | stock_analyzer.py | recently_below_ma20 遗漏昨日 | 潜伏区漏判 |
| BUG-06 | 🟡 低 | stock_analyzer.py | up_days 比较依赖位置对齐 | 边界情况错误 |
| BUG-07 | 🟡 低 | stock_analyzer.py | V反转优先级屏蔽主升浪 | 信号语义混淆 |
| BUG-12 | 🟡 低 | analysis_engine.py | failed_count 未初始化 | 未来重构隐患 |
| BUG-13 | 🟡 低 | macro_fetcher.py | 新鲜度与情绪分口径不一致 | 数据偏差 |
| BUG-14 | 🟡 低 | threat_assessor.py | 错误信息阈值写错 (10.0 vs 12.0) | 用户误解 |
| BUG-15 | 🟡 低 | db_writer.py | description 字段描述过时 | 文档不一致 |
| BUG-17 | 🟡 低 | signal_audit_backtest.py | 多头排列混入触发信号审计 | 胜率统计偏高 |
