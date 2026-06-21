import React from 'react';

export default function BvMetricCardGrid({
  activeTab,
  lang,
  t,
  computedStats,
  computedSectorStats,
  backtestData,
  periods,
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

  const getConfidenceBadge = (size) => {
    const conf = size >= 100 ? 'high' : (size >= 50 ? 'medium' : 'low');
    const color = conf === 'high' ? 'var(--green)' : (conf === 'medium' ? 'var(--gold)' : 'var(--orange)');
    const label = lang === 'zh' 
      ? { high: '高置信度', medium: '中置信度', low: '低置信度' }[conf] 
      : { high: 'High Conf', medium: 'Med Conf', low: 'Low Conf' }[conf];
    return (
      <span style={{ 
        fontSize: '0.58rem', 
        padding: '0.05rem 0.25rem', 
        borderRadius: '3px', 
        background: 'rgba(255,255,255,0.03)', 
        border: `1px solid ${color}`, 
        color: color, 
        marginLeft: '0.4rem',
        fontWeight: 600,
        textTransform: 'none'
      }}>
        {label}
      </span>
    );
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
      
      {/* Card: Total signals / Portfolio Days */}
      <div className="metric-card" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '1.25rem', borderLeft: '4px solid var(--border)' }}>
        <div style={{ fontSize: '0.75rem', color: 'var(--text-2)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
          {activeTab === 'portfolio' 
            ? (lang === 'zh' ? '组合调仓天数' : 'Portfolio Days') 
            : t('totalSignalsLabel')}
        </div>
        <div className="font-mono" style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-1)' }}>
          {activeTab === 'stock' && computedStats.total}
          {activeTab === 'sector' && computedSectorStats.total}
          {activeTab === 'portfolio' && (backtestData.portfolio_logs?.length || 0)}
        </div>
        <div style={{ fontSize: '0.68rem', color: 'var(--text-3)', marginTop: '0.35rem' }}>
          {activeTab === 'portfolio' 
            ? (lang === 'zh' ? '有触发信号的调仓交易日' : 'Trading days with alerts') 
            : 'Filtered signal events'}
        </div>
      </div>

      {/* Cards for periods */}
      {periods.map(p => {
        let stats = { win_rate: 0, avg_return: 0, sample_size: 0, max_drawdown: 0 };
        if (activeTab === 'stock') {
          stats = computedStats.overall[p] || stats;
        } else if (activeTab === 'sector') {
          stats = computedSectorStats.overall[p] || stats;
        } else if (activeTab === 'portfolio') {
          const pStats = backtestData.portfolio_stats?.[p] || {};
          const isExec = returnType === 'executable';
          stats = {
            win_rate: isExec ? pStats.win_rate_executable : pStats.win_rate,
            avg_return: isExec ? pStats.avg_return_executable : pStats.avg_return,
            sample_size: pStats.sample_size || 0,
            max_drawdown: isExec ? pStats.max_drawdown_executable : pStats.max_drawdown
          };
        }

        return (
          <div key={p} className="metric-card" style={{ 
            background: 'var(--bg-card)', 
            border: '1px solid var(--border)', 
            borderRadius: 'var(--radius-md)', 
            padding: '1.25rem', 
            borderLeft: `4px solid ${stats.avg_return >= 0 ? 'var(--green)' : 'var(--red)'}` 
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--cyan)' }}>{p.toUpperCase()} {t('holdingDays')}</span>
              <div style={{ display: 'flex', alignItems: 'center' }}>
                <span className="font-mono" style={{ fontSize: '0.68rem', color: 'var(--text-3)' }}>N={stats.sample_size}</span>
                {stats.sample_size > 0 && getConfidenceBadge(stats.sample_size)}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
              <span className="font-mono" style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text-1)' }}>{stats.win_rate}%</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-2)' }}>Win</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.3rem', fontSize: '0.8rem' }}>
              <span style={{ color: 'var(--text-2)' }}>{t('avgReturnLabel')}:</span>
              <span className={`font-mono ${getReturnClass(stats.avg_return)}`} style={{ fontWeight: 700 }}>
                {formatReturn(stats.avg_return)}
              </span>
            </div>
            {activeTab === 'portfolio' && stats.max_drawdown !== undefined && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.2rem', fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '最大回撤' : 'Max DD'}:</span>
                <span className="font-mono" style={{ fontWeight: 600, color: 'var(--red)' }}>
                  {stats.max_drawdown.toFixed(2)}%
                </span>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
