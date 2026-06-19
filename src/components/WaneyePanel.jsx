import React from 'react';
import { getT, translateDynamic } from '../utils/translations';

export default function WaneyePanel({ waneye, lang }) {
  const t = getT(lang);
  if (!waneye) return null;

  return (
    <section className="module">
      <div className="section-header">
        <div className="section-icon" style={{ background: 'rgba(168, 85, 247, 0.12)', border: '1px solid rgba(168, 85, 247, 0.2)' }}>📰</div>
        <div>
          <div className="section-title">{t('waneyeTitle')}</div>
          <div className="section-desc">{t('waneyeDesc')}</div>
        </div>
      </div>

      <div className="waneye-grid">
        {/* Core Highlights */}
        {waneye.highlights && waneye.highlights.length > 0 && (
          <div className="waneye-card highlights-card">
            <h3 className="waneye-section-title">
              <span className="title-icon">🌟</span> {t('highlightsList')}
            </h3>
            <ul className="waneye-highlights-list">
              {waneye.highlights.map((item, idx) => (
                <li key={idx} className="waneye-highlight-item">
                  <div className="highlight-bullet"></div>
                  <div className="highlight-text">{translateDynamic(item, lang)}</div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Live Headlines */}
        {waneye.headlines && waneye.headlines.length > 0 && (
          <div className="waneye-card headlines-card">
            <h3 className="waneye-section-title">
              <span className="title-icon">⚡</span> {t('headlinesList')}
            </h3>
            <div className="waneye-headlines-scroll">
              {waneye.headlines.map((headline, idx) => (
                <div key={idx} className="waneye-headline-item">
                  <span className="headline-number">{idx + 1}</span>
                  {headline.url && headline.url !== '#' ? (
                    <a href={headline.url} target="_blank" rel="noopener noreferrer" className="headline-link">
                      {translateDynamic(headline.title, lang)}
                    </a>
                  ) : (
                    <span className="headline-text-only">{translateDynamic(headline.title, lang)}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Risks and Recommendations Grid */}
      <div className="waneye-grid-details" style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Risks */}
        {waneye.risks && waneye.risks.length > 0 && (
          <div className="waneye-card risks-detail-card">
            <h3 className="waneye-section-title">
              <span className="title-icon">⚠️</span> {t('risksSectionTitle')}
            </h3>
            <div className="waneye-risks-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
              {waneye.risks.map((risk, idx) => (
                <div key={idx} className="waneye-risk-detail-row" style={{ background: 'rgba(255, 255, 255, 0.02)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '1rem' }}>
                  <div className="risk-detail-header" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', marginBottom: '0.6rem' }}>
                    <span className="risk-detail-title" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-1)', marginRight: 'auto' }}>{translateDynamic(risk.title, lang)}</span>
                    <span className={`risk-detail-badge impact-${risk.impact.toLowerCase()}`} style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem', borderRadius: '4px', background: risk.impact.toLowerCase() === 'high' ? 'rgba(255, 92, 114, 0.15)' : 'rgba(249, 115, 22, 0.15)', color: risk.impact.toLowerCase() === 'high' ? 'var(--red)' : 'var(--orange)' }}>
                      {t('impactLabel')}: {translateDynamic(risk.impact, lang)}
                    </span>
                    <span className="risk-detail-badge" style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem', borderRadius: '4px', background: 'rgba(255, 255, 255, 0.05)', color: 'var(--text-2)' }}>
                      {t('likelihoodLabel')}: {translateDynamic(risk.likelihood, lang)}
                    </span>
                  </div>
                  <div className="risk-detail-mitigation" style={{ fontSize: '0.76rem', color: 'var(--text-2)', lineHeight: 1.4 }}>
                    <strong style={{ color: 'var(--cyan)' }}>{t('mitigationLabel')}:</strong> {translateDynamic(risk.mitigation, lang)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="waneye-recs-subgrid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem' }}>
          {/* Opportunities */}
          {waneye.opportunities && waneye.opportunities.length > 0 && (
            <div className="waneye-card opportunities-card" style={{ borderLeft: '3px solid var(--green)' }}>
              <h3 className="waneye-section-title" style={{ borderBottomColor: 'rgba(34, 217, 138, 0.15)' }}>
                <span className="title-icon">📈</span> {t('oppsSectionTitle')}
              </h3>
              <div className="waneye-recommendations-list" style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                {waneye.opportunities.map((item, idx) => (
                  <div key={idx} className="rec-detail-item opp-border" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.02)', paddingBottom: '0.6rem' }}>
                    <div className="rec-detail-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                      <span className="rec-detail-title" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-1)' }}>{translateDynamic(item.title, lang)}</span>
                      {item.timeframe && (
                        <span className="rec-detail-timeframe" style={{ fontSize: '0.65rem', padding: '0.05rem 0.3rem', borderRadius: '4px', background: 'rgba(34, 217, 138, 0.1)', color: 'var(--green)' }}>{translateDynamic(item.timeframe, lang)}</span>
                      )}
                    </div>
                    <p className="rec-detail-desc" style={{ fontSize: '0.76rem', color: 'var(--text-2)', lineHeight: 1.4 }}>{translateDynamic(item.description, lang)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Defensive */}
          {waneye.defensive && waneye.defensive.length > 0 && (
            <div className="waneye-card defensive-card" style={{ borderLeft: '3px solid var(--cyan)' }}>
              <h3 className="waneye-section-title" style={{ borderBottomColor: 'rgba(99, 179, 237, 0.15)' }}>
                <span className="title-icon">🛡️</span> {t('defSectionTitle')}
              </h3>
              <div className="waneye-recommendations-list" style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
                {waneye.defensive.map((item, idx) => (
                  <div key={idx} className="rec-detail-item def-border" style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.02)', paddingBottom: '0.6rem' }}>
                    <div className="rec-detail-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                      <span className="rec-detail-title" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-1)' }}>{translateDynamic(item.title, lang)}</span>
                      {item.timeframe && (
                        <span className="rec-detail-timeframe" style={{ fontSize: '0.65rem', padding: '0.05rem 0.3rem', borderRadius: '4px', background: 'rgba(99, 179, 237, 0.1)', color: 'var(--cyan)' }}>{translateDynamic(item.timeframe, lang)}</span>
                      )}
                    </div>
                    <p className="rec-detail-desc" style={{ fontSize: '0.76rem', color: 'var(--text-2)', lineHeight: 1.4 }}>{translateDynamic(item.description, lang)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
