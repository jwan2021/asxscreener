import React, { useState, useMemo } from 'react';
import { getT, SIGNAL_MAP, formatSectorName } from '../utils/translations';

export default function BacktestView({ backtestData, lang }) {
  const t = getT(lang);

  if (!backtestData || backtestData.status === 'pending') {
    return (
      <div className="loading-screen" style={{ minHeight: '60vh' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>📊</div>
        <div className="loading-text" style={{ maxWidth: '400px', lineHeight: 1.5, textAlign: 'center' }}>
          {backtestData?.message || t('noBacktestData')}
        </div>
      </div>
    );
  }

  const { logs, sector_logs } = backtestData;

  // Active Tab state: 'stock' | 'sector'
  const [activeTab, setActiveTab] = useState('stock');

  // --- Date Range Bounds & Initialization ---
  const datesSorted = useMemo(() => {
    const sLogs = logs || [];
    const secLogs = sector_logs || [];
    const allDates = [...sLogs.map(l => l.date), ...secLogs.map(l => l.date)];
    if (allDates.length === 0) return [];
    return [...new Set(allDates)].sort();
  }, [logs, sector_logs]);

  const maxDateStr = datesSorted[datesSorted.length - 1] || new Date().toISOString().split('T')[0];
  
  const defaultStartDateStr = useMemo(() => {
    if (datesSorted.length === 0) return '';
    const maxDate = new Date(maxDateStr);
    maxDate.setDate(maxDate.getDate() - 30);
    return maxDate.toISOString().split('T')[0];
  }, [maxDateStr, datesSorted]);

  // --- Common Filters State ---
  const [filterDate, setFilterDate] = useState('');
  const [filterStartDate, setFilterStartDate] = useState(defaultStartDateStr);
  const [filterEndDate, setFilterEndDate] = useState(maxDateStr);

  // --- 1. Stock Specific States & Logic ---
  const [filterTicker, setFilterTicker] = useState('');
  
  const uniqueSymbols = useMemo(() => {
    if (!logs || logs.length === 0) return [];
    return [...new Set(logs.map(l => l.symbol))].sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    if (!logs) return [];
    return logs.filter(log => {
      const tickerMatch = !filterTicker || log.symbol.toUpperCase().includes(filterTicker.toUpperCase());
      const dateMatch = filterDate 
        ? log.date === filterDate
        : ((!filterStartDate || log.date >= filterStartDate) && (!filterEndDate || log.date <= filterEndDate));
      return tickerMatch && dateMatch;
    });
  }, [logs, filterTicker, filterDate, filterStartDate, filterEndDate]);

  const periods = ['1d', '3d', '5d', '10d'];

  const computedStats = useMemo(() => {
    const total = filteredLogs.length;
    const overall = {};
    periods.forEach(p => {
      const col = `ret_${p}`;
      const valid = filteredLogs.filter(l => l[col] !== null && l[col] !== undefined);
      if (valid.length > 0) {
        const wins = valid.filter(l => l[col] > 0).length;
        const win_rate = (wins / valid.length) * 100;
        const avg_return = valid.reduce((sum, l) => sum + l[col], 0) / valid.length;
        overall[p] = {
          win_rate: round(win_rate, 2),
          avg_return: round(avg_return, 2),
          sample_size: valid.length
        };
      } else {
        overall[p] = { win_rate: 0, avg_return: 0, sample_size: 0 };
      }
    });

    const by_zone = { momentum: {}, accumulation: {} };
    ['momentum', 'accumulation'].forEach(zone => {
      const zoneLogs = filteredLogs.filter(l => l.zone === zone);
      periods.forEach(p => {
        const col = `ret_${p}`;
        const valid = zoneLogs.filter(l => l[col] !== null && l[col] !== undefined);
        if (valid.length > 0) {
          const wins = valid.filter(l => l[col] > 0).length;
          const win_rate = (wins / valid.length) * 100;
          const avg_return = valid.reduce((sum, l) => sum + l[col], 0) / valid.length;
          by_zone[zone][p] = {
            win_rate: round(win_rate, 2),
            avg_return: round(avg_return, 2),
            sample_size: valid.length
          };
        } else {
          by_zone[zone][p] = { win_rate: 0, avg_return: 0, sample_size: 0 };
        }
      });
    });

    return { total, overall, by_zone };
  }, [filteredLogs]);


  // --- 2. Sector Specific States & Logic ---
  const [filterSector, setFilterSector] = useState('');

  const uniqueSectors = useMemo(() => {
    if (!sector_logs || sector_logs.length === 0) return [];
    return [...new Set(sector_logs.map(l => l.sector))].sort();
  }, [sector_logs]);

  const filteredSectorLogs = useMemo(() => {
    if (!sector_logs) return [];
    return sector_logs.filter(log => {
      const sectorMatch = !filterSector || log.sector.toLowerCase().includes(filterSector.toLowerCase());
      const dateMatch = filterDate 
        ? log.date === filterDate
        : ((!filterStartDate || log.date >= filterStartDate) && (!filterEndDate || log.date <= filterEndDate));
      return sectorMatch && dateMatch;
    });
  }, [sector_logs, filterSector, filterDate, filterStartDate, filterEndDate]);

  const computedSectorStats = useMemo(() => {
    const total = filteredSectorLogs.length;
    const overall = {};
    periods.forEach(p => {
      const col = `ret_${p}`;
      const valid = filteredSectorLogs.filter(l => l[col] !== null && l[col] !== undefined);
      if (valid.length > 0) {
        const wins = valid.filter(l => l[col] > 0).length;
        const win_rate = (wins / valid.length) * 100;
        const avg_return = valid.reduce((sum, l) => sum + l[col], 0) / valid.length;
        overall[p] = {
          win_rate: round(win_rate, 2),
          avg_return: round(avg_return, 2),
          sample_size: valid.length
        };
      } else {
        overall[p] = { win_rate: 0, avg_return: 0, sample_size: 0 };
      }
    });

    // Breakdown by sector
    const by_sector = {};
    uniqueSectors.forEach(sec => {
      by_sector[sec] = {};
      const secLogs = filteredSectorLogs.filter(l => l.sector === sec);
      periods.forEach(p => {
        const col = `ret_${p}`;
        const valid = secLogs.filter(l => l[col] !== null && l[col] !== undefined);
        if (valid.length > 0) {
          const wins = valid.filter(l => l[col] > 0).length;
          const win_rate = (wins / valid.length) * 100;
          const avg_return = valid.reduce((sum, l) => sum + l[col], 0) / valid.length;
          by_sector[sec][p] = {
            win_rate: round(win_rate, 2),
            avg_return: round(avg_return, 2),
            sample_size: valid.length
          };
        } else {
          by_sector[sec][p] = { win_rate: 0, avg_return: 0, sample_size: 0 };
        }
      });
    });

    return { total, overall, by_sector };
  }, [filteredSectorLogs, uniqueSectors]);


  // Helper utilities
  function round(value, decimals) {
    return Number(Math.round(value + 'e' + decimals) + 'e-' + decimals);
  }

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

  // SVG Chart rendering
  const chartWidth = 600;
  const chartHeight = 220;
  const chartPadding = { top: 20, right: 30, bottom: 30, left: 50 };

  const getChartPoints = (dataDict) => {
    if (!dataDict) return '';
    const vals = periods.map(p => dataDict[p]?.avg_return || 0.0);
    const minVal = Math.min(...vals, 0.0) - 1.0;
    const maxVal = Math.max(...vals, 0.0) + 1.0;
    const range = maxVal - minVal || 1.0;

    return vals.map((val, idx) => {
      const x = chartPadding.left + (idx / (periods.length - 1)) * (chartWidth - chartPadding.left - chartPadding.right);
      const y = chartPadding.top + (1 - (val - minVal) / range) * (chartHeight - chartPadding.top - chartPadding.bottom);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
  };

  return (
    <div className="backtest-view" style={{ display: 'flex', flexDirection: 'column', gap: '2rem', padding: '1.5rem 0' }}>
      
      {/* 1. Header description */}
      <div className="module" style={{ padding: '1.5rem', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--cyan)', margin: '0 0 0.5rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span>📊</span> {t('backtestTitle')}
        </h2>
        <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-2)', lineHeight: 1.5 }}>
          {lang === 'zh' ? '回测 180 天内模型发出交易提示后，在 1D、3D、5D、10D 持仓周期下的胜率与收益统计' : t('backtestSub')}
        </p>
      </div>

      {/* Tabs Selector */}
      <div style={{ display: 'flex', gap: '0.5rem', background: 'rgba(255,255,255,0.02)', padding: '0.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', width: 'fit-content' }}>
        <button 
          onClick={() => setActiveTab('stock')}
          style={{
            background: activeTab === 'stock' ? 'var(--cyan)' : 'transparent',
            border: 'none',
            color: activeTab === 'stock' ? 'black' : 'var(--text-2)',
            fontSize: '0.85rem',
            fontWeight: 700,
            cursor: 'pointer',
            padding: '0.45rem 1.2rem',
            borderRadius: 'var(--radius-sm)',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem'
          }}
        >
          <span>📈</span> {lang === 'zh' ? '个股信号回测' : 'Stock Backtest'}
        </button>
        <button 
          onClick={() => setActiveTab('sector')}
          style={{
            background: activeTab === 'sector' ? 'var(--cyan)' : 'transparent',
            border: 'none',
            color: activeTab === 'sector' ? 'black' : 'var(--text-2)',
            fontSize: '0.85rem',
            fontWeight: 700,
            cursor: 'pointer',
            padding: '0.45rem 1.2rem',
            borderRadius: 'var(--radius-sm)',
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem'
          }}
        >
          <span>📂</span> {lang === 'zh' ? '板块信号回测' : 'Sector Backtest'}
        </button>
      </div>

      {/* 2. Dynamic Filter Panel */}
      <div className="filter-panel" style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '1rem',
        padding: '1rem 1.25rem',
        background: 'var(--bg-card)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
        alignItems: 'center'
      }}>
        {/* Ticker Input (Only Stock Tab) */}
        {activeTab === 'stock' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-2)', fontWeight: 600 }}>
              {lang === 'zh' ? '输入/选择股票代码' : 'Stock Symbol'}
            </label>
            <input 
              type="text" 
              placeholder="e.g. CBA" 
              value={filterTicker} 
              onChange={(e) => setFilterTicker(e.target.value)} 
              list="ticker-list"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                padding: '0.4rem 0.6rem',
                color: 'white',
                fontSize: '0.8rem',
                fontFamily: 'var(--mono)',
                width: '150px'
              }}
            />
            <datalist id="ticker-list">
              {uniqueSymbols.map(sym => <option key={sym} value={sym} />)}
            </datalist>
          </div>
        )}

        {/* Sector Input (Only Sector Tab) */}
        {activeTab === 'sector' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-2)', fontWeight: 600 }}>
              {lang === 'zh' ? '输入/选择板块名称' : 'Sector Name'}
            </label>
            <input 
              type="text" 
              placeholder="e.g. Mining" 
              value={filterSector} 
              onChange={(e) => setFilterSector(e.target.value)} 
              list="sector-filter-list"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                padding: '0.4rem 0.6rem',
                color: 'white',
                fontSize: '0.8rem',
                width: '180px'
              }}
            />
            <datalist id="sector-filter-list">
              {uniqueSectors.map(sec => <option key={sec} value={formatSectorName(sec, lang)} />)}
            </datalist>
          </div>
        )}

        {/* Specific Date Filter */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label style={{ fontSize: '0.72rem', color: 'var(--text-2)', fontWeight: 600 }}>
            {lang === 'zh' ? '信号出现日期' : 'Signal Date'}
          </label>
          <input 
            type="date" 
            value={filterDate} 
            onChange={(e) => setFilterDate(e.target.value)} 
            list="signal-date-list"
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '0.4rem 0.6rem',
              color: 'white',
              fontSize: '0.8rem',
              fontFamily: 'var(--mono)',
              width: '150px'
            }}
          />
          <datalist id="signal-date-list">
            {datesSorted.map(d => <option key={d} value={d} />)}
          </datalist>
        </div>

        {/* Start Date */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label style={{ fontSize: '0.72rem', color: filterDate ? 'var(--text-3)' : 'var(--text-2)', fontWeight: 600 }}>
            {lang === 'zh' ? '开始日期' : 'Start Date'}
          </label>
          <input 
            type="date" 
            value={filterStartDate} 
            onChange={(e) => setFilterStartDate(e.target.value)} 
            disabled={!!filterDate}
            style={{
              background: filterDate ? 'rgba(255,255,255,0.01)' : 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '0.4rem 0.6rem',
              color: filterDate ? 'var(--text-3)' : 'white',
              fontSize: '0.8rem',
              fontFamily: 'var(--mono)',
              opacity: filterDate ? 0.5 : 1,
              cursor: filterDate ? 'not-allowed' : 'auto'
            }}
          />
        </div>

        {/* End Date */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label style={{ fontSize: '0.72rem', color: filterDate ? 'var(--text-3)' : 'var(--text-2)', fontWeight: 600 }}>
            {lang === 'zh' ? '结束日期' : 'End Date'}
          </label>
          <input 
            type="date" 
            value={filterEndDate} 
            onChange={(e) => setFilterEndDate(e.target.value)} 
            disabled={!!filterDate}
            style={{
              background: filterDate ? 'rgba(255,255,255,0.01)' : 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '0.4rem 0.6rem',
              color: filterDate ? 'var(--text-3)' : 'white',
              fontSize: '0.8rem',
              fontFamily: 'var(--mono)',
              opacity: filterDate ? 0.5 : 1,
              cursor: filterDate ? 'not-allowed' : 'auto'
            }}
          />
        </div>

        {/* Reset button */}
        <button 
          onClick={() => {
            setFilterTicker('');
            setFilterSector('');
            setFilterDate('');
            setFilterStartDate(defaultStartDateStr);
            setFilterEndDate(maxDateStr);
          }}
          style={{
            alignSelf: 'flex-end',
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid var(--border)',
            color: 'var(--text-1)',
            padding: '0.45rem 1rem',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '0.8rem',
            transition: 'background 0.2s'
          }}
          onMouseEnter={(e) => e.target.style.background = 'rgba(255,255,255,0.1)'}
          onMouseLeave={(e) => e.target.style.background = 'rgba(255,255,255,0.05)'}
        >
          {lang === 'zh' ? '重置' : 'Reset'}
        </button>
      </div>

      {/* 3. Overall Stats Cards Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
        
        {/* Card: Total signals */}
        <div className="metric-card" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '1.25rem', borderLeft: '4px solid var(--border)' }}>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-2)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>{t('totalSignalsLabel')}</div>
          <div className="font-mono" style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-1)' }}>
            {activeTab === 'stock' ? computedStats.total : computedSectorStats.total}
          </div>
          <div style={{ fontSize: '0.68rem', color: 'var(--text-3)', marginTop: '0.35rem' }}>Filtered signal events</div>
        </div>

        {/* Cards for periods */}
        {periods.map(p => {
          const stats = activeTab === 'stock' 
            ? (computedStats.overall[p] || { win_rate: 0, avg_return: 0, sample_size: 0 })
            : (computedSectorStats.overall[p] || { win_rate: 0, avg_return: 0, sample_size: 0 });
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
            </div>
          );
        })}
      </div>

      {/* 4. Zone/Sector Breakdown Table & SVG Curves */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem', alignItems: 'stretch' }}>
        
        {/* Left column: Breakdown metrics */}
        <div className="module" style={{ height: '100%' }}>
          <div className="section-header" style={{ marginBottom: '1rem' }}>
            <div className="section-icon">{activeTab === 'stock' ? '📈' : '📂'}</div>
            <div>
              <div className="section-title">{activeTab === 'stock' ? t('radarAccuracy') : (lang === 'zh' ? '核心板块回测胜率' : 'Sector Core Win Rates')}</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            {activeTab === 'stock' ? (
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
            ) : (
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
          </div>
        </div>

        {/* Right column: SVG Returns Curves Visual */}
        <div className="module" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div className="section-header" style={{ marginBottom: '1rem' }}>
            <div className="section-icon">📊</div>
            <div>
              <div className="section-title">{lang === 'zh' ? '平均持仓收益曲线' : 'Average Holding Period Returns'}</div>
            </div>
          </div>
          
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} style={{ width: '100%', height: 'auto', background: 'rgba(0,0,0,0.1)', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.02)' }}>
              {/* Grid Lines */}
              <line x1={chartPadding.left} y1={chartHeight / 2} x2={chartWidth - chartPadding.right} y2={chartHeight / 2} stroke="rgba(255,255,255,0.06)" strokeDasharray="3,3" />
              <line x1={chartPadding.left} y1={chartPadding.top} x2={chartPadding.left} y2={chartHeight - chartPadding.bottom} stroke="var(--border)" />
              <line x1={chartPadding.left} y1={chartHeight - chartPadding.bottom} x2={chartWidth - chartPadding.right} y2={chartHeight - chartPadding.bottom} stroke="var(--border)" />

              {/* Draw curves */}
              {activeTab === 'stock' ? (
                <>
                  {computedStats.by_zone['momentum'] && (
                    <polyline
                      fill="none"
                      stroke="var(--green)"
                      strokeWidth="3"
                      points={getChartPoints(computedStats.by_zone['momentum'])}
                      style={{ filter: 'drop-shadow(0 0 5px rgba(34, 217, 138, 0.4))' }}
                    />
                  )}
                  {computedStats.by_zone['accumulation'] && (
                    <polyline
                      fill="none"
                      stroke="var(--gold)"
                      strokeWidth="3"
                      points={getChartPoints(computedStats.by_zone['accumulation'])}
                      style={{ filter: 'drop-shadow(0 0 5px rgba(246, 201, 14, 0.4))' }}
                    />
                  )}
                </>
              ) : (
                // Sector curve (overall filtered)
                <polyline
                  fill="none"
                  stroke="var(--cyan)"
                  strokeWidth="3"
                  points={getChartPoints(computedSectorStats.overall)}
                  style={{ filter: 'drop-shadow(0 0 5px rgba(2, 239, 239, 0.4))' }}
                />
              )}

              {/* Dots on line vertices */}
              {periods.map((p, idx) => {
                const x = chartPadding.left + (idx / (periods.length - 1)) * (chartWidth - chartPadding.left - chartPadding.right);
                return (
                  <g key={p}>
                    <text x={x} y={chartHeight - 10} fill="var(--text-3)" fontSize="10" textAnchor="middle" fontFamily="var(--mono)">{p.toUpperCase()}</text>
                  </g>
                );
              })}
            </svg>
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center', marginTop: '0.75rem', fontSize: '0.75rem' }}>
            {activeTab === 'stock' ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ display: 'inline-block', width: '10px', height: '10px', backgroundColor: 'var(--green)', borderRadius: '50%' }} />
                  <span style={{ color: 'var(--text-2)' }}>{t('momentumZone')}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ display: 'inline-block', width: '10px', height: '10px', backgroundColor: 'var(--gold)', borderRadius: '50%' }} />
                  <span style={{ color: 'var(--text-2)' }}>{t('accumZone')}</span>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <span style={{ display: 'inline-block', width: '10px', height: '10px', backgroundColor: 'var(--cyan)', borderRadius: '50%' }} />
                <span style={{ color: 'var(--text-2)' }}>{lang === 'zh' ? '筛选板块综合平均收益' : 'Selected Sector Avg Return'}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5. Historical Signal Log Table */}
      <div className="module">
        <div className="section-header" style={{ marginBottom: '1.2rem' }}>
          <div className="section-icon">📋</div>
          <div>
            <div className="section-title">{activeTab === 'stock' ? t('historicalLogsTitle') : (lang === 'zh' ? '板块历史推荐日志' : 'Sector History Logs')}</div>
          </div>
        </div>

        <div style={{ overflowX: 'auto' }}>
          {activeTab === 'stock' ? (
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
                      <td className={`font-mono ${getReturnClass(log.ret_1d)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(log.ret_1d)}
                      </td>
                      <td className={`font-mono ${getReturnClass(log.ret_3d)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(log.ret_3d)}
                      </td>
                      <td className={`font-mono ${getReturnClass(log.ret_5d)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(log.ret_5d)}
                      </td>
                      <td className={`font-mono ${getReturnClass(log.ret_10d)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(log.ret_10d)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            // Sector Tab Table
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
                      <td className={`font-mono ${getReturnClass(log.ret_1d)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(log.ret_1d)}
                      </td>
                      <td className={`font-mono ${getReturnClass(log.ret_3d)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(log.ret_3d)}
                      </td>
                      <td className={`font-mono ${getReturnClass(log.ret_5d)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(log.ret_5d)}
                      </td>
                      <td className={`font-mono ${getReturnClass(log.ret_10d)}`} style={{ padding: '0.75rem 1rem', textAlign: 'right', fontWeight: 600 }}>
                        {formatReturn(log.ret_10d)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {((activeTab === 'stock' ? filteredLogs.length : filteredSectorLogs.length) > 100) && (
            <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-3)', fontSize: '0.75rem' }}>
              {lang === 'zh' 
                ? `已截断显示，上方仅展示最新的 100 条信号（当前共筛选出 ${activeTab === 'stock' ? filteredLogs.length : filteredSectorLogs.length} 条记录）` 
                : `Showing latest 100 signals (Filtered ${activeTab === 'stock' ? filteredLogs.length : filteredSectorLogs.length} records total)`
              }
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
