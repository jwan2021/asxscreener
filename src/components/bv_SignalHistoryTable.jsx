import React from 'react';
import { SIGNAL_MAP, formatSectorName } from '../utils/translations';

export default function BvSignalHistoryTable({
  activeTab,
  lang,
  t,
  filteredLogs,
  filteredSectorLogs,
  backtestData,
  portfolioPeriod,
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

  const getLogReturnVal = (log, period) => {
    const key = returnType === 'executable' ? `ret_${period}_executable` : `ret_${period}`;
    return log[key];
  };

  return (
    <div className="module">
      <div className="section-header" style={{ marginBottom: '1.2rem' }}>
        <div className="section-icon">📋</div>
        <div>
          <div className="section-title">
            {activeTab === 'stock' && t('historicalLogsTitle')}
            {activeTab === 'sector' && (lang === 'zh' ? '板块历史推荐日志' : 'Sector History Logs')}
            {activeTab === 'portfolio' && (lang === 'zh' ? '组合调仓历史明细 (每日 Top 5)' : 'Portfolio Rebalancing Logs (Daily Top 5)')}
          </div>
        </div>
      </div>

      <div style={{ overflowX: 'auto' }}>
        {activeTab === 'stock' && (
          <table className="backtest-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-2)' }}>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '日期' : 'Date'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '代码' : 'Ticker'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '发出信号' : 'Signal'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '触发价' : 'Trigger Price'}</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>1D Hold</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>3D Hold</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>5D Hold</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>10D Hold</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.slice(0, 100).map((log, idx) => {
                const s_signal = SIGNAL_MAP[lang]?.[log.signal] || log.signal;
                return (
                  <tr key={idx} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.02)', background: idx % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                    <td className="font-mono" style={{ padding: '0.75rem 1rem', color: 'var(--text-2)' }}>{log.date}</td>
                    <td className="font-mono" style={{ padding: '0.75rem 1rem', fontWeight: 700, color: 'var(--cyan)' }}>{log.symbol}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span className={`zone-badge ${log.signal.includes('主升浪') ? 'momentum' : 'accumulation'}`} style={{ padding: '0.1rem 0.35rem', fontSize: '0.68rem', borderRadius: '3px' }}>
                        {s_signal}
                      </span>
                    </td>
                    <td className="font-mono" style={{ padding: '0.75rem 1rem' }}>${log.price.toFixed(2)}</td>
                    <td className={`font-mono ${getReturnClass(getLogReturnVal(log, '1d'))}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatReturn(getLogReturnVal(log, '1d'))}
                    </td>
                    <td className={`font-mono ${getReturnClass(getLogReturnVal(log, '3d'))}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatReturn(getLogReturnVal(log, '3d'))}
                    </td>
                    <td className={`font-mono ${getReturnClass(getLogReturnVal(log, '5d'))}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatReturn(getLogReturnVal(log, '5d'))}
                    </td>
                    <td className={`font-mono ${getReturnClass(getLogReturnVal(log, '10d'))}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatReturn(getLogReturnVal(log, '10d'))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {activeTab === 'sector' && (
          <table className="backtest-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-2)' }}>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '日期' : 'Date'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '板块名称' : 'Sector Name'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '板块信号' : 'Sector Signal'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '当日均涨幅' : 'Day Avg Return'}</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>1D Hold</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>3D Hold</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>5D Hold</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>10D Hold</th>
              </tr>
            </thead>
            <tbody>
              {filteredSectorLogs.slice(0, 100).map((log, idx) => {
                const s_signal = SIGNAL_MAP[lang]?.[log.signal] || log.signal;
                return (
                  <tr key={idx} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.02)', background: idx % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
                    <td className="font-mono" style={{ padding: '0.75rem 1rem', color: 'var(--text-2)' }}>{log.date}</td>
                    <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: 'var(--cyan)' }}>{formatSectorName(log.sector, lang)}</td>
                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span className={`zone-badge ${log.zone === 'hot' ? 'momentum' : 'accumulation'}`} style={{ padding: '0.1rem 0.35rem', fontSize: '0.68rem', borderRadius: '3px' }}>
                        {s_signal}
                      </span>
                    </td>
                    <td className={`font-mono ${getReturnClass(log.avg_chg)}`} style={{ padding: '0.75rem 1rem' }}>{formatReturn(log.avg_chg)}</td>
                    <td className={`font-mono ${getReturnClass(getLogReturnVal(log, '1d'))}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatReturn(getLogReturnVal(log, '1d'))}
                    </td>
                    <td className={`font-mono ${getReturnClass(getLogReturnVal(log, '3d'))}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatReturn(getLogReturnVal(log, '3d'))}
                    </td>
                    <td className={`font-mono ${getReturnClass(getLogReturnVal(log, '5d'))}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatReturn(getLogReturnVal(log, '5d'))}
                    </td>
                    <td className={`font-mono ${getReturnClass(getLogReturnVal(log, '10d'))}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                      {formatReturn(getLogReturnVal(log, '10d'))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {activeTab === 'portfolio' && (
          <table className="backtest-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-2)' }}>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '交易日期' : 'Date'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '股票代码' : 'Ticker'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '推荐信号' : 'Signal'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '综合评分' : 'Composite Score'}</th>
                <th style={{ padding: '0.75rem 1rem' }}>{lang === 'zh' ? '调仓触发价' : 'Trigger Price'}</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>{portfolioPeriod.toUpperCase()} {lang === 'zh' ? '持仓收益' : 'Return'}</th>
              </tr>
            </thead>
            <tbody>
              {(backtestData.portfolio_logs || []).slice(0, 50).flatMap((dayLog, dayIdx) => {
                return (dayLog.selections || []).map((sel, selIdx) => {
                  const s_signal = SIGNAL_MAP[lang]?.[sel.signal] || sel.signal;
                  const retKey = returnType === 'executable' ? `ret_${portfolioPeriod}_executable` : `ret_${portfolioPeriod}`;
                  const retVal = sel[retKey];
                  
                  return (
                    <tr 
                      key={`${dayLog.date}-${sel.symbol}`} 
                      style={{ 
                        borderBottom: selIdx === dayLog.selections.length - 1 ? '2px solid var(--border)' : '1px solid rgba(255, 255, 255, 0.02)',
                        background: dayIdx % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' 
                      }}
                    >
                      {selIdx === 0 ? (
                        <td 
                          className="font-mono" 
                          rowSpan={dayLog.selections.length} 
                          style={{ 
                            padding: '0.75rem 1rem', 
                            color: 'var(--text-1)', 
                            fontWeight: 700, 
                            verticalAlign: 'top',
                            borderRight: '1px solid rgba(255,255,255,0.05)' 
                          }}
                        >
                          {dayLog.date}
                        </td>
                      ) : null}
                      <td className="font-mono" style={{ padding: '0.75rem 1rem', fontWeight: 700, color: 'var(--cyan)' }}>{sel.symbol}</td>
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <span className={`zone-badge ${sel.signal.includes('主升浪') ? 'momentum' : 'accumulation'}`} style={{ padding: '0.1rem 0.35rem', fontSize: '0.68rem', borderRadius: '3px' }}>
                          {s_signal}
                        </span>
                      </td>
                      <td className="font-mono" style={{ padding: '0.75rem 1rem', color: 'var(--gold)', fontWeight: 600 }}>{sel.composite_score.toFixed(1)}</td>
                      <td className="font-mono" style={{ padding: '0.75rem 1rem' }}>${sel.price.toFixed(2)}</td>
                      <td className={`font-mono ${getReturnClass(retVal)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(retVal)}
                      </td>
                    </tr>
                  );
                });
              })}
            </tbody>
          </table>
        )}

        {/* Truncation warnings */}
        {activeTab === 'stock' && filteredLogs.length > 100 && (
          <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-3)', fontSize: '0.75rem' }}>
            {lang === 'zh' 
              ? `已截断显示，上方仅展示最新的 100 条信号（当前共筛选出 ${filteredLogs.length} 条记录）` 
              : `Showing latest 100 signals (Filtered ${filteredLogs.length} records total)`
            }
          </div>
        )}

        {activeTab === 'sector' && filteredSectorLogs.length > 100 && (
          <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-3)', fontSize: '0.75rem' }}>
            {lang === 'zh' 
              ? `已截断显示，上方仅展示最新的 100 条信号（当前共筛选出 ${filteredSectorLogs.length} 条记录）` 
              : `Showing latest 100 signals (Filtered ${filteredSectorLogs.length} records total)`
            }
          </div>
        )}

        {activeTab === 'portfolio' && (backtestData.portfolio_logs || []).length > 50 && (
          <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-3)', fontSize: '0.75rem' }}>
            {lang === 'zh' 
              ? `已截断显示，上方仅展示最新的 50 个交易日（当前共 ${(backtestData.portfolio_logs || []).length} 个交易日）` 
              : `Showing latest 50 days (Total ${(backtestData.portfolio_logs || []).length} portfolio days)`
            }
          </div>
        )}
      </div>
    </div>
  );
}
