# ASX Screener - Adversarial Code Review

## Executive Summary

An exhaustive adversarial code review of the `algo_src/`, `src/utils/`, `src/components/`, and `api/` directories has revealed several critical issues spanning algorithmic discrepancies, data integrity vulnerabilities, look-ahead bias, and security concerns. A total of **6 CRITICAL**, **11 HIGH**, **11 MEDIUM**, and **6 LOW** severity issues were identified. 

The most pressing issues involve diverging logic between the Python quantitative engine and its JavaScript live replica, look-ahead bias in the backtester's return calculation for halted stocks, and survivorship bias across all historical testing.

---

## 🔴 CRITICAL Issues (6)

**1. RSI Calculation Discrepancy — Python vs. JS Seeding**
- **Python** (`stock_analyzer.py:47-50`): Uses `ewm(alpha=1/14, adjust=False)` which seeds the EMA from the very first value.
- **JS** (`stockAnalyzer.js:168-212`): Seeds Wilder's smoothing using a Simple Moving Average (SMA) of the first `period` deltas.
- **Impact**: Mathematically diverged RSI values for the first 30+ bars. For newer/less liquid stocks, RSI can differ by 2-5 points, directly affecting Overbought/Oversold thresholds (RSI > 75).

**2. Breakout Calculation Discrepancy — Divergent Margins**
- **Python** (`stock_analyzer.py:92-93`): `breakout = latest["Close"] > high_20`
- **JS** (`stockAnalyzer.js:445-446`): Requires `latest.Close > high_20 * (1 + 0.005)` (0.5% margin) AND `vol_ratio > 1.0`.
- **Impact**: Material signal divergence. Stocks exactly at breakout levels will trigger "Momentum" in Python but remain on "Watch" in JS.

**3. `has_bad_news` Freshness Logic Missing in JS**
- **Python** (`stock_analyzer.py:179`): Requires news freshness (`news_freshness > 0.3`).
- **JS** (`stockAnalyzer.js:519`): Ignores freshness (`sentiment_val < cfg.sentiment_bad_threshold`).
- **Impact**: False signal downgrades in the JS Live Analyzer based on stale bad news that Python correctly ignores.

**4. Division-by-Zero in Sector Trends (`sector_analyzer.py:156, 167, 220`)**
- Base values for normalisation (`benchmark_history[0]`) do not protect against `0.0`. 
- **Impact**: A single bad data point (e.g., halted stock at 0) will cause a `ZeroDivisionError` or propagate `inf`/`NaN`, crashing the trend engine.

**5. Backtester Equity Curve Double-Counts Returns (`backtest_portfolio.py:132-135`)**
- The equity curve compounds overlapping multi-day returns (e.g., 5d, 10d returns) day-by-day. 
- **Impact**: A 10-day return realized over Days 1-11 is compounded again on Day 2 if another signal fires, overstating true returns mathematically.

**6. No Delisted Stock Handling (Cross-file Survivorship Bias)**
- The system only fetches currently active tickers (`SECTORS`).
- **Impact**: Stocks that went to zero during the backtest period are completely ignored. Pure survivorship bias inflates historical performance.

---

## 🟠 HIGH Issues (11)

**7. Volume Average Off-By-One Shift (`stock_analyzer.py` vs `stockAnalyzer.js`)**
- Python's `recently_below_ma20` check skips "today" (`range(2, min(11, len(df)))`), while JS includes today (`N-1`). This causes a 1-day detection window shift.

**8. `lows_rising` Comparison Index Difference (`stock_analyzer.py` vs `stockAnalyzer.js`)**
- Python compares today's low to index `-5`. JS compares to `N-6`. Off-by-one error.

**9. Open CORS Wildcard on Yahoo API Proxy (`api/yahoo.js:4`)**
- Sets `Access-Control-Allow-Origin: '*'`. Can be abused as an open relay for scraping Yahoo Finance, risking IP bans.

**10. Yahoo API Proxy Lacks Rate Limiting (`api/yahoo.js:16`)**
- No validation on `period`/`interval` parameters and no rate limiting.

**11. Walk-Forward Replay Freshness Uses Calendar Days (`strategy_replay_backtest.py:218-229`)**
- Sentiment freshness decay counts weekends. A Friday sentiment looks 2 days older by Monday.
- **Impact**: Replay produces different freshness decay than live production, defeating the purpose of walk-forward validation.

**12. Backtest Loader Full Table Scan (`backtest_loader.py:14`)**
- Loads the entire `daily_prices` table unconditionally, ignoring `start_date` and `end_date` parameters.

**13. Mock Data is Independent Random Walks (`backtest_mock.py:27-46`)**
- Mock price data has no correlation structure.
- **Impact**: Completely uninformative for sector rotation signals.

**14. Forward-Fill Creates Phantom Trading Days (`signal_audit_backtest.py:108-112`)**
- `close_pivot.reindex(full_dates).ffill()` creates price points for non-trading days (halts/holidays), artificially smoothing volatility and missing gap-down risk.

**15. Flat Transaction Cost Model Ignores Slippage (`signal_audit_backtest.py:352`)**
- Subtraction of 0.4% from all holding periods ignores the much higher market impact slippage inherent in ASX small caps.

**16. Threat Assessor Global Threat Score Cap (`threat_assessor.py:137`)**
- `global_threat_score` mathematically maxes out at ~11.5, but the `high_risk` threshold is `>= 12.0`. The threat score can NEVER trigger a `high_risk` state.

**17. Sector Substring Matching Causes False Positives (`threat_assessor.py:54-58`)**
- Splits sector names on spaces. The "Gold" sector will match any headline with the word "gold", penalising it for unrelated news.

---

## 🟡 MEDIUM Issues (11)

**18. Sentiment API Inconsistency (`macro_fetcher.py:319-320, 372`)**
- Empty string returns `0.0`, but non-empty with no matches returns `None`. Missing data is treated as neutral, hiding API failures.

**19. Wyckoff MACD Local Min/Max is Noise-Sensitive (`wyckoffAnalyzer.js:910-911`)**
- Uses adjacent bar comparison for divergence detection instead of proper swing points.

**20. `Math.max(...array)` Stack Overflow Risk (`wyckoffAnalyzer.js:140`)**
- Vulnerable to maximum call stack size exceeded if `dfHighs` is very large.

**21. NaN MA60 Silently Blocks Signals (`stock_analyzer.py:42`)**
- When `len(df) < 60`, MA60 is `NaN`, meaning `latest["Close"] > latest["MA60"]` evaluates to `False`, silently blocking `ma_bullish` signals.

**22. Missing `round` Polyfill (`BacktestView.jsx:134`)**
- Uses `round(win_rate, 2)`, which does not exist natively in JS, risking a `ReferenceError`.

**23. `stack()` Asymmetric Index Alignment (`signal_audit_backtest.py:131-141`)**
- `stack()` drops NaNs by default. Concatting multiple metrics on `axis=1` can silently misalign or drop rows.

**24. Missing Data Filled with 1.0 (`signal_audit_backtest.py:235-238`)**
- Missing `vol_ratio` and `rs_ratio` filled with `1.0` (neutral), disguising low-quality data.

**25. Macro Data Omitted in Replay (`strategy_replay_backtest.py:268`)**
- Replay excludes macro data adjustments, causing systematic signal divergence from live production.

**26. `vol_percentile` Rank Tie-Breaking (`stockAnalyzer.js:462-474`)**
- Custom rank implementation handles ties differently than Pandas `method='average'`, occasionally pushing borderline values over the 0.70 threshold.

**27. AI Insight Generator Bear Logic Missing (`stock_analyzer.py:359`)**
- JS includes `bear_zone` logic for insights, Python does not. Produces different commentary.

**28. `manual_halt` is Unprotected (`threat_assessor.py:4`)**
- An unprotected boolean toggle with no audit trail or authentication.

---

## 🟢 LOW Issues (6)

**29.** `TakeoffRadar.jsx:309`: TradingView URL assumes `ASX-${ticker}` format, breaking non-ASX symbols.
**30.** Duplicated helper functions (`getRollingMean`, `getATR`) across multiple JS files.
**31.** CORS proxy chain in `LiveAnalyzer.jsx` relies on brittle third-party public proxies.
**32.** `translateInsight` (`stockAnalyzer.js`) uses sequential `.replace()` calls susceptible to double-replacement.
**33.** Chart history slicing uses `.slice(-30)` which may fail gracefully but unexpectedly for indices < 30.
**34.** Suppressed Pandas warnings in backtest scripts hide potential dtype mismatches.
