import React from 'react';
import { formatSectorName } from '../utils/translations';

export default function BvStatsBreakdown({
  activeTab,
  lang,
  t,
  periods,
  computedStats,
  computedSectorStats,
  uniqueSectors,
  backtestData,
  portfolioPeriod,
  setPortfolioPeriod,
  returnType
}) {
  const getReturnClass = (val) => {
    if (val === null || val === undefined) return '';
    return val > 0 ? 'pos' : (val < 0 ? 'neg' : '');
  };

  const formatReturn = (val) => {
    if (val === null || val === undefined) return '-';
    return `${val > 0 ? '+' : ''}${val.toFixed(2)}%`;
  };

  return (
    <div className="module" style={{ height: '100%' }}>
      <div className="section-header" style={{ marginBottom: '1rem' }}>
        <div className="section-icon">
          {activeTab === 'stock' ? '📈' : (activeTab === 'sector' ? '📂' : '💼')}
        </div>
        <div>
          <div className="section-title">
            {activeTab === 'stock' && t('radarAccuracy')}
            {activeTab === 'sector' && (lang === 'zh' ? '核心板块回测胜率' : 'Sector Core Win Rates')}
            {activeTab === 'portfolio' && (lang === 'zh' ? '组合业绩详情' : 'Portfolio Metrics Details')}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        {activeTab === 'stock' && !computedStats.isBear && (
          <>
            {/* Momentum confirmation */}
            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '1rem', borderRadius: 'var(--radius-sm)' }}>
              <h4 style={{ margin: '0 0 0.75rem 0', color: 'var(--green)', fontSize: '0.85rem', fontWeight: 700, borderBottom: '1px solid rgba(34, 217, 138, 0.15)', paddingBottom: '0.3rem' }}>
                🚀 {t('momentumZone')}
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
                {periods.map(p => {
                  const data = computedStats.by_zone['momentum']?.[p] || { win_rate: 0, avg_return: 0 };
                  return (
                    <div key={p}>
                      <div style={{ fontSize: '0.62rem', color: 'var(--text-2)', textTransform: 'uppercase' }}>{p}</div>
                      <div className="font-mono" style={{ fontSize: '0.85rem', fontWeight: 700, margin: '0.15rem 0' }}>{data.win_rate}%</div>
                      <div className={`font-mono ${getReturnClass(data.avg_return)}`} style={{ fontSize: '0.7rem' }}>{formatReturn(data.avg_return)}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Capital Accumulation */}
            <div style={{ background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '1rem', borderRadius: 'var(--radius-sm)' }}>
              <h4 style={{ margin: '0 0 0.75rem 0', color: 'var(--gold)', fontSize: '0.85rem', fontWeight: 700, borderBottom: '1px solid rgba(246, 201, 14, 0.15)', paddingBottom: '0.3rem' }}>
                ◉ {t('accumZone')}
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
                {periods.map(p => {
                  const data = computedStats.by_zone['accumulation']?.[p] || { win_rate: 0, avg_return: 0 };
                  return (
                    <div key={p}>
                      <div style={{ fontSize: '0.62rem', color: 'var(--text-2)', textTransform: 'uppercase' }}>{p}</div>
                      <div className="font-mono" style={{ fontSize: '0.85rem', fontWeight: 700, margin: '0.15rem 0' }}>{data.win_rate}%</div>
                      <div className={`font-mono ${getReturnClass(data.avg_return)}`} style={{ fontSize: '0.7rem' }}>{formatReturn(data.avg_return)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* Bear Mode Zone Breakdown */}
        {activeTab === 'stock' && computedStats.isBear && (
          <>
            {/* Distribution Zone */}
            <div style={{ background: 'rgba(231,76,60,0.03)', border: '1px solid rgba(231,76,60,0.15)', padding: '1rem', borderRadius: 'var(--radius-sm)' }}>
              <h4 style={{ margin: '0 0 0.75rem 0', color: 'var(--red, #e74c3c)', fontSize: '0.85rem', fontWeight: 700, borderBottom: '1px solid rgba(231,76,60,0.2)', paddingBottom: '0.3rem' }}>
                ⚠️ {t('distributionZone')}
                <span style={{ fontSize: '0.68rem', fontWeight: 400, marginLeft: '0.5rem', color: 'var(--text-3)' }}>
                  {lang === 'zh' ? '（空方胜率：股价实际下跌=胜）' : '(Bear Win Rate: price fell = correct)'}
                </span>
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
                {periods.map(p => {
                  const data = computedStats.by_zone['distribution']?.[p] || { win_rate: 0, avg_return: 0, sample_size: 0 };
                  return (
                    <div key={p}>
                      <div style={{ fontSize: '0.62rem', color: 'var(--text-2)', textTransform: 'uppercase' }}>{p}</div>
                      <div className="font-mono" style={{ fontSize: '0.85rem', fontWeight: 700, margin: '0.15rem 0', color: data.win_rate >= 50 ? 'var(--red, #e74c3c)' : 'var(--text-1)' }}>{data.win_rate}%</div>
                      <div className={`font-mono ${getReturnClass(data.avg_return)}`} style={{ fontSize: '0.7rem' }}>{formatReturn(data.avg_return)}</div>
                      <div style={{ fontSize: '0.58rem', color: 'var(--text-3)' }}>n={data.sample_size}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Distribution Lite Zone */}
            <div style={{ background: 'rgba(230,126,34,0.03)', border: '1px solid rgba(230,126,34,0.15)', padding: '1rem', borderRadius: 'var(--radius-sm)' }}>
              <h4 style={{ margin: '0 0 0.75rem 0', color: 'var(--orange, #e67e22)', fontSize: '0.85rem', fontWeight: 700, borderBottom: '1px solid rgba(230,126,34,0.2)', paddingBottom: '0.3rem' }}>
                🔶 {t('distributionLiteZone')}
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', textAlign: 'center' }}>
                {periods.map(p => {
                  const data = computedStats.by_zone['distribution_lite']?.[p] || { win_rate: 0, avg_return: 0, sample_size: 0 };
                  return (
                    <div key={p}>
                      <div style={{ fontSize: '0.62rem', color: 'var(--text-2)', textTransform: 'uppercase' }}>{p}</div>
                      <div className="font-mono" style={{ fontSize: '0.85rem', fontWeight: 700, margin: '0.15rem 0', color: data.win_rate >= 50 ? 'var(--orange, #e67e22)' : 'var(--text-1)' }}>{data.win_rate}%</div>
                      <div className={`font-mono ${getReturnClass(data.avg_return)}`} style={{ fontSize: '0.7rem' }}>{formatReturn(data.avg_return)}</div>
                      <div style={{ fontSize: '0.58rem', color: 'var(--text-3)' }}>n={data.sample_size}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'sector' && (
          // Sector core list breakdown
          <div className="custom-scrollbar" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '300px', overflowY: 'auto', paddingRight: '0.25rem' }}>
            {uniqueSectors.map(sec => {
              const secOverall = computedSectorStats.by_sector[sec];
              const d_10d = secOverall?.['10d'] || { win_rate: 0, avg_return: 0 };
              const d_5d = secOverall?.['5d'] || { win_rate: 0, avg_return: 0 };
              
              return (
                <div key={sec} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '0.6rem 0.8rem', borderRadius: '4px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--text-1)' }}>{formatSectorName(sec, lang)}</div>
                  <div style={{ display: 'flex', gap: '1rem', fontSize: '0.75rem', fontFamily: 'var(--mono)' }}>
                    <div>
                      <span style={{ color: 'var(--text-3)', marginRight: '0.25rem' }}>5D WR:</span>
                      <span style={{ fontWeight: 700, color: d_5d.win_rate >= 50 ? 'var(--green)' : 'var(--text-2)' }}>{d_5d.win_rate}%</span>
                    </div>
                    <div>
                      <span style={{ color: 'var(--text-3)', marginRight: '0.25rem' }}>10D Ret:</span>
                      <span className={getReturnClass(d_10d.avg_return)} style={{ fontWeight: 700 }}>{formatReturn(d_10d.avg_return)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'portfolio' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--cyan)' }}>
                {lang === 'zh' ? '持仓周期选择:' : 'Holding Period:'}
              </label>
              <div style={{ display: 'flex', gap: '2px', background: 'rgba(0,0,0,0.2)', padding: '2px', borderRadius: '4px', border: '1px solid var(--border)' }}>
                {periods.map(p => (
                  <button
                    key={p}
                    onClick={() => setPortfolioPeriod(p)}
                    style={{
                      background: portfolioPeriod === p ? 'var(--cyan)' : 'transparent',
                      color: portfolioPeriod === p ? 'black' : 'var(--text-2)',
                      border: 'none',
                      padding: '0.25rem 0.5rem',
                      fontSize: '0.7rem',
                      fontWeight: 600,
                      borderRadius: '3px',
                      cursor: 'pointer'
                    }}
                  >
                    {p.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* Show detailed metrics */}
            {(() => {
              const pStats = backtestData.portfolio_stats?.[portfolioPeriod] || {};
              const isExec = returnType === 'executable';
              
              const winRateVal = isExec ? pStats.win_rate_executable : pStats.win_rate;
              const avgRetVal = isExec ? pStats.avg_return_executable : pStats.avg_return;
              const avgAlphaVal = isExec ? pStats.avg_alpha_executable : pStats.avg_alpha;
              const maxDdVal = isExec ? pStats.max_drawdown_executable : pStats.max_drawdown;
              
              const avgRetGross = isExec ? pStats.avg_return_executable_gross : pStats.avg_return_gross;
              const avgAlphaGross = isExec ? pStats.avg_alpha_executable_gross : pStats.avg_alpha_gross;

              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '0.6rem 0.8rem', borderRadius: '4px' }}>
                    <span style={{ color: 'var(--text-2)', fontSize: '0.8rem' }}>{lang === 'zh' ? '等权组合胜率' : 'Portfolio Win Rate'}</span>
                    <span className="font-mono" style={{ fontWeight: 700, color: (winRateVal || 0) >= 50 ? 'var(--green)' : 'var(--text-1)', fontSize: '0.85rem' }}>{(winRateVal || 0).toFixed(2)}%</span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '0.6rem 0.8rem', borderRadius: '4px' }}>
                    <span style={{ color: 'var(--text-2)', fontSize: '0.8rem' }}>{lang === 'zh' ? '平均净收益 (已扣费)' : 'Avg Net Return'}</span>
                    <span className={`font-mono ${getReturnClass(avgRetVal)}`} style={{ fontWeight: 700, fontSize: '0.85rem' }}>{formatReturn(avgRetVal)}</span>
                  </div>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '0.6rem 0.8rem', borderRadius: '4px' }}>
                    <span style={{ color: 'var(--text-2)', fontSize: '0.8rem' }}>{lang === 'zh' ? '平均毛收益' : 'Avg Gross Return'}</span>
                    <span className={`font-mono ${getReturnClass(avgRetGross)}`} style={{ fontWeight: 700, fontSize: '0.85rem' }}>{formatReturn(avgRetGross)}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '0.6rem 0.8rem', borderRadius: '4px' }}>
                    <span style={{ color: 'var(--text-2)', fontSize: '0.8rem' }}>{lang === 'zh' ? '平均行业 Alpha (已扣费)' : 'Avg Sector Alpha'}</span>
                    <span className={`font-mono ${getReturnClass(avgAlphaVal)}`} style={{ fontWeight: 700, fontSize: '0.85rem' }}>{formatReturn(avgAlphaVal)}</span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', background: 'rgba(255,255,255,0.01)', border: '1px solid rgba(255,255,255,0.03)', padding: '0.6rem 0.8rem', borderRadius: '4px' }}>
                    <span style={{ color: 'var(--text-2)', fontSize: '0.8rem' }}>{lang === 'zh' ? '组合最大回撤' : 'Portfolio Max Drawdown'}</span>
                    <span className="font-mono" style={{ fontWeight: 700, color: 'var(--red)', fontSize: '0.85rem' }}>{(maxDdVal || 0).toFixed(2)}%</span>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
