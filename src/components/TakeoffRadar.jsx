import React from 'react';
import { getT, SIGNAL_MAP } from '../utils/translations';

export default function TakeoffRadar({ radar, lang, tradingState }) {
  const t = getT(lang);

  return (
    <section className="module">
      <div className="section-header">
        <div className="section-icon icon-radar">📡</div>
        <div>
          <div className="section-title">{t('radarTitle')}</div>
          <div className="section-desc">{t('radarDesc')}</div>
        </div>
      </div>

      <div className="radar-rules-info" style={{
        background: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.75rem 1rem',
        marginBottom: '1.2rem',
        fontSize: '0.75rem',
        color: 'var(--text-2)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '1rem',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div>
            <span style={{ color: 'var(--orange)', fontWeight: 700, marginRight: '0.3rem' }}>
              {lang === 'zh' ? '▶ 主升浪条件:' : '▶ Momentum Criteria:'}
            </span>
            <span>
              {lang === 'zh' 
                ? '价格创20日新高 + 今日放量(量比>1.0) + 均线呈多头排列 + 相对强度偏强' 
                : '20-day High Breakout + Volume Spike (>1.0x) + Bullish MAs + Strong RS'}
            </span>
          </div>
          <div>
            <span style={{ color: 'var(--gold)', fontWeight: 700, marginRight: '0.3rem' }}>
              {lang === 'zh' ? '◉ 潜伏区条件:' : '◉ Accumulation Criteria:'}
            </span>
            <span>
              {lang === 'zh' 
                ? '今日收正 + 从20日均线下方放量突破(量比>0.8) + 相对强度偏强' 
                : 'Positive Close + Bottom Volume Spike (>0.8x from below MA20) + Strong RS'}
            </span>
          </div>
        </div>
        <div style={{ color: 'var(--text-3)', fontSize: '0.7rem' }}>
          {lang === 'zh' ? '※ 雷达专注于当日放量突破筛选，非近期累计波段涨幅。' : '※ Radar filters for daily breakout spikes, not historical cumulative gains.'}
        </div>
      </div>

      <div className="radar-grid">
        {/* 主升浪区 */}
        <div className="radar-zone">
          <div className="radar-zone-header">
            <span className="zone-badge momentum">{t('momentumBadge')}</span>
            <span className="radar-zone-title">{t('momentumZone')}</span>
            <span className="radar-zone-sub">{(radar.momentum ?? []).length} {t('stocksUnit')}</span>
          </div>
          <div className="radar-list">
            {(radar.momentum ?? []).length === 0 ? (
              <div className="empty-state">{t('emptyMomentum')}<br /><span style={{fontSize:'0.72rem'}}>{t('emptyMomentumSub')}</span></div>
            ) : (
              radar.momentum.map(stock => <RadarRow key={stock.symbol} stock={stock} lang={lang} />)
            )}
          </div>
        </div>

        {/* 潜伏区 */}
        <div className="radar-zone">
          <div className="radar-zone-header">
            <span className="zone-badge accumulation">{t('accumBadge')}</span>
            <span className="radar-zone-title">{t('accumZone')}</span>
            <span className="radar-zone-sub">{(radar.accumulation ?? []).length} {t('stocksUnit')}</span>
          </div>
          <div className="radar-list">
            {(radar.accumulation ?? []).length === 0 ? (
              <div className="empty-state">{t('emptyAccum')}<br /><span style={{fontSize:'0.72rem'}}>{t('emptyAccumSub')}</span></div>
            ) : (
              radar.accumulation.map(stock => <RadarRow key={stock.symbol} stock={stock} lang={lang} />)
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function RadarRow({ stock, lang }) {
  const t = getT(lang);
  let resonanceBadge = null;
  if (stock.news_sentiment > 0.15) {
    resonanceBadge = <span className="radar-res-badge pos" title={t('resonancePosDesc')}>{t('resonancePos')}</span>;
  } else if (stock.news_sentiment < -0.15) {
    resonanceBadge = <span className="radar-res-badge neg" title={t('resonanceNegDesc')}>{t('resonanceNeg')}</span>;
  } else {
    resonanceBadge = <span className="radar-res-badge neutral" title={t('resonanceNeutralDesc')}>{t('resonanceNeutral')}</span>;
  }

  const translatedSignal = SIGNAL_MAP[lang]?.[stock.signal] || stock.signal;

  return (
    <div className="radar-row">
      <div>
        <div className="radar-symbol">{stock.symbol}</div>
        {resonanceBadge}
      </div>
      <div>
        <div style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-1)' }}>{translatedSignal}</div>
        <div className="radar-signal-text">{t('volRatio')} {stock.vol_ratio}x · {t('sentiment')}: {stock.news_sentiment > 0 ? '+' : ''}{stock.news_sentiment} · {t('breakout')}: {stock.breakout ? '✓' : '✗'}</div>
      </div>
      <div className="radar-right">
        <div className={`radar-chg ${stock.chg_pct >= 0 ? 'pos' : 'neg'}`}>
          {stock.chg_pct >= 0 ? '+' : ''}{stock.chg_pct.toFixed(1)}%
        </div>
        <div className="radar-vol">5d {stock.chg_5d >= 0 ? '+' : ''}{stock.chg_5d.toFixed(1)}%</div>
      </div>
    </div>
  );
}
