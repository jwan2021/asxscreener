# ASXScreener — Independent Code Review

> **Scope:** `algo_src/` and `src/utils/attributionAnalyzer.js`
> **Date:** 2026-07-09
> **Reviewer:** Copilot independent analysis (no reference to existing issue trackers)

Severity legend: 🔴 High (incorrect results / broken feature) | 🟠 Medium (material bias) | 🟡 Low (quality / edge case)

---

## 1. `stock_analyzer.py`

### 🔴 RSI uses simple rolling mean, not Wilder's EWM
**Lines 47–48**

```python
gain = delta.where(delta > 0, 0.0).rolling(rsi_period).mean()
loss = (-delta.where(delta < 0, 0.0)).rolling(rsi_period).mean()
```

Standard RSI (J. Welles Wilder, 1978) uses a recursive exponential average with `alpha = 1/period`. A simple `rolling().mean()` resets every 14 bars and ignores the history beyond that window. The resulting RSI values will diverge by several points from TradingView, Bloomberg, or any major platform. Overbought/oversold calls will fire at the wrong time.

**Fix:**
```python
gain = delta.where(delta > 0, 0.0).ewm(alpha=1/rsi_period, min_periods=rsi_period, adjust=False).mean()
loss = (-delta.where(delta < 0, 0.0)).ewm(alpha=1/rsi_period, min_periods=rsi_period, adjust=False).mean()
```

---

### 🔴 `halt_signals` is hardcoded `False` — circuit-breaker never reported to frontend
**`analysis_engine.py` line 89**

```python
halt_signals = False
# ... halt_signals is never updated anywhere below
"halt_signals": halt_signals,  # always outputs False
```

`MANUAL_HALT_SIGNALS` and `trading_state == "high_risk"` can each trigger a circuit-breaker, but the `halt_signals` field output to `data.json` never reflects this. The frontend reads `halt_signals` to show a "HALTED" banner — it will never appear even during a genuine risk event.

**Fix:**
```python
halt_signals = (trading_state == "high_risk") or MANUAL_HALT_SIGNALS
```

---

### 🟠 `recently_below_ma20` window starts at `i=2`, misses yesterday
**Lines 96–100**

```python
recently_below_ma20 = any(
    df.iloc[-i]["Close"] < df.iloc[-i]["MA20"]
    for i in range(2, min(11, len(df)))   # i=1 (yesterday) is never checked
    ...
)
```

`i=1` is yesterday's row. The range starts at `i=2` (day before yesterday). If a stock crossed below MA20 only yesterday, `recently_below_ma20` stays `False` and the accumulation zone (`is_accum`) will not trigger — the most time-critical signal is exactly the one that gets missed.

**Fix:** Change `range(2, ...)` to `range(1, ...)`.

---

### 🟠 MA60 silently falls back to MA20 when data < 60 days
**Line 42**

```python
df["MA60"] = close.rolling(60).mean() if len(df) >= 60 else df["MA20"]
```

When history is shorter than 60 days (possible early in a stock's life or with a 3-month data window near boundaries), MA60 equals MA20. The `ma_bullish` check then becomes `Close > MA20` twice — a much weaker condition. No warning is raised and no caller can distinguish between "MA60 calculated" and "MA60 = MA20 substitute". The 3-month `period="3mo"` fetch yields ~65 trading days, so this edge is reachable whenever market holidays reduce the count.

**Fix:** Set `df["MA60"] = np.nan` when data is insufficient and guard `ma_bullish` with a null check.

---

### 🟠 Redundant yfinance call when `sentiment_data` is provided but symbol missing
**Lines 145–149**

```python
else:
    s_dict = fetch_ticker_news_sentiment(symbol)  # fires a second API call
```

`analysis_engine.py` pre-fetches all symbol sentiment in step [4/7] and passes it as `sentiment_data`. If any symbol is missing from that dict (network timeout etc.), a second yfinance request is made inside the per-stock loop — already under the rate-limit pause. This doubles API load in degraded-network conditions.

**Fix:** Return an empty sentinel dict instead of re-fetching; log a warning so the issue is visible.

---

### 🟡 `up_days` comparison relies on positional alignment of two slices
**Lines 130–133**

```python
recent_5d = df.iloc[-recent_days:]
prev_5d   = df.iloc[-(recent_days+1):-1]
up_days   = int(sum(recent_5d['Close'].values > prev_5d['Close'].values))
```

`.values` strips index labels and compares element-by-element. If `df` ever has non-contiguous rows (after an inner merge with the index DF dropping a day), the two slices can be misaligned. `df['Close'].diff() > 0` achieves the same thing safely.

---

### 🟡 V-reversal priority silently hides coincident momentum signal
**Lines 210–215**

```python
if is_v_reversal and not has_bad_news:
    signal = "V型反转 ⚡"
    zone = "momentum"
elif is_momentum:
    ...
```

A stock can simultaneously satisfy V-reversal (`chg_pct > 3%, chg_5d < -5%`) and momentum (`breakout, ma_bullish`). V-reversal wins, but the two signals carry different narratives: V-reversal implies the stock was weak last week, momentum implies sustained trend. The user sees only the former with no indication of the latter.

**Fix:** Add a compound tag (e.g., `"V型反转+突破 ⚡▶"`) or at minimum a comment documenting the priority rationale.

---

## 2. `sector_analyzer.py`

### 🟠 Gold macro multiplier reuses the tech-growth coefficient
**Lines 65–67**

```python
elif "Gold" in sector_name:
    macro_bonus += y_trend * cfg["macro_bonus_tech_grow_multiplier"]  # = -25.0
```

Gold's sensitivity to interest rates operates via opportunity cost (rates rise → bonds more attractive → gold opportunity cost rises → gold falls). Tech/growth sensitivity operates via DCF duration (long-duration cash flows discounted harder). These are different magnitudes; empirically the gold sensitivity is roughly half that of long-duration growth equities. Using `-25.0` over-penalises gold during rate-hiking cycles.

**Fix:** Add `"macro_bonus_gold_multiplier": -10.0` to `STRATEGY_CONFIG` and reference it here.

---

### 🟠 Sentiment weight `w1` can conflate staleness with sector influence
**Lines 35–41**

```python
w1 = sum((s.get("news_freshness") or 0.0) * (s["turnover"] / total_news_turnover) ...)
w2 = 1.0 - w1
avg_sent = w1 * stock_sent + w2 * sector_sent
```

`w1` is the turnover-weighted average freshness of individual stock news. When all news is very fresh (`w1 ≈ 1.0`), sector sentiment (`w2 ≈ 0`) is completely ignored. When news is stale (`w1 ≈ 0`), sector sentiment dominates. This is reasonable in intent, but `w1` can be driven to near-zero by a single large-cap stock with old news, starving individual signals and over-weighting Waneye sector sentiment for the entire sector.

**Fix:** Consider a two-level blend: fixed 60/40 between stock and sector, with freshness decay applied only within the stock component.

---

## 3. `threat_assessor.py`

### 🟠 Risk penalty has no per-sector cap — score can be zeroed by repeated events
**Lines 67–72**

```python
penalty = 15 if impact == "high" else (8 if impact == "medium" else 3)
for s, conf in sec_dict.items():
    if conf == "high":
        sector_risk_penalties[s] += penalty   # no ceiling
```

Five high-impact events matching "Banking" accumulate 75 points of penalty. A banking sector with a heat score of 65 becomes 0 (clamped). This is disproportionate — the intent is to reduce the score, not to permanently black-out a sector based on news clustering.

**Fix:** Cap accumulated penalty per sector at `min(sector_risk_penalties[s], 40)`.

---

### 🟡 Warning message states threshold `>= 10.0` but code uses `>= 12.0`
**Line 154**

```python
warnings_list.append(f"... (威胁指数 {global_threat_score:.1f} >= 10.0)，...")
```

The actual threshold is `global_threat_score >= 12.0` (line 142). Users reading the warning will conclude the threshold is 10.0, which is wrong.

**Fix:** Replace the literal `10.0` with a reference to the actual threshold constant.

---

## 4. `strategy_config.py`

### 🟠 `NXT.AX` and `TNE.AX` listed in two sectors — sector assignment is non-deterministic
**Lines 103–110**

```python
"科技/软件 Technology": [..., "NXT.AX", "TNE.AX", ...],
"AI基建 AI Infra":      ["NXT.AX", ..., "TNE.AX", ...],
```

Both `analysis_engine.py` and both backtest modules build a `symbol_to_sector` dict by iterating `SECTORS`. Python dicts preserve insertion order (3.7+), so the last sector wins. Today that is "AI基建 AI Infra", but the order could change with any reordering of `SECTORS`. Any code that depends on `symbol_to_sector["NXT"]` (heat injection, benchmark mapping, alpha attribution) silently produces different results.

**Fix:** Each ticker should appear in exactly one canonical sector. NXT.AX → AI Infra; TNE.AX → Technology.

---

## 5. `backtest_portfolio.py`

### 🔴 `composite_score` scale makes `vol_ratio` and `rs_ratio_5d` irrelevant
**Lines 24–26**

```python
active_signals['composite_score'] = (
    active_signals['heat_score']    # range 0–100
    + active_signals['vol_ratio']   # range ~0.5–3
    + active_signals['rs_ratio_5d'] # range ~0.8–1.3
)
```

`heat_score` ranges from 0 to 100. `vol_ratio` and `rs_ratio_5d` contribute at most ~4 combined. The Top-N portfolio selection is effectively a pure `heat_score` sort — volume and relative-strength factors are noise. The ranking claims multi-factor scoring but delivers single-factor.

**Fix:** Normalize each factor to 0–1 (e.g., min-max within the daily signal set) before summing.

---

### 🟠 Portfolio `avg_alpha_executable` uses theoretical benchmark
**Lines 95–99**

```python
avg_bench = np.mean(bench_rets) if bench_rets else 0.0   # pulls bench_ret_Xd (close→close)
...
avg_alpha_exec = np.mean(net_exec_rets - np.array(date_bench_returns))  # exec − theoretical
```

`net_exec_rets` is `(Close[t+N] − Open[t+1]) / Open[t+1]` — the executable series. `date_bench_returns` uses `bench_ret_Xd` which is `(Close[t+N] − Close[t]) / Close[t]` — the theoretical series. Subtracting a theoretical benchmark from an executable return is inconsistent: it excludes the overnight gap cost from the stock but not from the benchmark, making alpha appear better than it is.

**Fix:** Pull `bench_ret_Xd_executable` into a separate list and use it when computing `avg_alpha_exec`.

---

## 6. `signal_audit_backtest.py` and `strategy_replay_backtest.py`

### 🟠 Cutoff window uses calendar days, not trading days — fallback tiers are opaque
**Both files, ~line 320/480**

```python
cutoff_date = max_date - pd.Timedelta(days=180)   # ~125 trading days
...
cutoff_date = max_date - pd.Timedelta(days=360)   # ~250 trading days
...
# final fallback: no time limit at all
```

The fallback from 180 to 360 to "all-time" is silent — neither the log nor the output JSON indicates which tier was used. If performance differs across tiers (as it typically does — older signals may reflect a different market regime), the headline statistics can shift without the user knowing the sample changed.

**Fix:** Include `cutoff_tier` (values: `"6mo"`, `"12mo"`, `"all_time"`) in the backtest output JSON.

---

### 🟠 Walk-forward replay injects `news_freshness=1.0` for all historical signals
**`strategy_replay_backtest.py` ~line 270**

```python
sentiment_data = {sym_ax: {
    "sentiment_value": s_val,
    "sentiment_source": "news",
    "news_freshness": 1.0     # hardcoded — ignores true age of the stored sentiment
}}
```

The live engine applies freshness decay: sentiment older than 3 days approaches 0. The replay does not — every historical sentiment record is treated as fresh. This causes `has_bad_news = True` more often in replay than it would have been live, artificially suppressing more buy signals and understating historical strategy performance.

**Fix:** Compute `news_freshness` as a function of the DB record's date vs. `signal_date`.

---

### 🟡 `"多头排列"` (watch zone) is included in the trigger-signal audit
**Both files, `is_trigger_signal` function**

```python
base_triggers = [..., '多头排列']
```

`"多头排列"` maps to `zone="watch"` — it is a passive trend observation, not a buy signal. Including it in the audit inflates sample size and biases win-rate upward (bullish-alignment observations tend to have mildly positive forward returns simply because they require Close > MA5 > MA10 > MA20, a market condition that already has upward momentum).

**Fix:** Separate the audit into "strong signals" (momentum + accumulation zones) and "watch signals" and report statistics independently.

---

## 7. `macro_fetcher.py`

### 🟡 Freshness is computed over all news; sentiment is computed over keyword-matching subset
**Lines 25–47**

```python
for item in news_list:
    sentiment_score = calculate_sentiment_score(title)
    if sentiment_score is not None:
        scores.append(sentiment_score)      # only keyword-matched items
    freshness_list.append(item_freshness)  # ALL items
```

If 10 articles are fetched but only 2 contain polarity keywords, the sentiment score is the average of 2 items while the freshness score is the average of all 10. If the 2 keyword-matched articles are old and the other 8 are new, freshness will read as high (recent) while the actual sentiment signal comes from stale data. The metrics are computed on different populations.

**Fix:** Only append `item_freshness` for rows that contribute to `scores`.

---

## 8. `attributionAnalyzer.js`

### 🔴 `marketBeta` is the sector index, not the broad market — Brinson decomposition is semantically wrong
**Lines 100–103**

```python
const marketBeta     = benchRet;       // bench_ret_Nd = sector benchmark (e.g. ^AXFJ)
const sectorRotation = sectorRet - benchRet;  // signal-subset avg − sector index
const stockAlpha     = ret - sectorRet;       // stock − signal-subset avg
```

Each stock's `bench_ret_Nd` is mapped from `SECTOR_META` (e.g., `^AXFJ` for banking, `^AXMJ` for mining). The comment and the UI label this as "Market Beta" but it is actually the sector-specific index. A proper Brinson-Hood-Beebower decomposition requires:
- Level 1: stock vs. broad market (^AORD) → market beta
- Level 2: sector index vs. broad market → sector rotation  
- Level 3: stock vs. sector index → stock alpha

Currently all three terms are present but measure different things from the above, making the attribution conceptually misleading.

**Fix (short-term):** Rename `marketBeta` to `sectorBenchmark` and `sectorRotation` to `signalSubsetVsSector` in the UI to accurately describe what is being measured. Long-term: emit a separate `market_ret_Nd` column using `^AORD` for all rows.

---

### 🔴 Multi-period forward returns are linearly cumulated — severe double-counting
**Lines 195–217**

```javascript
cumBeta   += dayBeta;    // 5-day forward return on Monday added to...
cumSector += daySector;  // ...5-day forward return on Tuesday (4 days overlap)
cumAlpha  += dayAlpha;
cumTotal  += dayTotal;
```

For 5D or 10D period selection, consecutive signal dates share overlapping holding windows. Summing them produces a cumulative total far larger than any achievable portfolio return. The chart labelled "Cumulative Attribution" misrepresents the data as though it were a compound equity curve.

**Fix:** For multi-period views, show rolling-average forward return by entry date, not cumulative sum. Reserve cumulative attribution charts for the 1D period only.

---

### 🟠 IR and t-stat are always computed on `alpha_executable` regardless of `returnType`
**Line 64**

```javascript
const alphaField = isExec ? (`alpha_${period}_executable` in firstLog ? ...) : `alpha_${period}`;
// BUT for IR:
const alphaValues = perTrade.map(t => t.alphaVal);  // alphaVal follows alphaField = always exec
```

When the user selects "Theoretical" return type, the summary stats switch to theoretical returns, but IR, t-stat, and skill verdict still compute from executable alpha. The inconsistency means "theoretical" mode understates or overstates statistical significance depending on the overnight gap premium.

**Fix:** Ensure `alphaVal` uses `alpha_${period}` (not executable) when `returnType === 'theoretical'`.

---

### 🟠 IR / t-stat treat overlapping and correlated signals as independent samples
**Lines 155–162**

```javascript
const ir    = stdAlpha > 0 ? round4(avgAlpha / stdAlpha) : 0;
const tStat = round4(ir * Math.sqrt(n));
```

`n` is the count of individual signal events. These are not i.i.d.: signals fired on the same day share market impact, signals on the same stock are autocorrelated, and 5D/10D windows overlap. `sqrt(n)` systematically overstates significance. With 200 signals, a weak IR of 0.2 produces `t_stat = 2.83`, which superficially looks statistically significant.

**Fix (short-term):** Rename `tStat` to `scaledIR` or add a note in the UI that `t_stat` does not account for signal correlation. Long-term: cluster by date and compute IR on daily averages (at minimum).

---

### 🟡 `sectorRet` in per-trade decomposition is the triggered-stock subset, not the sector index
**Lines 98–103**

The `sectorRetMap` is built from `sectorLogs`, which comes from `df_merged.groupby(['date','sector_name']).mean()` — i.e., the equal-weighted average of stocks that fired signals on that date in that sector. This is not the sector index return. So `stockAlpha = ret - sectorRet` measures how much better a stock performed versus *other triggered stocks in the same sector on the same day*, not versus the sector benchmark. The average of this quantity is structurally biased toward zero within any given day.

**Fix:** Emit a separate `sector_benchmark_ret_Nd` column (sourced from the actual sector index price data) and use that for the sector layer of the Brinson decomposition.

---

## Summary Table

| # | Severity | File | Issue |
|---|----------|------|-------|
| 1 | 🔴 | `stock_analyzer.py` | RSI uses simple MA not Wilder EWM |
| 2 | 🔴 | `analysis_engine.py` | `halt_signals` hardcoded False, circuit-breaker hidden |
| 3 | 🔴 | `attributionAnalyzer.js` | `marketBeta` is sector index, not market — Brinson semantics wrong |
| 4 | 🔴 | `attributionAnalyzer.js` | Multi-period cumulative chart double-counts overlapping windows |
| 5 | 🟠 | `stock_analyzer.py` | `recently_below_ma20` skips yesterday (range starts at i=2) |
| 6 | 🟠 | `stock_analyzer.py` | MA60 silently degrades to MA20 when data < 60 days |
| 7 | 🟠 | `stock_analyzer.py` | Redundant sentiment API call when symbol missing from pre-fetch |
| 8 | 🟠 | `sector_analyzer.py` | Gold macro multiplier reuses tech-growth coefficient (-25.0) |
| 9 | 🟠 | `sector_analyzer.py` | Sentiment blend weight driven by single large-cap staleness |
| 10 | 🟠 | `threat_assessor.py` | Risk penalty unbounded — sector can be zeroed by news clustering |
| 11 | 🟠 | `strategy_config.py` | NXT.AX / TNE.AX in two sectors, non-deterministic mapping |
| 12 | 🟠 | `backtest_portfolio.py` | `composite_score` dominated by `heat_score` (scale mismatch) |
| 13 | 🟠 | `backtest_portfolio.py` | `avg_alpha_executable` uses theoretical benchmark |
| 14 | 🟠 | Both backtests | Walk-forward replay hardcodes `news_freshness=1.0` |
| 15 | 🟠 | `attributionAnalyzer.js` | IR/t-stat always use executable alpha regardless of `returnType` |
| 16 | 🟠 | `attributionAnalyzer.js` | IR/t-stat ignore signal correlation and overlapping windows |
| 17 | 🟡 | `threat_assessor.py` | Warning message says threshold >= 10.0, code uses >= 12.0 |
| 18 | 🟡 | `signal_audit_backtest.py` | Fallback tier (6mo→12mo→all-time) not surfaced in output |
| 19 | 🟡 | `signal_audit_backtest.py` | `"多头排列"` (watch zone) inflates audit win-rate |
| 20 | 🟡 | `macro_fetcher.py` | Freshness computed over all news; sentiment over keyword subset only |
| 21 | 🟡 | `stock_analyzer.py` | `up_days` uses positional `.values` comparison (fragile after merge) |
| 22 | 🟡 | `stock_analyzer.py` | V-reversal priority silently hides coincident momentum signal |
| 23 | 🟡 | `attributionAnalyzer.js` | `sectorRet` is triggered-subset avg, not sector index benchmark |
