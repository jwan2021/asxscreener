/**
 * Wyckoff Methodology Stock Analyzer
 * Analyzes stock price and volume history to determine the Wyckoff phase and identify key events.
 */

// Helper to calculate rolling average
function getRollingMean(arr, period) {
  const result = new Array(arr.length).fill(null);
  for (let i = period - 1; i < arr.length; i++) {
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += arr[i - j];
    }
    result[i] = sum / period;
  }
  return result;
}

// Helper to calculate rolling ATR
function getATR(highs, lows, closes, period = 14) {
  const tr = new Array(closes.length).fill(0);
  tr[0] = highs[0] - lows[0];
  for (let i = 1; i < closes.length; i++) {
    const tr1 = highs[i] - lows[i];
    const tr2 = Math.abs(highs[i] - closes[i - 1]);
    const tr3 = Math.abs(lows[i] - closes[i - 1]);
    tr[i] = Math.max(tr1, tr2, tr3);
  }
  return getRollingMean(tr, period);
}

// Helper to calculate RSI (Wilder's Exponential Smoothing)
function getRSI(prices, period = 14) {
  const rsi = new Array(prices.length).fill(null);
  if (prices.length < period + 1) return rsi;

  const deltas = [];
  for (let i = 1; i < prices.length; i++) {
    deltas.push(prices[i] - prices[i - 1]);
  }

  let avgGain = 0;
  let avgLoss = 0;
  for (let j = 0; j < period; j++) {
    const d = deltas[j];
    if (d > 0) avgGain += d;
    else avgLoss -= d;
  }
  avgGain /= period;
  avgLoss /= period;

  if (avgLoss === 0) {
    rsi[period] = 100;
  } else {
    const rs = avgGain / avgLoss;
    rsi[period] = 100 - (100 / (1 + rs));
  }

  for (let i = period + 1; i < prices.length; i++) {
    const d = deltas[i - 1];
    const currentGain = d > 0 ? d : 0;
    const currentLoss = d < 0 ? -d : 0;

    avgGain = (avgGain * (period - 1) + currentGain) / period;
    avgLoss = (avgLoss * (period - 1) + currentLoss) / period;

    if (avgLoss === 0) {
      rsi[i] = 100;
    } else {
      const rs = avgGain / avgLoss;
      rsi[i] = 100 - (100 / (1 + rs));
    }
  }
  return rsi;
}

/**
 * Analyzes the price and volume data using Richard Wyckoff's methodology.
 * @param {string} symbol - Stock symbol
 * @param {object} stockChart - Yahoo Finance Chart result
 * @param {object} indexChart - Yahoo Finance Chart result for ^AORD or ^AXJO
 * @param {number} sensitivity - User sensitivity slider value (0.1 to 1.0, default 0.3 is conservative)
 */
export function analyzeWyckoff(symbol, stockChart, indexChart = null, sensitivity = 0.3) {
  try {
    const minRequiredDays = 40;
    if (!stockChart || !stockChart.timestamp || stockChart.timestamp.length < minRequiredDays) {
      return { error: `Insufficient data points (Need at least ${minRequiredDays} days)` };
    }

    const timestamps = stockChart.timestamp;
    const closes = stockChart.indicators.quote[0].close;
    const volumes = stockChart.indicators.quote[0].volume;
    const highs = stockChart.indicators.quote[0].high;
    const lows = stockChart.indicators.quote[0].low;
    const opens = stockChart.indicators.quote[0].open;

    // 1. Clean null values
    const df = [];
    for (let i = 0; i < timestamps.length; i++) {
      if (
        closes[i] !== null && closes[i] !== undefined &&
        volumes[i] !== null && volumes[i] !== undefined &&
        highs[i] !== null && highs[i] !== undefined &&
        lows[i] !== null && lows[i] !== undefined
      ) {
        df.push({
          timestamp: timestamps[i],
          Close: closes[i],
          High: highs[i],
          Low: lows[i],
          Open: opens[i] || closes[i],
          Volume: volumes[i]
        });
      }
    }

    const N = df.length;
    if (N < minRequiredDays) {
      return { error: `Insufficient clean data points (Need at least ${minRequiredDays} days)` };
    }

    const dfCloses = df.map(x => x.Close);
    const dfHighs = df.map(x => x.High);
    const dfLows = df.map(x => x.Low);
    const dfVolumes = df.map(x => x.Volume);

    // 2. Technical overlays
    const ma20 = getRollingMean(dfCloses, 20);
    const ma60 = N >= 60 ? getRollingMean(dfCloses, 60) : getRollingMean(dfCloses, 20);
    const ma120 = N >= 120 ? getRollingMean(dfCloses, 120) : ma60;

    const atr = getATR(dfHighs, dfLows, dfCloses, 14);
    const rsi = getRSI(dfCloses, 14);
    const avgVol20 = getRollingMean(dfVolumes, 20);

    // Full-range price position: immune to MA convergence issues
    // A stock at multi-month lows will have pricePosition near 0;
    // a stock at multi-month highs will have pricePosition near 1.
    const yearHigh = Math.max(...dfHighs);
    const yearLow = Math.min(...dfLows);
    const yearRange = yearHigh - yearLow || 1;

    // Sensitivity-based modifiers
    // sensitivity range: 0.1 (extremely conservative/strict) to 1.0 (extremely aggressive/easy to trigger)
    // Default is 0.3 (conservative)
    // We scale volume & spread multiplier thresholds based on sensitivity.
    // Higher sensitivity = smaller multipliers (triggers events more easily).
    const sensFactor = 1.5 - sensitivity; // 0.3 -> 1.2, 0.8 -> 0.7, 0.1 -> 1.4

    // Pre-compute MA5 and MA10 once (Fix #10: avoid O(N²) in chart_history)
    const ma5 = getRollingMean(dfCloses, 5);
    const ma10 = getRollingMean(dfCloses, 10);

    // 3. Scan for Wyckoff events across history
    const events = [];
    
    // Support and Resistance tracking
    let supportLevels = [];
    let resistanceLevels = [];

    // Trading Range (TR) boundaries built from structural events
    // These are updated as SC/BC/AR/ST events are detected
    let trSupport = null;  // TR bottom: set by SC low, refined by ST
    let trResistance = null; // TR top: set by BC high or AR high

    // Temporary storage for climax anchors to verify Secondary Tests (ST)
    let lastSC = null; // { index, price, date }
    let lastBC = null; // { index, price, date }

    // SOS/SOW cooldown tracking (Fix #5: dedup)
    let lastSOSIndex = -Infinity;
    let lastSOWIndex = -Infinity;
    const SOS_SOW_COOLDOWN = 5; // minimum bars between SOS/SOW signals

    // Expiry distance for SC/BC anchors (Fix #12)
    const CLIMAX_EXPIRY_BARS = 60;

    for (let i = 20; i < N; i++) {
      const dateStr = new Date(df[i].timestamp * 1000).toISOString().split('T')[0];
      const close = dfCloses[i];
      const open = df[i].Open;
      const high = dfHighs[i];
      const low = dfLows[i];
      const volume = dfVolumes[i];
      const curAtr = atr[i] || (close * 0.02);
      const curAvgVol = avgVol20[i] || volume;
      const volRatio = volume / curAvgVol;
      const dailySpread = high - low;
      
      // Determine daily move direction
      const isDownDay = close < dfCloses[i - 1];
      const isUpDay = close > dfCloses[i - 1];

      // Volume threshold for climax and breakouts
      const climaxVolThresh = 2.0 * sensFactor;
      const standardVolThresh = 1.2 * sensFactor;
      const breakoutVolThresh = 1.4 * sensFactor;

      // Fix #12: Expire stale SC/BC anchors
      if (lastSC && i - lastSC.index > CLIMAX_EXPIRY_BARS) lastSC = null;
      if (lastBC && i - lastBC.index > CLIMAX_EXPIRY_BARS) lastBC = null;

      // Tail ratio calculations for SC/BC detection (must be before the if-else chain)
      const lowerTailRatio = dailySpread > 0 ? (close - low) / dailySpread : 0;
      const upperTailRatio = dailySpread > 0 ? (high - close) / dailySpread : 0;

      // Price position in yearly range for structural validation
      const climaxPricePos = (close - yearLow) / yearRange;

      // Event A: Selling Climax (SC)
      // SC must occur in the lower half of the yearly range (pricePos < 0.50)
      // A "selling climax" at the top of a range is nonsensical per Wyckoff theory
      if (
        isDownDay &&
        volRatio > climaxVolThresh &&
        dailySpread > 1.5 * sensFactor * curAtr &&
        lowerTailRatio > 0.4 && // close must recover at least 40% off the low
        close < ma20[i] &&
        climaxPricePos < 0.50   // must be in the lower half of the range
      ) {
        events.push({
          index: i,
          event: 'SC',
          label_zh: '卖出高潮 (SC)',
          label_en: 'Selling Climax (SC)',
          date: dateStr,
          price: low,
          confidence: Math.min(0.95, 0.5 + (volRatio / 5) * 0.3 + lowerTailRatio * 0.15)
        });
        lastSC = { index: i, price: low, date: dateStr };
        supportLevels.push({ price: low, strength: 3, index: i });
        trSupport = low; // Establish TR bottom
      }

      // Event B: Buying Climax (BC)
      // BC must occur in the upper half of the yearly range (pricePos > 0.50)
      // A "buying climax" at the bottom of a range is nonsensical per Wyckoff theory
      else if (
        isUpDay &&
        volRatio > climaxVolThresh &&
        dailySpread > 1.5 * sensFactor * curAtr &&
        upperTailRatio > 0.4 && // close must be rejected at least 40% from the high
        close > ma20[i] &&
        climaxPricePos > 0.50   // must be in the upper half of the range
      ) {
        events.push({
          index: i,
          event: 'BC',
          label_zh: '买入高潮 (BC)',
          label_en: 'Buying Climax (BC)',
          date: dateStr,
          price: high,
          confidence: Math.min(0.95, 0.5 + (volRatio / 5) * 0.3 + upperTailRatio * 0.15)
        });
        lastBC = { index: i, price: high, date: dateStr };
        resistanceLevels.push({ price: high, strength: 3, index: i });
        trResistance = high; // Establish TR top
      }

      // Event C: Automatic Rally (AR) / Automatic Reaction (AR)
      // Fix #6: Use retrospective confirmation — mark AR at the end of the window
      // by looking back to find the peak/trough, instead of trying to mark on the fly
      // Fix: Use range check instead of exact i===index+8 so AR is detected
      // even when SC/BC occurs near the data end (last 8 bars)
      if (lastSC && !events.find(e => e.event === 'AR' && e.index > lastSC.index)) {
        const arWindowEnd = Math.min(lastSC.index + 8, N - 1);
        const minBarsNeeded = 3; // need at least 3 bars after SC to identify AR
        if (i === arWindowEnd && arWindowEnd >= lastSC.index + minBarsNeeded) {
          const windowHighs = dfHighs.slice(lastSC.index + 1, arWindowEnd + 1);
          const arHigh = Math.max(...windowHighs);
          const arHighLocalIdx = windowHighs.indexOf(arHigh);
          const arIdx = lastSC.index + 1 + arHighLocalIdx;
          const arDateStr = new Date(df[arIdx].timestamp * 1000).toISOString().split('T')[0];
          
          if (arHigh > lastSC.price) {
            events.push({
              index: arIdx,
              event: 'AR',
              label_zh: '自动反弹 (AR)',
              label_en: 'Automatic Rally (AR)',
              date: arDateStr,
              price: arHigh,
              confidence: 0.75
            });
            resistanceLevels.push({ price: arHigh, strength: 2, index: arIdx });
            // AR high establishes/refines TR top for accumulation
            if (!trResistance || arHigh > trResistance) {
              trResistance = arHigh;
            }
          }
        }
      }
      
      if (lastBC && !events.find(e => e.event === 'AR_Reaction' && e.index > lastBC.index)) {
        const arWindowEnd = Math.min(lastBC.index + 8, N - 1);
        const minBarsNeeded = 3;
        if (i === arWindowEnd && arWindowEnd >= lastBC.index + minBarsNeeded) {
          const windowLows = dfLows.slice(lastBC.index + 1, arWindowEnd + 1);
          const arLow = Math.min(...windowLows);
          const arLowLocalIdx = windowLows.indexOf(arLow);
          const arIdx = lastBC.index + 1 + arLowLocalIdx;
          const arDateStr = new Date(df[arIdx].timestamp * 1000).toISOString().split('T')[0];
          
          if (arLow < lastBC.price) {
            events.push({
              index: arIdx,
              event: 'AR_Reaction',
              label_zh: '自动回落 (AR)',
              label_en: 'Automatic Reaction (AR)',
              date: arDateStr,
              price: arLow,
              confidence: 0.75
            });
            supportLevels.push({ price: arLow, strength: 2, index: arIdx });
            // AR low establishes/refines TR bottom for distribution
            if (!trSupport || arLow < trSupport) {
              trSupport = arLow;
            }
          }
        }
      }

      // Event D: Secondary Test (ST)
      // Fix #11: Widened base tolerance from 0.035 to 0.05 for small-cap volatility
      if (lastSC && i > lastSC.index + 5 && i <= lastSC.index + 30) {
        const stTolerance = 0.05 * (1.5 - sensFactor); // wider base, sens-adjusted
        const isNearScLow = Math.abs(low - lastSC.price) / lastSC.price < stTolerance;
        const isLowVol = volRatio < standardVolThresh;
        const noPriorST = !events.some(e => e.event === 'ST' && e.index > lastSC.index && e.index < i);
        if (isNearScLow && isLowVol && noPriorST) {
          events.push({
            index: i,
            event: 'ST',
            label_zh: '二次测试 (ST)',
            label_en: 'Secondary Test (ST)',
            date: dateStr,
            price: low,
            confidence: 0.7
          });
          // ST refines TR support — use the higher of ST low vs SC low as stronger support
          if (trSupport !== null && low >= trSupport) {
            trSupport = low; // Higher low on ST = stronger support confirmation
          }
        }
      }
      
      if (lastBC && i > lastBC.index + 5 && i <= lastBC.index + 30) {
        const stTolerance = 0.05 * (1.5 - sensFactor);
        const isNearBcHigh = Math.abs(high - lastBC.price) / lastBC.price < stTolerance;
        const isLowVol = volRatio < standardVolThresh;
        const noPriorST = !events.some(e => e.event === 'ST_Dist' && e.index > lastBC.index && e.index < i);
        if (isNearBcHigh && isLowVol && noPriorST) {
          events.push({
            index: i,
            event: 'ST_Dist',
            label_zh: '二次测试 (ST)',
            label_en: 'Secondary Test (ST)',
            date: dateStr,
            price: high,
            confidence: 0.7
          });
          // ST refines TR resistance — use the lower of ST high vs BC high
          if (trResistance !== null && high <= trResistance) {
            trResistance = high;
          }
        }
      }

      // STRUCTURAL CHECK: Spring is an accumulation event — price must be in a DEPRESSED range.
      // Use absolute price position in full data range (immune to MA convergence).
      // A stock in the top 65% of its range should not generate Springs.
      // Fix: Spring requires prior SC or established TR support (trSupport !== null)
      // to ensure we are in an accumulation context, not a random dip.
      if (i > 30 && trSupport !== null) {
        const pricePos = (close - yearLow) / yearRange;
        if (pricePos < 0.65) {
          const activeSupport = trSupport;
          
          // Spring: price briefly breaks below TR support but closes back above it
          const brokeSupport = low < activeSupport;
          const penetrationDepth = activeSupport > 0 ? (activeSupport - low) / activeSupport : 0;
          const maxPenetration = 0.03 * (1.5 - sensFactor); // max 3% below support (scaled by sensitivity)
          const recoveredQuickly = close > activeSupport && penetrationDepth < maxPenetration;
          if (brokeSupport && recoveredQuickly && close > open && volRatio > 0.8) {
            const isNotMarkdown = ma20[i] > ma60[i] || close > ma20[i];
            if (isNotMarkdown) {
              events.push({
                index: i,
                event: 'Spring',
                label_zh: '弹簧效应 (Spring)',
                label_en: 'Spring / Shakeout',
                date: dateStr,
                price: low,
                confidence: Math.min(0.95, 0.75 + (1 - penetrationDepth / maxPenetration) * 0.15)
              });
              supportLevels.push({ price: low, strength: 4, index: i });
            }
          }
        }
      }

      // STRUCTURAL CHECK: UTAD is a distribution event — price must be in an ELEVATED range.
      // Use absolute price position in full data range (immune to MA convergence).
      // A stock in the bottom 35% of its range should NEVER get UTAD.
      if (i > 30) {
        const pricePos = (close - yearLow) / yearRange;
        if (pricePos > 0.35) {
          // Prefer TR resistance established by BC/AR events; fall back to rolling max only if no TR
          const activeResistance = trResistance !== null ? trResistance : Math.max(...dfHighs.slice(i - 30, i));
          
          // UTAD: price briefly breaks above TR resistance but closes back below it
          const brokeResistance = high > activeResistance;
          const penetrationDepth = activeResistance > 0 ? (high - activeResistance) / activeResistance : 0;
          const maxPenetration = 0.03 * (1.5 - sensFactor); // max 3% above resistance (scaled by sensitivity)
          const rejectedQuickly = close < activeResistance && penetrationDepth < maxPenetration;
          if (brokeResistance && rejectedQuickly && close < open) {
            // In a strong uptrend, minor rejections are normal and not UTAD.
            const isStrongUptrend = ma20[i] > ma60[i] && ma60[i] > ma120[i];
            if (!isStrongUptrend || volRatio > 1.3 || (open - close) > 0.02 * close) {
              events.push({
                index: i,
                event: 'UTAD',
                label_zh: '上轨假突破 (UTAD)',
                label_en: 'Upthrust (UT/UTAD)',
                date: dateStr,
                price: high,
                confidence: Math.min(0.95, 0.75 + (1 - penetrationDepth / maxPenetration) * 0.15)
              });
              resistanceLevels.push({ price: high, strength: 4, index: i });
            }
          }
        }
      }

      // Event G: SOS
      // Fix #5: Add cooldown dedup + phase-appropriateness check
      // SOS should only fire in accumulation-like conditions, not during clear distribution
      if (i > 25 && i - lastSOSIndex >= SOS_SOW_COOLDOWN) {
        const prevHighs = dfHighs.slice(i - 20, i);
        const localResistance = Math.max(...prevHighs);
        // Phase-appropriateness: SOS should NOT fire when MAs show clear bearish alignment
        const isBearishContext = ma20[i] !== null && ma60[i] !== null && ma20[i] < ma60[i] && close < ma20[i];
        if (close > localResistance && volRatio > breakoutVolThresh && close > open && !isBearishContext) {
          events.push({
            index: i,
            event: 'SOS',
            label_zh: '强势信号 (SOS)',
            label_en: 'Sign of Strength (SOS)',
            date: dateStr,
            price: close,
            confidence: 0.8
          });
          lastSOSIndex = i;
        }
      }

      // Event H: SOW
      // Fix #5: Add cooldown dedup + phase-appropriateness check
      // SOW should only fire in distribution-like conditions, not during clear accumulation
      if (i > 25 && i - lastSOWIndex >= SOS_SOW_COOLDOWN) {
        const prevLows = dfLows.slice(i - 20, i);
        const localSupport = Math.min(...prevLows);
        // Phase-appropriateness: SOW should NOT fire when MAs show clear bullish alignment
        const isBullishContext = ma20[i] !== null && ma60[i] !== null && ma20[i] > ma60[i] && close > ma20[i];
        if (close < localSupport && volRatio > breakoutVolThresh && close < open && !isBullishContext) {
          events.push({
            index: i,
            event: 'SOW',
            label_zh: '弱势信号 (SOW)',
            label_en: 'Sign of Weakness (SOW)',
            date: dateStr,
            price: close,
            confidence: 0.8
          });
          lastSOWIndex = i;
        }
      }
    }

    // 4. Calculate final Support & Resistance lines
    // Fix #7: Add recency weighting — recent levels matter more than old ones
    let finalSupport = null;
    let finalResistance = null;

    if (supportLevels.length > 0) {
      // Score = strength * recency_factor (levels within last 40 bars get full weight)
      const scoredSupports = supportLevels.map(s => {
        const age = N - s.index;
        const recencyWeight = age <= 40 ? 1.0 : Math.max(0.3, 1.0 - (age - 40) / 200);
        return { ...s, score: s.strength * recencyWeight };
      });
      scoredSupports.sort((a, b) => b.score - a.score);
      finalSupport = parseFloat(scoredSupports[0].price.toFixed(2));
    } else {
      finalSupport = parseFloat(Math.min(...dfLows.slice(-60)).toFixed(2));
    }

    if (resistanceLevels.length > 0) {
      const scoredResistances = resistanceLevels.map(r => {
        const age = N - r.index;
        const recencyWeight = age <= 40 ? 1.0 : Math.max(0.3, 1.0 - (age - 40) / 200);
        return { ...r, score: r.strength * recencyWeight };
      });
      scoredResistances.sort((a, b) => b.score - a.score);
      finalResistance = parseFloat(scoredResistances[0].price.toFixed(2));
    } else {
      finalResistance = parseFloat(Math.max(...dfHighs.slice(-60)).toFixed(2));
    }

    // Fix #7: Use ATR-based minimum gap instead of hardcoded 10%
    const latestAtr = atr[N - 1] || (dfCloses[N - 1] * 0.02);
    if (finalSupport >= finalResistance) {
      finalSupport = parseFloat((finalResistance - 2 * latestAtr).toFixed(2));
    }

    // 5. Effort vs Result (EVR) analysis for the latest 10 days
    let evrStatus = 'neutral';
    let evrLabelZh = '量价均衡';
    let evrLabelEn = 'Effort-Result Balanced';
    let evrDetailZh = '最近量价关系表现平稳，符合市场常态。';
    let evrDetailEn = 'Recent price actions match volume changes, indicating market equilibrium.';

    // Fix #8: EVR analysis — use ATR-relative spread instead of fixed 0.5% threshold
    const evrLookback = Math.min(10, N - 1);
    let risingVolCount = 0;
    let flatPriceCount = 0;
    let highEffortLowResultCount = 0; // volume up but price spread is small relative to ATR

    for (let j = N - evrLookback; j < N; j++) {
      const prevC = dfCloses[j - 1];
      const curC = dfCloses[j];
      const curV = dfVolumes[j];
      const curAvgV = avgVol20[j] || curV;
      const curDayAtr = atr[j] || (curC * 0.02);
      
      const volAboveAvg = curV > curAvgV * 1.1;
      // Use ATR-relative price movement instead of fixed percentage
      const priceMove = Math.abs(curC - prevC);
      const priceConsolidation = priceMove < curDayAtr * 0.3; // moved less than 30% of ATR
      
      if (volAboveAvg) {
        risingVolCount++;
        if (priceConsolidation) {
          flatPriceCount++;
          highEffortLowResultCount++;
        }
      }
    }

    if (risingVolCount >= 3 && flatPriceCount >= 2) {
      const currentPrice = dfCloses[N - 1];
      const distFromSupport = (currentPrice - finalSupport) / finalSupport;
      const distFromResistance = (finalResistance - currentPrice) / currentPrice;

      if (distFromSupport < distFromResistance) {
        evrStatus = 'bullish_divergence';
        evrLabelZh = '有量无跌 (底部吸筹)';
        evrLabelEn = 'Effort without Fall (Accumulation)';
        evrDetailZh = '最近成交量显著放大但价格拒绝下跌，显示买盘在支撑位附近积极吸收卖压。';
        evrDetailEn = 'Volume increased significantly while price held support, indicating institutional absorption.';
      } else {
        evrStatus = 'bearish_divergence';
        evrLabelZh = '放量滞涨 (高位派发)';
        evrLabelEn = 'Effort without Rise (Distribution)';
        evrDetailZh = '最近成交量显著放大但价格拒绝上涨，显示高位存在强烈的机构抛压（货源派发）。';
        evrDetailEn = 'Volume spiked but price failed to gain ground, indicating strong supply or institutional selling.';
      }
    } else if (dfCloses[N - 1] > dfCloses[N - 5] && avgVol20[N - 1] < avgVol20[N - 5] * 0.8) {
      evrStatus = 'bearish_divergence_no_demand';
      evrLabelZh = '无量上涨 (多头力竭)';
      evrLabelEn = 'No Volume Rally (Lack of Demand)';
      evrDetailZh = '价格虽有反弹，但成交量持续缩减，说明买盘意愿薄弱，属于缺乏买方需求的虚假上涨。';
      evrDetailEn = 'Price drifted upward on declining volume, showing lack of demand and buying exhaustion.';
    } else if (dfCloses[N - 1] < dfCloses[N - 5] && avgVol20[N - 1] < avgVol20[N - 5] * 0.8) {
      evrStatus = 'bullish_consolidation_no_supply';
      evrLabelZh = '无量回调 (抛压枯竭)';
      evrLabelEn = 'Low Volume Pullback (No Supply)';
      evrDetailZh = '近期股价小幅回调但成交量大幅萎缩，表明市场浮动筹码较少，卖方抛压基本枯竭。';
      evrDetailEn = 'Price pulled back on light volume, demonstrating lack of supply and dry selling pressure.';
    }

    // 6. Phase Classification
    let phase = 'neutral';
    let confidence = 0.5;

    const currentPrice = dfCloses[N - 1];
    const currentMA20 = ma20[N - 1];
    const currentMA60 = ma60[N - 1];
    const currentMA120 = ma120[N - 1];

    const recentEvents = events.filter(e => e.index >= N - 40);
    const hasRecentSOS = recentEvents.some(e => e.event === 'SOS');
    const hasRecentSOW = recentEvents.some(e => e.event === 'SOW');
    const hasRecentSpring = recentEvents.some(e => e.event === 'Spring');
    const hasRecentUTAD = recentEvents.some(e => e.event === 'UTAD');
    const hasRecentSC = recentEvents.some(e => e.event === 'SC');
    const hasRecentBC = recentEvents.some(e => e.event === 'BC');

    // Fix #9: Normalize MA120 slope as percentage change, guard against NaN/null
    const ma120Ref = N >= 160 ? ma120[N - 40] : (N >= 130 ? ma120[N - 10] : null);
    let ma120Slope = 0;
        if (currentMA120 !== null && ma120Ref !== null && ma120Ref > 0) {
      ma120Slope = (currentMA120 - ma120Ref) / ma120Ref; // normalized percentage
    }

    const currentPricePosition = (currentPrice - yearLow) / yearRange;
    // Check for SOW failure to recover (Fix SOW lag/breakout confirmation)
    // If a SOW occurred in the last 5 days, and price failed to reclaim 50% of that SOW drop day's high-low range,
    // it signals a true breakdown rather than a temporary shakeout.
    let hasFailedSOWRecovery = false;
    let sowFailPrice = 0;
    const recentSowEvent = events.slice().reverse().find(e => e.event === 'SOW' && e.index >= N - 5);
    if (recentSowEvent) {
      const sowIdx = recentSowEvent.index;
      const sowHigh = dfHighs[sowIdx];
      const sowLow = dfLows[sowIdx];
      const reclaimThreshold = sowLow + (sowHigh - sowLow) * 0.5; // 50% reclaim
      if (currentPrice < reclaimThreshold) {
        hasFailedSOWRecovery = true;
        sowFailPrice = reclaimThreshold;
      }
    }

    const isDepressedRange = currentPricePosition < 0.40;
    const isElevatedRange = currentPricePosition > 0.60;

    // A broader check for markup (uptrend) and markdown (downtrend)
    const isUptrend = currentMA60 !== null && currentMA120 !== null && 
      currentMA60 > currentMA120 && currentPrice > currentMA60 && ma120Slope > -0.002;
    const isDowntrend = currentMA60 !== null && currentMA120 !== null &&
      currentMA60 < currentMA120 && currentPrice < currentMA60 && ma120Slope < 0.002;

    if (isUptrend && !hasFailedSOWRecovery) {
      phase = 'markup';
      confidence = 0.7;
      if (hasRecentSOS) confidence += 0.15;
      if (evrStatus === 'bullish_consolidation_no_supply') confidence += 0.15;
    } else if (isDowntrend || hasFailedSOWRecovery) {
      phase = 'markdown';
      confidence = 0.75;
      if (hasRecentSOW) confidence += 0.15;
      if (evrStatus === 'bearish_divergence_no_demand') confidence += 0.15;
    } else {
      const distFromSupport = (currentPrice - finalSupport) / finalSupport;
      const distFromResistance = (finalResistance - currentPrice) / currentPrice;

      if (hasRecentSpring || hasRecentSC || (distFromSupport < 0.08 && ma120Slope <= 0)) {
        phase = 'accumulation';
        confidence = 0.65;
        if (hasRecentSpring) confidence += 0.15;
        if (evrStatus === 'bullish_divergence') confidence += 0.1;
      } else if (hasRecentUTAD || hasRecentBC || distFromResistance < 0.08) {
        // Cross-validate: distribution requires elevated price position plus bearish evidence.
        // Local resistance can sit near the bottom after a selloff, so proximity to resistance
        // alone should not create a Distribution warning.
        const hasDistributionEvidence = hasRecentUTAD || hasRecentBC || evrStatus === 'bearish_divergence';
        const hasBearishContext = ma120Slope < 0.002 || hasRecentSOW || evrStatus === 'bearish_divergence';
        if (isElevatedRange && hasDistributionEvidence && hasBearishContext) {
          phase = 'distribution';
          confidence = 0.65;
          if (hasRecentUTAD) confidence += 0.15;
          if (evrStatus === 'bearish_divergence') confidence += 0.1;
        } else if (isDepressedRange || distFromSupport < distFromResistance) {
          // Bottom or lower-half range: treat as accumulation/base-building, even if price
          // is pressing into a nearby local resistance.
          phase = 'accumulation';
          confidence = 0.58;
          if (evrStatus === 'bullish_divergence') confidence += 0.1;
        } else {
          phase = 'neutral';
          confidence = 0.5;
        }
      } else {
        // If the long-term trend (MA120) is clearly rising, it is Re-accumulation
        if (ma120Slope >= 0.002) {
          phase = 'accumulation';
          confidence = 0.6;
        // Re-distribution: falling MA120 + price in upper range = redistribution
        // But if price is at the bottom, falling MA120 means markdown/accumulation, NOT redistribution
        } else if (ma120Slope <= -0.003) {
          if (isElevatedRange) {
            phase = 'distribution';
            confidence = 0.6;
          } else {
            // Price is at the bottom with falling MA120 = late markdown / early accumulation
            phase = 'accumulation';
            confidence = 0.5;
          }
        } else {
          if (isDepressedRange || currentPrice < currentMA60) {
            phase = 'accumulation';
            confidence = 0.52;
          } else if (isElevatedRange && (hasRecentBC || hasRecentUTAD || evrStatus === 'bearish_divergence')) {
            phase = 'distribution';
            confidence = 0.52;
          } else {
            phase = 'neutral';
            confidence = 0.5;
          }
        }
      }
    }

    confidence = parseFloat(Math.min(0.98, Math.max(0.3, confidence)).toFixed(2));

    const phaseLabels = {
      accumulation: { zh: '吸筹阶段 (Accumulation)', en: 'Accumulation Phase' },
      markup: { zh: '上涨阶段 (Markup)', en: 'Markup Phase' },
      distribution: { zh: '派发阶段 (Distribution)', en: 'Distribution Phase' },
      markdown: { zh: '下跌阶段 (Markdown)', en: 'Markdown Phase' },
      neutral: { zh: '横盘震荡 (Consolidation)', en: 'Consolidation Phase' }
    };

    // 7. Generate Wyckoff Insight Commentary
    let insightZh = '';
    let insightEn = '';
    const cleanSym = symbol.replace('.AX', '');

    if (phase === 'accumulation') {
      const isReaccum = ma120Slope >= 0.002;
      if (isReaccum) {
        insightZh = `🔮 ${cleanSym} 当前处于 Wyckoff 再吸筹阶段（上涨中继）。价格在整体上升通道中进行洗盘整理，主力资金正在重新吸筹积蓄动能，属于健康的上涨中继形态。`;
        insightEn = `🔮 ${cleanSym} is currently in the Wyckoff Re-accumulation phase. The stock is consolidating within a larger markup channel as institutions absorb floating supply before the next wave.`;
      } else {
        insightZh = `🔮 ${cleanSym} 当前处于 Wyckoff 吸筹阶段。价格处于底部交易区间，且前期已测得卖方高潮(SC)支撑，目前筹码正在由散户流向主力机构。`;
        insightEn = `🔮 ${cleanSym} is currently in the Wyckoff Accumulation phase. Price is consolidating near the bottom, absorbing floating supply following a Selling Climax.`;
      }

      if (hasRecentSpring) {
        insightZh += ` 近期检测到了关键的【弹簧效应 (Spring)】假突破，代表主力进行了最后一轮恐慌性洗盘，是极佳的低位吸筹确认信号。`;
        insightEn += ` A recent [Spring / Shakeout] event was detected, indicating a final wash-out of weak holders and a strong buy signal.`;
      } else if (evrStatus === 'bullish_divergence') {
        insightZh += ` 盘口显示明显的量价背离（有量无跌），表明买盘在当前位置支撑力度极强，突破在即。`;
        insightEn += ` Volume-price divergence shows heavy institutional buying absorbing all available sell orders near the support.`;
      } else {
        insightZh += ` 二次测试(ST)期间成交量萎缩，说明抛压逐渐枯竭，建议关注后期放量冲出区间的机会。`;
        insightEn += ` Shrinking volume during tests confirms that selling pressure is drying up. Watch for a breakout on expanding volume.`;
      }
    } else if (phase === 'markup') {
      insightZh = `🚀 ${cleanSym} 处于 Wyckoff 上涨阶段（主升浪）。价格已放量突破筑底阻力位，形成上升通道，均线多头排列清晰。`;
      insightEn = `🚀 ${cleanSym} is in the Wyckoff Markup phase. Price has successfully broken out of its accumulation range, forming a strong upward channel.`;

      if (evrStatus === 'bullish_consolidation_no_supply') {
        insightZh += ` 最近的回调伴随着成交量大幅缩减，说明没有主力出货迹象，属于健康的缩量洗盘，回调是逢低布局机会。`;
        insightEn += ` Recent pullbacks are on light volume, demonstrating lack of supply and representing healthy buy-the-dips opportunities.`;
      } else {
        insightZh += ` 量价配合良好，多头趋势维持，持有并等待涨势放缓或派发信号。`;
        insightEn += ` Price and volume cooperate well. The uptrend remains solid; hold and watch for signs of buying exhaustion.`;
      }
    } else if (phase === 'distribution') {
      insightZh = `⚠️ ${cleanSym} 当前处于 Wyckoff 派发阶段。价格在高位宽幅震荡，主力资金正在悄然派发筹码，风险正在急剧积聚。`;
      insightEn = `⚠️ ${cleanSym} is in the Wyckoff Distribution phase. Large institutions are transferring shares to retail hands near the top, leading to high downside risk.`;

      if (hasRecentUTAD) {
        insightZh += ` 检测到关键的【上轨假突破 (UTAD)】，主力拉高诱多后迅速砸盘收回，是典型的派发确认信号，强烈建议规避。`;
        insightEn += ` A critical [Upthrust After Distribution (UTAD)] has been identified, where price briefly broke resistance to trap breakout buyers before falling back. A strong sell sign.`;
      } else if (evrStatus === 'bearish_divergence') {
        insightZh += ` 盘口显现放量滞涨背离，主力出货意愿明显，表明上涨动能已耗尽。`;
        insightEn += ` Volume-price analysis shows massive effort without results (high volume but flat price), suggesting strong distribution by large sellers.`;
      } else {
        insightZh += ` 震荡波幅加剧，一旦放量跌破支撑位，将转入主跌通道。`;
        insightEn += ` Heightened volatility indicates instability. A breakdown below the trading range support will trigger a markdown phase.`;
      }
    } else if (phase === 'markdown') {
      insightZh = `🔴 ${cleanSym} 处于 Wyckoff 下跌阶段。趋势空头排列，价格不断创出新低，反弹均伴随量能萎缩（无需求上涨）。`;
      insightEn = `🔴 ${cleanSym} is in the Wyckoff Markdown phase. Price is in a structural downtrend, breaking below key supports with shallow, low-volume rallies.`;

      if (hasFailedSOWRecovery) {
        insightZh += ` ⚠️ 警告：近期检测到放量破位 (SOW)，且随后数个交易日内价格均无力收复该大阴线波幅的一半 (阻力位约 $${sowFailPrice.toFixed(2)})。这确认了破位洗盘转为了【真实的趋势破位/主跌启动】，风险极高！`;
        insightEn += ` ⚠️ WARNING: A recent Sign of Weakness (SOW) breakdown occurred, and price failed to reclaim even 50% of the breakdown bar range (resistance at $${sowFailPrice.toFixed(2)}). This confirms a true structural breakdown rather than a shakeout.`;
      } else if (evrStatus === 'bearish_divergence_no_demand') {
        insightZh += ` 虽有弱势反弹，但成交量极度低迷，属于买盘力量缺失的“无需求上涨”，后市继续看跌，切勿抄底。`;
        insightEn += ` Recent minor rebounds lack buying enthusiasm (no demand). Expect further declines; do not catch falling knives.`;
      } else {
        insightZh += ` 均线压力沉重，建议空仓避险，直到形成明显的底部吸筹区间。`;
        insightEn += ` Heavy resistance from moving averages suggests staying out until a new accumulation base is built.`;
      }
    } else {
      insightZh = `⚖️ ${cleanSym} 当前 Wyckoff 阶段信号混合。价格尚未形成明确的吸筹突破、派发确认或趋势延续结构，建议等待放量突破阻力或跌破支撑后再确认方向。`;
      insightEn = `⚖️ ${cleanSym} has mixed Wyckoff evidence. Price has not confirmed accumulation breakout, distribution, or a sustained trend yet. Wait for a volume-backed break above resistance or below support.`;
    }

    const chartAnnotations = events.map(e => ({
      index: e.index,
      event: e.event,
      label_zh: e.label_zh,
      label_en: e.label_en,
      price: e.price,
      date: e.date
    }));

    // Fix #10: Use pre-computed ma5/ma10 instead of recalculating per row (was O(N²))
    const fullHistory = df.map((day, idx) => {
      const matchedEvents = events.filter(e => e.index === idx);
      
      return {
        date: new Date(day.timestamp * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        close: day.Close,
        high: day.High,
        low: day.Low,
        open: day.Open,
        volume: day.Volume,
        ma5: ma5[idx],
        ma10: ma10[idx],
        ma20: ma20[idx],
        ma60: ma60[idx],
        events: matchedEvents.map(e => e.event)
      };
    });

    return {
      symbol: symbol.replace('.AX', ''),
      price: parseFloat(dfCloses[N - 1].toFixed(2)),
      chg_pct: parseFloat((((dfCloses[N - 1] - dfCloses[N - 2]) / dfCloses[N - 2]) * 100).toFixed(2)),
      volume: `${(dfVolumes[N - 1] / 1e6).toFixed(2)}M`,
      vol_ratio: parseFloat((dfVolumes[N - 1] / (avgVol20[N - 1] || 1)).toFixed(2)),
      rsi: rsi[N - 1] !== null ? parseFloat(rsi[N - 1].toFixed(1)) : null,
      support_level: finalSupport,
      resistance_level: finalResistance,
      phase: phase,
      phase_confidence: confidence,
      phase_label_zh: phaseLabels[phase].zh,
      phase_label_en: phaseLabels[phase].en,
      detected_events: events.slice(-10), // return last 10 events for timeline
      all_detected_events: events,
      effort_vs_result: {
        status: evrStatus,
        label_zh: evrLabelZh,
        label_en: evrLabelEn,
        detail_zh: evrDetailZh,
        detail_en: evrDetailEn
      },
      wyckoff_insight_zh: insightZh,
      wyckoff_insight_en: insightEn,
      chart_annotations: chartAnnotations,
      data_quality: {
        status: N < 60 ? 'warning' : 'good',
        message_zh: N < 60 ? '历史数据不足 60 天。MA60 指标已降级为 MA20，部分趋势判断可能不够准确。' : null,
        message_en: N < 60 ? 'Less than 60 days of historical data available. MA60 has degraded to MA20; trend diagnosis might be less accurate.' : null
      },
      chart_history: fullHistory
    };

  } catch (err) {
    console.error('Wyckoff Analysis Error:', err);
    return { error: `Wyckoff analysis failed: ${err.message}` };
  }
}
