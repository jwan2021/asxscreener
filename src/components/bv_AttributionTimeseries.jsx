import React from 'react';

/**
 * bv_AttributionTimeseries.jsx
 * 
 * SVG stacked line chart showing cumulative attribution contributions over time.
 * No external dependencies — pure SVG, consistent with bv_ReturnsCurveChart style.
 *
 * Shows 4 cumulative lines:
 *   - cumMarketBeta   (cyan)
 *   - cumSectorRotation (gold)
 *   - cumStockAlpha   (green/red)
 *   - cumTotal        (white, thicker reference line)
 */
export default function BvAttributionTimeseries({ attributionResult, lang, t, period }) {
  const W = 640;
  const H = 240;
  const PAD = { top: 24, right: 32, bottom: 36, left: 52 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  if (!attributionResult || !attributionResult.timeseries || attributionResult.timeseries.length === 0) {
    return (
      <div className="module" style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-3)', fontSize: '0.85rem' }}>
        <div style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>📉</div>
        {t('attrNoData')}
      </div>
    );
  }

  if (attributionResult.timeseries.length < 2) {
    const singleData = attributionResult.timeseries[0];
    const vMkt = singleData.dayMarketBeta;
    const vSec = singleData.daySectorRotation;
    const vAlpha = singleData.dayStockAlpha;
    const vTot = singleData.dayTotal;

    const maxAbs = Math.max(Math.abs(vMkt), Math.abs(vSec), Math.abs(vAlpha), Math.abs(vTot), 1.0);
    const limit = maxAbs * 1.25;
    const yMin = -limit;
    const yMax = limit;
    const yRange = yMax - yMin;

    const yOfSingle = (val) => PAD.top + (1 - (val - yMin) / yRange) * plotH;
    const yZero = yOfSingle(0);

    const barItems = [
      { key: 'mkt', label: t('attrMarketBeta'), val: vMkt, color: 'var(--cyan)' },
      { key: 'sec', label: t('attrSectorRotation'), val: vSec, color: 'var(--gold)' },
      { key: 'alpha', label: t('attrStockAlpha'), val: vAlpha, color: 'rgb(167,139,250)' },
      { key: 'tot', label: t('attrTotal'), val: vTot, color: '#e2e8f0' },
    ];

    const barWidth = 36;
    const barSpacing = plotW / 4;
    const fmtV = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;

    return (
      <div className="module" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div className="section-header" style={{ marginBottom: '0' }}>
          <div className="section-icon">📊</div>
          <div>
            <div className="section-title">
              {lang === 'zh' ? `单日收益归因诊断 (信号日期: ${singleData.date})` : `Single-Day Return Attribution (Date: ${singleData.date})`}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-3)', marginTop: '0.15rem' }}>
              {lang === 'zh'
                ? `对比该交易日触发信号的 ${singleData.n} 只股票各分量的平均归因贡献`
                : `Attribution components breakdown for ${singleData.n} signals triggered on this day`}
            </div>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: '100%', height: 'auto', background: 'var(--chart-bg)', borderRadius: '6px', border: '1px solid var(--border)' }}
        >
          {/* Horizontal Gridlines */}
          {[-limit, -limit / 2, 0, limit / 2, limit].map((val, idx) => {
            const y = yOfSingle(val);
            return (
              <g key={idx}>
                <line
                  x1={PAD.left} y1={y}
                  x2={W - PAD.right} y2={y}
                  stroke={val === 0 ? "rgba(255,255,255,0.25)" : "var(--chart-grid)"}
                  strokeDasharray={val === 0 ? "" : "3,3"}
                  strokeWidth="0.8"
                />
                <text
                  x={PAD.left - 6} y={y + 3.5}
                  fill="var(--text-3)" fontSize="8"
                  textAnchor="end" fontFamily="var(--mono)"
                >
                  {fmtV(val)}
                </text>
              </g>
            );
          })}

          {/* Vertical axis line */}
          <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="var(--border)" />
          <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border)" />

          {/* Draw Bar Columns */}
          {barItems.map((item, idx) => {
            const x = PAD.left + idx * barSpacing + (barSpacing / 2) - (barWidth / 2);
            const yBar = yOfSingle(Math.max(0, item.val));
            const height = Math.abs(yOfSingle(item.val) - yZero);

            const isPos = item.val >= 0;
            const textY = isPos ? yBar - 6 : yBar + height + 10;

            return (
              <g key={item.key}>
                {/* Background column highlight on hover */}
                <rect
                  x={PAD.left + idx * barSpacing + 4}
                  y={PAD.top}
                  width={barSpacing - 8}
                  height={plotH}
                  fill="rgba(255,255,255,0.01)"
                  rx="4"
                />
                {/* Main bar */}
                <rect
                  x={x}
                  y={yBar}
                  width={barWidth}
                  height={Math.max(height, 1)} // at least 1px visible
                  fill={item.color}
                  opacity="0.85"
                  rx="3"
                  style={{ filter: item.key === 'tot' ? 'drop-shadow(0 0 3px rgba(255,255,255,0.15))' : 'none' }}
                />
                {/* Value text label */}
                <text
                  x={x + barWidth / 2}
                  y={textY}
                  fill={item.color}
                  fontSize="8"
                  fontFamily="var(--mono)"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {fmtV(item.val)}
                </text>
                {/* X-axis labels */}
                <text
                  x={PAD.left + idx * barSpacing + (barSpacing / 2)}
                  y={H - PAD.bottom + 14}
                  fill="var(--text-2)"
                  fontSize="8.5"
                  fontWeight="700"
                  textAnchor="middle"
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Informative notice at bottom */}
        <div style={{
          fontSize: '0.68rem', color: 'var(--text-3)', lineHeight: 1.5,
          background: 'rgba(139,92,246,0.04)',
          border: '1px solid rgba(139,92,246,0.15)',
          borderRadius: '4px', padding: '0.5rem 0.75rem',
        }}>
          {lang === 'zh'
            ? '💡 说明：当前仅筛选了单日信号数据，折线图已自动转换为单日诊断柱状图。若需查看随时间推移的累计曲线，请在上方选择日期范围（包含 2 天以上数据）。'
            : '💡 Info: Date filter restricted to 1 day. The chart automatically converted to a single-day bar chart comparison. Select a wider date range to view cumulative timeseries lines.'}
        </div>
      </div>
    );
  }

  const ts = attributionResult.timeseries;
  const n = ts.length;

  // Collect all values to determine Y range
  const allVals = ts.flatMap(d => [
    d.cumMarketBeta,
    d.cumSectorRotation,
    d.cumStockAlpha,
    d.cumTotal,
    0,
  ]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const pad = Math.max(Math.abs(rawMax - rawMin) * 0.12, 0.5);
  const yMin = rawMin - pad;
  const yMax = rawMax + pad;
  const yRange = yMax - yMin || 1;

  const xOf = (i) => PAD.left + (i / (n - 1)) * plotW;
  const yOf = (v) => PAD.top + (1 - (v - yMin) / yRange) * plotH;
  const y0 = yOf(0); // baseline position for zero

  const toPoints = (key) =>
    ts.map((d, i) => `${xOf(i).toFixed(1)},${yOf(d[key]).toFixed(1)}`).join(' ');

  // Gridlines
  const gridCount = 5;
  const gridlines = [];
  for (let i = 0; i <= gridCount; i++) {
    const v = yMin + (i / gridCount) * yRange;
    const y = yOf(v);
    gridlines.push({ v, y });
  }

  const SERIES = [
    { key: 'cumMarketBeta',     color: 'var(--cyan)',    label: t('attrMarketBeta'),    width: 1.5, dash: '4,3' },
    { key: 'cumSectorRotation', color: 'var(--gold)',    label: t('attrSectorRotation'), width: 1.5, dash: '4,3' },
    { key: 'cumStockAlpha',     color: 'rgb(167,139,250)', label: t('attrStockAlpha'), width: 1.5, dash: '4,3' },
    { key: 'cumTotal',          color: '#e2e8f0',        label: t('attrTotal'),         width: 2.5, dash: '' },
  ];

  const fmtV = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`;

  return (
    <div className="module" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <div className="section-header" style={{ marginBottom: '0' }}>
        <div className="section-icon">📈</div>
        <div>
          <div className="section-title">{t('attrCumChart')}</div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-3)', marginTop: '0.15rem' }}>
            {lang === 'zh'
              ? `${period.toUpperCase()} 持仓周期 · 按入场日期 · 等权平均累计`
              : `${period.toUpperCase()} holding period · by entry date · equal-weight cumulative`}
          </div>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', background: 'var(--chart-bg)', borderRadius: '6px', border: '1px solid var(--border)' }}
      >
        {/* Gridlines */}
        {gridlines.map(({ v, y }, i) => (
          <g key={i}>
            <line
              x1={PAD.left} y1={y}
              x2={W - PAD.right} y2={y}
              stroke="var(--chart-grid)"
              strokeDasharray="3,3"
              strokeWidth="0.8"
            />
            <text
              x={PAD.left - 6} y={y + 3.5}
              fill="var(--text-3)" fontSize="8"
              textAnchor="end" fontFamily="var(--mono)"
            >
              {fmtV(v)}
            </text>
          </g>
        ))}

        {/* Zero baseline (bold) */}
        {y0 >= PAD.top && y0 <= H - PAD.bottom && (
          <line
            x1={PAD.left} y1={y0}
            x2={W - PAD.right} y2={y0}
            stroke="rgba(255,255,255,0.15)"
            strokeWidth="1"
          />
        )}

        {/* Axes */}
        <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} stroke="var(--border)" />
        <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} stroke="var(--border)" />

        {/* X-axis date labels */}
        {ts.map((d, i) => {
          const step = Math.max(1, Math.floor(n / 5));
          if (i % step !== 0 && i !== n - 1) return null;
          return (
            <text
              key={d.date}
              x={xOf(i)} y={H - PAD.bottom + 14}
              fill="var(--text-3)" fontSize="8"
              textAnchor="middle" fontFamily="var(--mono)"
            >
              {d.date.substring(5)}
            </text>
          );
        })}

        {/* Data point count indicators (small tick on x-axis) */}
        {ts.map((d, i) => (
          <line
            key={`tick-${i}`}
            x1={xOf(i)} y1={H - PAD.bottom}
            x2={xOf(i)} y2={H - PAD.bottom + 4}
            stroke="var(--border)" strokeWidth="1"
          />
        ))}

        {/* Series lines */}
        {SERIES.map(series => (
          <polyline
            key={series.key}
            fill="none"
            stroke={series.color}
            strokeWidth={series.width}
            strokeDasharray={series.dash}
            points={toPoints(series.key)}
            style={series.key === 'cumTotal' ? { filter: 'drop-shadow(0 0 3px rgba(255,255,255,0.2))' } : {}}
          />
        ))}

        {/* End-point value labels */}
        {SERIES.map(series => {
          const last = ts[n - 1];
          const v = last[series.key];
          const x = xOf(n - 1);
          const y = yOf(v);
          return (
            <text
              key={`label-${series.key}`}
              x={x + 5} y={y + 3}
              fill={series.color}
              fontSize="8" fontFamily="var(--mono)" fontWeight="700"
            >
              {fmtV(v)}
            </text>
          );
        })}
      </svg>

      {/* Legend */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.25rem', justifyContent: 'center', fontSize: '0.72rem' }}>
        {SERIES.map(series => (
          <div key={series.key} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <svg width="20" height="10">
              <line
                x1="0" y1="5" x2="20" y2="5"
                stroke={series.color}
                strokeWidth={series.width}
                strokeDasharray={series.dash}
              />
            </svg>
            <span style={{ color: 'var(--text-2)' }}>{series.label}</span>
          </div>
        ))}
      </div>

      {/* Interpretation hint */}
      <div style={{
        fontSize: '0.68rem', color: 'var(--text-3)', lineHeight: 1.5,
        background: 'rgba(139,92,246,0.04)',
        border: '1px solid rgba(139,92,246,0.15)',
        borderRadius: '4px', padding: '0.5rem 0.75rem',
      }}>
        {lang === 'zh'
          ? '📖 读图方法：曲线向上代表该归因项累计贡献为正（能力/运气）。白色实线为总净收益参考。各分量理论加总 ≈ 白线。'
          : '📖 How to read: Upward curves = positive cumulative contribution from that component. White solid line = total net return reference. Sum of components ≈ white line.'}
      </div>
    </div>
  );
}
