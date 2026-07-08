/**
 * attributionAnalyzer.js
 * ─────────────────────────────────────────────────────────────────────────────
 * BHB (Brinson-Hood-Beebower) Inspired Return Attribution Engine
 *
 * Decomposes each trade's return into:
 *   R_i = β_mkt + δ_sector + α_stock + residual
 *
 * Where:
 *   β_mkt       = bench_ret_Nd                   (Market Beta — index contribution)
 *   sector_ret  = sector_logs ret_Nd for (date, sector)
 *   δ_sector    = sector_ret - bench_ret_Nd       (Sector Rotation — sector vs market)
 *   α_stock     = ret_Nd - sector_ret             (Stock Alpha — stock vs sector)
 *   residual    = ret_Nd - (β_mkt+δ_sector+α_stock) → ≈ 0 when sector data available
 *
 * Timing Premium (standalone metric, not additive):
 *   δ_timing[zone] = avg_alpha[zone] - global_avg_alpha
 *
 * Information Ratio:
 *   IR = avg(alpha_executable) / std(alpha_executable)
 *   t_stat = IR × sqrt(n)
 */

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

function stdDev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const variance = arr.reduce((s, v) => s + (v - m) ** 2, 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

function round4(v) {
  return Math.round((v + Number.EPSILON) * 10000) / 10000;
}

function round2(v) {
  return Math.round((v + Number.EPSILON) * 100) / 100;
}

// ─── Main Export ─────────────────────────────────────────────────────────────

/**
 * computeAttribution
 *
 * @param {Object} params
 * @param {Array}  params.logs        - Filtered stock signal logs from backtest
 * @param {Array}  params.sectorLogs  - Sector signal logs from backtest
 * @param {Object} params.sectorMap   - { symbol → sectorName } from data.json
 * @param {string} params.period      - '1d' | '3d' | '5d' | '10d'
 * @param {string} params.returnType  - 'executable' | 'theoretical'
 *
 * @returns {Object|null} AttributionResult or null if insufficient data
 */
export function computeAttribution({ logs, sectorLogs, sectorMap, period, returnType }) {
  const isExec = returnType === 'executable';
  const retField = isExec ? `ret_${period}_executable` : `ret_${period}`;
  const benchField = `bench_ret_${period}`;
  const alphaExecField = `alpha_${period}_executable`;
  const sectorRetField = isExec ? `ret_${period}_executable` : `ret_${period}`;
  const sectorBenchField = `bench_ret_${period}`;

  // Filter valid logs where the chosen return field is populated
  const validLogs = (logs || []).filter(
    l => l[retField] !== null && l[retField] !== undefined
  );

  if (validLogs.length === 0) return null;

  // ── Build sectorRetMap ────────────────────────────────────────────────────
  // Key: "YYYY-MM-DD|sector name" → sector return for that period
  const sectorRetMap = {};
  (sectorLogs || []).forEach(sl => {
    const sRet = sl[sectorRetField];
    const sBench = sl[sectorBenchField];
    if (sl.sector && sl.date && sRet !== null && sRet !== undefined) {
      const key = `${sl.date}|${sl.sector}`;
      sectorRetMap[key] = { ret: sRet, bench: sBench ?? sRet };
    }
  });

  // ── Per-trade attribution ─────────────────────────────────────────────────
  const perTrade = validLogs.map(log => {
    const ret       = log[retField];
    const benchRet  = log[benchField] ?? 0;
    // alpha_executable field may not exist on all logs (fallback compute)
    const alphaExec = (log[alphaExecField] !== undefined && log[alphaExecField] !== null)
      ? log[alphaExecField]
      : (log[`ret_${period}_executable`] ?? ret) - benchRet;

    const sectorName = sectorMap ? (sectorMap[log.symbol] || null) : null;
    const sectorKey  = sectorName ? `${log.date}|${sectorName}` : null;
    const sectorEntry = sectorKey ? sectorRetMap[sectorKey] : null;

    // If sector data unavailable: fallback sector_ret = bench_ret (δ_sector = 0)
    const sectorRet = sectorEntry ? sectorEntry.ret : benchRet;
    const hasSectorData = !!sectorEntry;

    const marketBeta     = benchRet;
    const sectorRotation = sectorRet - benchRet;
    const stockAlpha     = ret - sectorRet;
    // Residual should be ~0; exposed for debugging
    const residual       = ret - (marketBeta + sectorRotation + stockAlpha);

    return {
      // Original log fields
      date:     log.date,
      symbol:   log.symbol,
      zone:     log.zone,
      signal:   log.signal,
      heatScore: log.heat_score,
      ret,
      benchRet,
      alphaExec,
      // Attribution components
      sectorName: sectorName || 'Unknown',
      hasSectorData,
      marketBeta:     round4(marketBeta),
      sectorRotation: round4(sectorRotation),
      stockAlpha:     round4(stockAlpha),
      residual:       round4(residual),
    };
  });

  const n = perTrade.length;

  // ── Summary statistics ────────────────────────────────────────────────────
  const avgMarketBeta     = round4(mean(perTrade.map(t => t.marketBeta)));
  const avgSectorRotation = round4(mean(perTrade.map(t => t.sectorRotation)));
  const avgStockAlpha     = round4(mean(perTrade.map(t => t.stockAlpha)));
  const avgResidual       = round4(mean(perTrade.map(t => t.residual)));
  const avgTotal          = round4(mean(perTrade.map(t => t.ret)));

  const alphaValues = perTrade.map(t => t.alphaExec);
  const avgAlphaExec = mean(alphaValues);
  const stdAlphaExec = stdDev(alphaValues);
  const ir     = stdAlphaExec > 0 ? round4(avgAlphaExec / stdAlphaExec) : 0;
  const tStat  = round4(ir * Math.sqrt(n));

  // Skill verdict
  let skillVerdict;
  if (n < 30) {
    skillVerdict = 'insufficient'; // Not enough data
  } else if (ir >= 0.5) {
    skillVerdict = 'skill';         // 🟢 Skill-driven
  } else if (ir >= 0.3) {
    skillVerdict = 'mixed';         // 🟡 Needs more data
  } else if (ir > 0) {
    skillVerdict = 'luck';          // 🔴 Weak signal / luck
  } else {
    skillVerdict = 'negative';      // 🔴 Negative alpha
  }

  // Contribution % (relative to sum of absolute values, for display)
  const absSum = Math.abs(avgMarketBeta) + Math.abs(avgSectorRotation) + Math.abs(avgStockAlpha);
  const pctOf = (v) => absSum > 0 ? round2((v / absSum) * 100) : 0;

  // ── Timing analysis (zone premium) ───────────────────────────────────────
  const ZONES = ['momentum', 'accumulation', 'watch'];
  const globalAvgAlphaExec = avgAlphaExec;
  const zoneStats = {};
  ZONES.forEach(zone => {
    const zoneTrades = perTrade.filter(t => t.zone === zone);
    if (zoneTrades.length > 0) {
      const zoneAvgAlpha = mean(zoneTrades.map(t => t.alphaExec));
      zoneStats[zone] = {
        n: zoneTrades.length,
        avgReturn:      round4(mean(zoneTrades.map(t => t.ret))),
        avgAlpha:       round4(zoneAvgAlpha),
        timingPremium:  round4(zoneAvgAlpha - globalAvgAlphaExec),
      };
    }
  });

  // ── Timeseries (by entry date, cumulated) ─────────────────────────────────
  // Groups trades by entry date → avg components per day → cumulative sum
  const dateGroups = {};
  perTrade.forEach(t => {
    if (!dateGroups[t.date]) {
      dateGroups[t.date] = { marketBeta: [], sectorRotation: [], stockAlpha: [], total: [] };
    }
    dateGroups[t.date].marketBeta.push(t.marketBeta);
    dateGroups[t.date].sectorRotation.push(t.sectorRotation);
    dateGroups[t.date].stockAlpha.push(t.stockAlpha);
    dateGroups[t.date].total.push(t.ret);
  });

  const sortedDates = Object.keys(dateGroups).sort();
  let cumBeta = 0, cumSector = 0, cumAlpha = 0, cumTotal = 0;
  const timeseries = sortedDates.map(date => {
    const g = dateGroups[date];
    const dayBeta   = mean(g.marketBeta);
    const daySector = mean(g.sectorRotation);
    const dayAlpha  = mean(g.stockAlpha);
    const dayTotal  = mean(g.total);
    cumBeta   += dayBeta;
    cumSector += daySector;
    cumAlpha  += dayAlpha;
    cumTotal  += dayTotal;
    return {
      date,
      n:                  g.total.length,
      dayMarketBeta:      round4(dayBeta),
      daySectorRotation:  round4(daySector),
      dayStockAlpha:      round4(dayAlpha),
      dayTotal:           round4(dayTotal),
      cumMarketBeta:      round4(cumBeta),
      cumSectorRotation:  round4(cumSector),
      cumStockAlpha:      round4(cumAlpha),
      cumTotal:           round4(cumTotal),
    };
  });

  // ── Drill-down groupings ──────────────────────────────────────────────────
  const buildGroupRow = (key, label, trades) => ({
    key,
    label,
    n: trades.length,
    marketBeta:     round4(mean(trades.map(t => t.marketBeta))),
    sectorRotation: round4(mean(trades.map(t => t.sectorRotation))),
    stockAlpha:     round4(mean(trades.map(t => t.stockAlpha))),
    total:          round4(mean(trades.map(t => t.ret))),
  });

  // By date (most recent first)
  const byDate = sortedDates
    .map(date => buildGroupRow(date, date, perTrade.filter(t => t.date === date)))
    .reverse();

  // By sector
  const secGroups = {};
  perTrade.forEach(t => { (secGroups[t.sectorName] = secGroups[t.sectorName] || []).push(t); });
  const bySector = Object.entries(secGroups)
    .map(([sec, trades]) => buildGroupRow(sec, sec, trades))
    .sort((a, b) => b.n - a.n);

  // By stock
  const stockGroups = {};
  perTrade.forEach(t => { (stockGroups[t.symbol] = stockGroups[t.symbol] || []).push(t); });
  const byStock = Object.entries(stockGroups)
    .map(([sym, trades]) => buildGroupRow(sym, sym, trades))
    .sort((a, b) => b.n - a.n);

  // ── Final result ──────────────────────────────────────────────────────────
  return {
    period,
    returnType,
    n,
    summary: {
      n,
      avgTotal,
      marketBeta:      avgMarketBeta,
      sectorRotation:  avgSectorRotation,
      stockAlpha:      avgStockAlpha,
      residual:        avgResidual,
      // Contribution percentages
      marketBetaPct:      pctOf(avgMarketBeta),
      sectorRotationPct:  pctOf(avgSectorRotation),
      stockAlphaPct:      pctOf(avgStockAlpha),
      // IR & skill
      ir,
      tStat,
      skillVerdict,
      avgAlphaExec:     round4(avgAlphaExec),
      stdAlphaExec:     round4(stdAlphaExec),
    },
    zoneStats,
    timeseries,
    byDate,
    bySector,
    byStock,
    perTrade,
  };
}
