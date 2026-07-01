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
          notable.map(stock => {
            const ticker = stock.symbol.split('.')[0];
            const tvUrl = `https://www.tradingview.com/symbols/ASX-${ticker}/`;

            return (
              <div key={stock.symbol} className={`insight-card ${stock.zone}`}>
                <a 
                  href={tvUrl} 
                  target="_blank" 
                  rel="noopener noreferrer" 
                  style={{ textDecoration: 'none' }}
                  title={lang === 'zh' ? '在 TradingView 中查看交互式 K 线图' : 'View interactive chart on TradingView'}
                >
                  <div className="insight-sym" style={{ borderBottom: '1px dashed var(--cyan)', cursor: 'pointer', display: 'inline-flex', alignItems: 'baseline' }}>
                    {stock.symbol}
                    <span style={{ fontSize: '0.6rem', color: 'var(--cyan)', marginLeft: '2px', opacity: 0.8 }}>↗</span>
                  </div>
                </a>
                <div className="insight-text">
                  {translateInsight(stock.ai_insight, lang)}
                  <span style={{ display: 'block', marginTop: '0.4rem', fontSize: '0.75rem', color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>
                    ${stock.price} · {stock.chg_pct >= 0 ? '+' : ''}{stock.chg_pct.toFixed(1)}% · {t('volRatio')} {stock.vol_ratio}x · {stock.volume}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
