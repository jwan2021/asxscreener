import React, { useState } from 'react';
import { getT, SIGNAL_MAP, formatSectorName, translateDynamic } from '../utils/translations';

export default function SectorHeatmap({ sectors, lang }) {
  const [selectedSector, setSelectedSector] = useState(null);
  const t = getT(lang);

  // Default to selecting the first sector to populate the Bloomberg-style panel on load
  const activeSector = selectedSector || sectors[0];

  return (
    <section className="module">
      <div className="section-header">
        <div className="section-icon icon-heatmap">🔥</div>
        <div>
          <div className="section-title">{t('heatmapTitle')}</div>
          <div className="section-desc">{t('heatmapDesc')}</div>
        </div>
      </div>

      <div className="heatmap-container" style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', alignItems: 'stretch' }}>
        {/* Left side: Heatmap cards grid */}
        <div className="heatmap-main" style={{ flex: '3 1 600px', minWidth: '320px' }}>
          <div className="heatmap-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
            {sectors.map(sector => (
              <SectorCard 
                key={sector.name} 
                sector={sector} 
                lang={lang} 
                isSelected={activeSector && activeSector.name === sector.name}
                onClick={() => setSelectedSector(sector)}
              />
            ))}
          </div>
        </div>

        {/* Right side: Bloomberg-style analysis detail panel */}
        {activeSector && (
          <div className="heatmap-sidebar" style={{ flex: '1 1 350px', minWidth: '320px', display: 'flex', flexDirection: 'column' }}>
            <SectorDetailPanel 
              sector={activeSector} 
              lang={lang} 
              onClose={() => setSelectedSector(null)} 
            />
          </div>
        )}
      </div>
    </section>
  );
}

function SectorCard({ sector, lang, isSelected, onClick }) {
  const t = getT(lang);
  
  let sentIcon = t('resonanceNeutral');
  let sentClass = "neutral";
  let sentTitle = t('resonanceNeutralDesc');
  if (sector.avg_sentiment > 0.15) {
    sentIcon = t('resonancePos');
    sentClass = "pos";
    sentTitle = t('resonancePosDesc');
  } else if (sector.avg_sentiment < -0.15) {
    sentIcon = t('resonanceNeg');
    sentClass = "neg";
    sentTitle = t('resonanceNegDesc');
  }

  const translatedSignal = SIGNAL_MAP[lang]?.[sector.signal] || sector.signal;

  // Count catalysts to show a count pill instead of full lists
  const riskCount = sector.matched_risks?.length || 0;
  const oppCount = sector.matched_opportunities?.length || 0;
  const defCount = sector.matched_defensive?.length || 0;
  const totalCatalysts = riskCount + oppCount + defCount;

  return (
    <div 
      className={`sector-card ${sector.zone} ${isSelected ? 'selected' : ''}`}
      onClick={onClick}
      style={{ 
        cursor: 'pointer', 
        borderColor: isSelected ? 'var(--cyan)' : 'var(--border)', 
        boxShadow: isSelected ? '0 0 15px rgba(99, 179, 237, 0.25)' : '',
        transform: isSelected ? 'translateY(-2px)' : 'none'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div className="sector-name" style={{ marginRight: '0.4rem' }}>{formatSectorName(sector.name, lang)}</div>
        {totalCatalysts > 0 && (
          <span style={{ 
            fontSize: '0.62rem', 
            padding: '0.05rem 0.3rem', 
            borderRadius: '10px', 
            background: riskCount > 0 ? 'rgba(249, 115, 22, 0.15)' : 'rgba(34, 217, 138, 0.15)',
            color: riskCount > 0 ? 'var(--orange)' : 'var(--green)',
            fontWeight: 700,
            border: '1px solid rgba(255,255,255,0.05)',
            flexShrink: 0
          }} title={`${totalCatalysts} Catalysts matched`}>
            {totalCatalysts}
          </span>
        )}
      </div>

      <div className="sector-card-sub">
        <span className={`sector-signal ${sector.zone}`}>{translatedSignal}</span>
        <span className={`sector-sent-badge ${sentClass}`} title={sentTitle}>{sentIcon}</span>
      </div>

      <div className="sector-heat-bar">
        <div
          className={`sector-heat-fill ${sector.zone}`}
          style={{ width: `${sector.heat_score}%` }}
        />
      </div>

      <div className="sector-stats">
        <div>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-2)', marginBottom: '0.15rem' }}>{t('avgChg')}</div>
          <div className={`stat-val ${sector.avg_chg >= 0 ? 'pos' : 'neg'}`}>
            {sector.avg_chg >= 0 ? '+' : ''}{sector.avg_chg.toFixed(1)}%
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-2)', marginBottom: '0.15rem' }}>{t('volRatioAvg')}</div>
          <div className="stat-val" style={{ color: sector.avg_vol_ratio >= 1.5 ? 'var(--gold)' : 'var(--text-1)' }}>
            {sector.avg_vol_ratio.toFixed(2)}x
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-2)', marginBottom: '0.15rem' }}>{t('heatScore')}</div>
          <div className="stat-val" style={{ color: 'var(--text-1)' }}>{sector.heat_score}</div>
        </div>
      </div>

      <div style={{ marginTop: '0.6rem', fontSize: '0.72rem', color: 'var(--text-2)', display: 'flex', gap: '0.5rem' }}>
        <span style={{ color: 'var(--green)' }}>{t('upCount')} {sector.up_count}</span>
        <span style={{ color: 'var(--red)' }}>{t('downCount')} {sector.down_count}</span>
        <span>/ {sector.up_count + sector.down_count} {t('stocksUnit')}</span>
      </div>
    </div>
  );
}

function SectorDetailPanel({ sector, lang, onClose }) {
  const t = getT(lang);
  const translatedSignal = SIGNAL_MAP[lang]?.[sector.signal] || sector.signal;
  
  return (
    <div className="sector-detail-panel" style={{
      background: 'var(--bg-card)',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-md)',
      padding: '1.25rem',
      position: 'relative',
      boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
      height: '500px',
      display: 'flex',
      flexDirection: 'column',
      gap: '1rem',
      borderLeft: '4px solid var(--cyan)',
      boxSizing: 'border-box',
      overflow: 'hidden'
    }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-1)', margin: 0 }}>
            {formatSectorName(sector.name, lang)}
          </h3>
          <span className={`sector-signal ${sector.zone}`} style={{ fontSize: '0.75rem', marginTop: '0.2rem', display: 'inline-block', marginBottom: 0 }}>
            {translatedSignal}
          </span>
        </div>
        <button 
          onClick={onClose}
          style={{
            background: 'rgba(255,255,255,0.05)',
            border: 'none',
            color: 'var(--text-2)',
            borderRadius: '50%',
            width: '24px',
            height: '24px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '0.75rem'
          }}
          title={lang === 'zh' ? '关闭' : 'Close'}
        >
          ✕
        </button>
      </div>

      {/* Progress Score */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-2)', marginBottom: '0.35rem' }}>
          <span>{t('heatScore')}</span>
          <span className="font-mono" style={{ fontWeight: 700, color: 'var(--text-1)' }}>{sector.heat_score}/100</span>
        </div>
        <div className="sector-heat-bar" style={{ marginBottom: 0 }}>
          <div
            className={`sector-heat-fill ${sector.zone}`}
            style={{ width: `${sector.heat_score}%` }}
          />
        </div>
      </div>

      {/* Detailed Sector Metrics */}
      <div className="sector-detail-stats" style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '0.5rem',
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(255,255,255,0.04)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.5rem',
        textAlign: 'center'
      }}>
        <div>
          <div style={{ fontSize: '0.62rem', color: 'var(--text-2)', marginBottom: '0.15rem' }}>{t('avgChg')}</div>
          <div className={`stat-val ${sector.avg_chg >= 0 ? 'pos' : 'neg'}`} style={{ fontSize: '0.8rem' }}>
            {sector.avg_chg >= 0 ? '+' : ''}{sector.avg_chg.toFixed(2)}%
          </div>
        </div>
        <div>
          <div style={{ fontSize: '0.62rem', color: 'var(--text-2)', marginBottom: '0.15rem' }}>{t('volRatioAvg')}</div>
          <div className="stat-val" style={{ fontSize: '0.8rem', color: 'var(--text-1)' }}>
            {sector.avg_vol_ratio.toFixed(2)}x
          </div>
        </div>
        <div>
          <div style={{ fontSize: '0.62rem', color: 'var(--text-2)', marginBottom: '0.15rem' }}>5D RS</div>
          <div className="stat-val" style={{ fontSize: '0.8rem', color: sector.avg_rs_5d >= 1.0 ? 'var(--green)' : 'var(--text-2)' }}>
            {sector.avg_rs_5d.toFixed(3)}
          </div>
        </div>
      </div>

      {/* Matched Risks & Strategic Recommendations */}
      <div className="sector-detail-recs custom-scrollbar" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.8rem', paddingRight: '0.3rem' }}>
        
        {/* Risks */}
        {sector.matched_risks && sector.matched_risks.length > 0 && (
          <div>
            <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--orange)', borderBottom: '1px solid rgba(249, 115, 22, 0.15)', paddingBottom: '0.2rem', marginBottom: '0.4rem' }}>
              ⚠️ {t('risksSectionTitle')}
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {sector.matched_risks.map((risk, idx) => (
                <div key={idx} style={{ background: 'rgba(249, 115, 22, 0.03)', border: '1px solid rgba(249, 115, 22, 0.08)', borderRadius: '4px', padding: '0.45rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-1)' }}>{translateDynamic(risk.title, lang)}</span>
                    <span className="risk-detail-badge" style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem', borderRadius: '3px', background: 'rgba(249, 115, 22, 0.12)', color: 'var(--orange)' }}>
                      {translateDynamic(risk.impact, lang)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-2)', lineHeight: 1.3 }}>
                    <strong style={{ color: 'var(--cyan)' }}>{t('mitigationLabel')}:</strong> {translateDynamic(risk.mitigation, lang)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Opportunities */}
        {sector.matched_opportunities && sector.matched_opportunities.length > 0 && (
          <div>
            <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--green)', borderBottom: '1px solid rgba(34, 217, 138, 0.15)', paddingBottom: '0.2rem', marginBottom: '0.4rem' }}>
              📈 {t('oppsSectionTitle')}
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {sector.matched_opportunities.map((opp, idx) => (
                <div key={idx} style={{ background: 'rgba(34, 217, 138, 0.03)', border: '1px solid rgba(34, 217, 138, 0.08)', borderRadius: '4px', padding: '0.45rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-1)' }}>{translateDynamic(opp.title, lang)}</span>
                    {opp.timeframe && (
                      <span style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem', borderRadius: '3px', background: 'rgba(34, 217, 138, 0.08)', color: 'var(--green)' }}>{translateDynamic(opp.timeframe, lang)}</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-2)', lineHeight: 1.3 }}>
                    {translateDynamic(opp.description, lang)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Defensive */}
        {sector.matched_defensive && sector.matched_defensive.length > 0 && (
          <div>
            <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--cyan)', borderBottom: '1px solid rgba(99, 179, 237, 0.15)', paddingBottom: '0.2rem', marginBottom: '0.4rem' }}>
              🛡️ {t('defSectionTitle')}
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              {sector.matched_defensive.map((def, idx) => (
                <div key={idx} style={{ background: 'rgba(99, 179, 237, 0.03)', border: '1px solid rgba(99, 179, 237, 0.08)', borderRadius: '4px', padding: '0.45rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.2rem' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-1)' }}>{translateDynamic(def.title, lang)}</span>
                    {def.timeframe && (
                      <span style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem', borderRadius: '3px', background: 'rgba(99, 179, 237, 0.08)', color: 'var(--cyan)' }}>{translateDynamic(def.timeframe, lang)}</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-2)', lineHeight: 1.3 }}>
                    {translateDynamic(def.description, lang)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Constituent Stocks */}
        {sector.stocks && sector.stocks.length > 0 && (
          <div>
            <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-1)', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', paddingBottom: '0.2rem', marginBottom: '0.4rem' }}>
              📋 {lang === 'zh' ? '成分股详情' : 'Constituents'}
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              {sector.stocks.map((stock, idx) => {
                const s_signal = SIGNAL_MAP[lang]?.[stock.signal] || stock.signal;
                return (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.7rem', padding: '0.25rem 0.4rem', background: 'rgba(255,255,255,0.01)', borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                    <span className="font-mono" style={{ fontWeight: 600, color: 'var(--cyan)' }}>{stock.symbol}</span>
                    <span style={{ color: 'var(--text-2)' }}>${stock.price}</span>
                    <span className={stock.chg_pct >= 0 ? 'pos' : 'neg'} style={{ fontWeight: 600 }}>
                      {stock.chg_pct >= 0 ? '+' : ''}{stock.chg_pct}%
                    </span>
                    <span style={{ 
                      fontSize: '0.6rem',
                      padding: '0.02rem 0.2rem', 
                      borderRadius: '3px', 
                      background: stock.zone === 'momentum' ? 'var(--green-soft)' : (stock.zone === 'accumulation' ? 'var(--gold-soft)' : 'rgba(255,255,255,0.03)'),
                      color: stock.zone === 'momentum' ? 'var(--green)' : (stock.zone === 'accumulation' ? 'var(--gold)' : 'var(--text-2)')
                    }}>
                      {s_signal}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
