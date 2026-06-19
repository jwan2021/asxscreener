import React from 'react';
import { getT, translateInsight } from '../utils/translations';

export default function AiInsights({ stocks, lang }) {
  const t = getT(lang);
  const notable = stocks.filter(s => s.zone !== 'neutral').slice(0, 10);

  return (
    <section className="module">
      <div className="section-header">
        <div className="section-icon icon-ai">🤖</div>
        <div>
          <div className="section-title">{t('insightsTitle')}</div>
          <div className="section-desc">{t('insightsDesc')}</div>
        </div>
      </div>

      <div className="insights-list">
        {notable.length === 0 ? (
          <div className="empty-state">{t('emptyInsights')}</div>
        ) : (
          notable.map(stock => (
            <div key={stock.symbol} className={`insight-card ${stock.zone}`}>
              <div className="insight-sym">{stock.symbol}</div>
              <div className="insight-text">
                {translateInsight(stock.ai_insight, lang)}
                <span style={{ display: 'block', marginTop: '0.4rem', fontSize: '0.75rem', color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>
                  ${stock.price} · {stock.chg_pct >= 0 ? '+' : ''}{stock.chg_pct.toFixed(1)}% · {t('volRatio')} {stock.vol_ratio}x · {stock.volume}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}
