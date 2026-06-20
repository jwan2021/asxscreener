import React, { useState, useMemo } from 'react';
import { getT, SIGNAL_MAP, formatSectorName } from '../utils/translations';

export default function BacktestView({ 
  backtestData, 
  lang, 
  versionsData = { latest: '', versions: [] }, 
  selectedVersion = '', 
  onVersionChange = () => {},
  backtestMode = 'audit',
  onModeChange = () => {}
}) {
  const t = getT(lang);

  if (!backtestData || backtestData.status === 'pending') {
    return (
      <div className="loading-screen" style={{ minHeight: '60vh' }}>
        <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>📊</div>
        <div className="loading-text" style={{ maxWidth: '400px', lineHeight: 1.5, textAlign: 'center' }}>
          {backtestData?.message || (lang === 'zh' ? '暂无当前模式的回测数据，请运行 analysis_engine.py 并在数据库中补充数据。' : 'No backtest data for this mode. Run analysis_engine.py to populate.')}
        </div>
      </div>
    );
  }

  const { logs, sector_logs } = backtestData;

  // Active Tab state: 'stock' | 'sector' | 'portfolio'
  const [activeTab, setActiveTab] = useState('stock');
  const [returnType, setReturnType] = useState('executable');
  const [portfolioPeriod, setPortfolioPeriod] = useState('5d');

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
    const isExec = returnType === 'executable';
    
    periods.forEach(p => {
      const col = isExec ? `ret_${p}_executable` : `ret_${p}`;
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
        const col = isExec ? `ret_${p}_executable` : `ret_${p}`;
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
  }, [filteredLogs, returnType]);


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
    const isExec = returnType === 'executable';
    
    periods.forEach(p => {
      const col = isExec ? `ret_${p}_executable` : `ret_${p}`;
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
        const col = isExec ? `ret_${p}_executable` : `ret_${p}`;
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
  }, [filteredSectorLogs, uniqueSectors, returnType]);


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

  const getLogReturnVal = (log, period) => {
    const key = returnType === 'executable' ? `ret_${period}_executable` : `ret_${period}`;
    return log[key];
  };

  const getPortfolioMinMax = (curveList) => {
    if (!curveList || curveList.length === 0) return { min: 90, max: 110 };
    const allVals = curveList.flatMap(item => [
      item.equity_theoretical || 100.0,
      item.equity_executable || 100.0,
      item.equity_benchmark || 100.0
    ]);
    const min = Math.min(...allVals, 98.0) - 2.0;
    const max = Math.max(...allVals, 102.0) + 2.0;
    return { min, max };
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
          {backtestMode === 'audit'
            ? (lang === 'zh' ? '已上线信号审计：评估生产环境数据库中记录的真实信号在发出后 1D、3D、5D、10D 后的持股表现。' : 'Signal Audit: Evaluates actual production signals recorded in database over subsequent holding periods.')
            : (lang === 'zh' ? '策略历史重放：以最新策略量化规则为基础，对过去两年历史交易数据进行滑动窗口重跑，模拟如果当时使用该规则会产生的信号与收益表现。' : 'Strategy Replay: Steps through 2-year daily historical records and simulates triggers of the current strategy rules, strictly avoiding look-ahead bias.')
          }
        </p>
      </div>

      {/* Backtesting Mode Selector (Audit vs Replay) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '1.5rem' }}>
        <button
          onClick={() => onModeChange('audit')}
          style={{
            background: backtestMode === 'audit' ? 'rgba(0, 212, 255, 0.08)' : 'transparent',
            border: '1px solid',
            borderColor: backtestMode === 'audit' ? 'var(--cyan)' : 'var(--border)',
            color: backtestMode === 'audit' ? 'var(--cyan)' : 'var(--text-2)',
            padding: '0.6rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            cursor: 'pointer',
            fontSize: '0.95rem',
            fontWeight: 700,
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            textAlign: 'left'
          }}
        >
          <span style={{ fontSize: '1.4rem' }}>🎯</span>
          <div>
            <div style={{ fontSize: '0.88rem', color: backtestMode === 'audit' ? 'var(--cyan)' : 'var(--text-1)' }}>
              {lang === 'zh' ? '已上线信号审计 (Audit)' : 'Signal Audit'}
            </div>
            <div style={{ fontSize: '0.68rem', fontWeight: 400, opacity: 0.8, marginTop: '0.15rem' }}>
              {lang === 'zh' ? '评估线上已生成信号的真实收益' : 'Actual performance of historical live signals'}
            </div>
          </div>
        </button>

        <button
          onClick={() => onModeChange('replay')}
          style={{
            background: backtestMode === 'replay' ? 'rgba(0, 212, 255, 0.08)' : 'transparent',
            border: '1px solid',
            borderColor: backtestMode === 'replay' ? 'var(--cyan)' : 'var(--border)',
            color: backtestMode === 'replay' ? 'var(--cyan)' : 'var(--text-2)',
            padding: '0.6rem 1.25rem',
            borderRadius: 'var(--radius-md)',
            cursor: 'pointer',
            fontSize: '0.95rem',
            fontWeight: 700,
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            textAlign: 'left'
          }}
        >
          <span style={{ fontSize: '1.4rem' }}>🔄</span>
          <div>
            <div style={{ fontSize: '0.88rem', color: backtestMode === 'replay' ? 'var(--cyan)' : 'var(--text-1)' }}>
              {lang === 'zh' ? '策略历史重放 (Replay)' : 'Strategy Replay'}
            </div>
            <div style={{ fontSize: '0.68rem', fontWeight: 400, opacity: 0.8, marginTop: '0.15rem' }}>
              {lang === 'zh' ? '使用新策略规则重跑 2 年历史数据' : 'Simulation of current rules over 2y price history'}
            </div>
          </div>
        </button>
      </div>

      {/* Tabs Selector */}
      <div style={{ display: 'flex', gap: '0.5rem', background: 'rgba(255,255,255,0.02)', padding: '0.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', width: 'fit-content' }}>
        <button 
          onClick={() => setActiveTab('stock')}
          title={lang === 'zh' ? '统计每个独立信号触发事件在未来持有 1D/3D/5D/10D 后的个股胜率与收益。用于评估“单一信号预测的准确度”。' : 'Stats for each independent stock signal trigger. Measures single-signal prediction accuracy.'}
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
          title={lang === 'zh' ? '统计整个行业板块进入热点区间后的板块整体平均收益率。用于评估“行业板块轮动的强弱”。' : 'Stats for the entire sector average return after sector triggers a hot alert. Measures sector rotation strength.'}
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
        <button 
          onClick={() => setActiveTab('portfolio')}
          title={lang === 'zh' ? '每日从触发信号的股票中按综合技术分优选 Top-5 股票，等资比例每日调仓，复利计算整体资产净值曲线（Equity Curve）。用于评估“实盘多股组合轮动的真实投资收益与回撤”。' : 'Picks Top-5 stocks by scores, allocates capital equally, rebalances daily, and plots the compounded portfolio net asset value (Equity Curve). Measures practical portfolio returns.'}
          style={{
            background: activeTab === 'portfolio' ? 'var(--cyan)' : 'transparent',
            border: 'none',
            color: activeTab === 'portfolio' ? 'black' : 'var(--text-2)',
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
          <span>💼</span> {lang === 'zh' ? '等权组合回测' : 'Portfolio Backtest'}
        </button>
      </div>

      {/* Tab description helper */}
      <div style={{ 
        fontSize: '0.8rem', 
        color: 'var(--text-2)', 
        background: 'rgba(255,255,255,0.01)', 
        borderLeft: '3px solid var(--cyan)', 
        padding: '0.75rem 1.25rem', 
        borderRadius: '4px',
        lineHeight: 1.6,
        border: '1px solid var(--border)',
        borderLeftColor: 'var(--cyan)'
      }}>
        {activeTab === 'stock' && (
          lang === 'zh' 
            ? '💡 个股信号回测：统计每一个独立信号触发事件在未来 1D、3D、5D、10D 后的个股涨跌。该模式下 BHP 周一触发信号和 CBA 周二触发信号是各自独立计算的。用于评估“单一信号预测个股后续表现的准确度”。'
            : '💡 Stock Backtest: Stats for each independent stock signal trigger over future holding periods. Triggers for BHP on Monday and CBA on Tuesday are evaluated separately. Measures "single-signal prediction accuracy".'
        )}
        {activeTab === 'sector' && (
          lang === 'zh' 
            ? '💡 板块信号回测：当板块被诊断为“资金涌入/热点爆发”时，统计该板块内所有成分股的未来平均收益率。用于评估“行业板块轮动的强弱和防御效果”。'
            : '💡 Sector Backtest: Stats for the entire sector average return after sector triggers a hot alert. Measures "sector rotation strength".'
        )}
        {activeTab === 'portfolio' && (
          lang === 'zh' 
            ? '💡 等权组合回测：模拟一个真实的交易资金账户。如果某天触发了 10 只股票信号，策略会根据个股的技术面综合得分优选前 5 只（Top-5），等资金比例配资，进行每日滚动调仓，并以复利计算资产净值曲线（Equity Curve），扣除双边交易磨损。用于评估“实盘多股组合轮动的真实投资收益与最大回撤”。'
            : '💡 Portfolio Backtest: Simulates a real-money trading account. If 10 stocks trigger signals, it picks the Top-5 by technical scores, allocates capital equally, rebalances daily, compounds net asset value (Equity Curve), and deducts transaction costs. Measures "practical portfolio rotation returns and drawdowns".'
        )}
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
                background: 'var(--bg-hover)',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                padding: '0.4rem 0.6rem',
                color: 'var(--text-1)',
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
                background: 'var(--bg-hover)',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                padding: '0.4rem 0.6rem',
                color: 'var(--text-1)',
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
              background: 'var(--bg-hover)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '0.4rem 0.6rem',
              color: 'var(--text-1)',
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
              background: filterDate ? 'var(--bg-card-subtle)' : 'var(--bg-hover)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '0.4rem 0.6rem',
              color: filterDate ? 'var(--text-3)' : 'var(--text-1)',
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
              background: filterDate ? 'var(--bg-card-subtle)' : 'var(--bg-hover)',
              border: '1px solid var(--border)',
              borderRadius: '4px',
              padding: '0.4rem 0.6rem',
              color: filterDate ? 'var(--text-3)' : 'var(--text-1)',
              fontSize: '0.8rem',
              fontFamily: 'var(--mono)',
              opacity: filterDate ? 0.5 : 1,
              cursor: filterDate ? 'not-allowed' : 'auto'
            }}
          />
        </div>

        {/* Return Type Toggle */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <label style={{ fontSize: '0.72rem', color: 'var(--text-2)', fontWeight: 600 }}>
            {lang === 'zh' ? '收益计算口径' : 'Return Model'}
          </label>
          <div style={{ display: 'flex', gap: '2px', background: 'rgba(0,0,0,0.2)', padding: '2px', borderRadius: '4px', border: '1px solid var(--border)' }}>
            <button
              onClick={() => setReturnType('executable')}
              style={{
                background: returnType === 'executable' ? 'var(--cyan)' : 'transparent',
                color: returnType === 'executable' ? 'black' : 'var(--text-2)',
                border: 'none',
                padding: '0.35rem 0.6rem',
                fontSize: '0.75rem',
                fontWeight: 600,
                borderRadius: '3px',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {lang === 'zh' ? '可执行收益' : 'Executable'}
            </button>
            <button
              onClick={() => setReturnType('theoretical')}
              style={{
                background: returnType === 'theoretical' ? 'var(--cyan)' : 'transparent',
                color: returnType === 'theoretical' ? 'black' : 'var(--text-2)',
                border: 'none',
                padding: '0.35rem 0.6rem',
                fontSize: '0.75rem',
                fontWeight: 600,
                borderRadius: '3px',
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
            >
              {lang === 'zh' ? '理论收益' : 'Theoretical'}
            </button>
          </div>
        </div>

        {/* Version Selector */}
        {versionsData && versionsData.versions && versionsData.versions.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-2)', fontWeight: 600 }}>
              {lang === 'zh' ? '回测参数版本' : 'Strategy Version'}
            </label>
            <select
              value={selectedVersion}
              onChange={(e) => onVersionChange(e.target.value)}
              style={{
                background: 'var(--bg-hover)',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                padding: '0.4rem 0.6rem',
                color: 'var(--text-1)',
                fontSize: '0.8rem',
                fontFamily: 'var(--mono)',
                width: '180px',
                cursor: 'pointer'
              }}
            >
              {versionsData.versions.map(v => (
                <option key={v} value={v} style={{ background: 'var(--bg-card)', color: 'var(--text-1)' }}>
                  {v === versionsData.latest ? `${v} (${lang === 'zh' ? '当前最新' : 'Latest'})` : v}
                </option>
              ))}
            </select>
          </div>
        )}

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

      {/* 4. Zone/Sector Breakdown Table & SVG Curves */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem', alignItems: 'stretch' }}>
        
        {/* Left column: Breakdown metrics */}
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
            {activeTab === 'stock' && (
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

        {/* Right column: SVG Returns Curves Visual */}
        <div className="module" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <div className="section-header" style={{ marginBottom: '1rem' }}>
            <div className="section-icon">📊</div>
            <div>
              <div className="section-title">
                {activeTab === 'portfolio' 
                  ? (lang === 'zh' ? '等权组合复利净值走势曲线' : 'Portfolio Compounded Equity Curve') 
                  : (lang === 'zh' ? '平均持仓收益曲线' : 'Average Holding Period Returns')}
              </div>
            </div>
          </div>
          
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {activeTab === 'portfolio' ? (
              (() => {
                const curveList = backtestData.portfolio_equity_curves?.[portfolioPeriod] || [];
                const { min, max } = getPortfolioMinMax(curveList);
                const range = max - min;
                
                // Helper to get coordinates
                const getCoords = (key) => {
                  if (!curveList || curveList.length === 0) return '';
                  return curveList.map((item, idx) => {
                    const val = item[key] || 100.0;
                    const x = chartPadding.left + (idx / (curveList.length - 1)) * (chartWidth - chartPadding.left - chartPadding.right);
                    const y = chartPadding.top + (1 - (val - min) / range) * (chartHeight - chartPadding.top - chartPadding.bottom);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  }).join(' ');
                };

                return (
                  <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} style={{ width: '100%', height: 'auto', background: 'var(--chart-bg)', borderRadius: '4px', border: '1px solid var(--border)' }}>
                    {/* Grid Lines & Y Axis Labels */}
                    {(() => {
                      const labelsCount = 4;
                      const gridlines = [];
                      for (let i = 0; i <= labelsCount; i++) {
                        const val = min + (i / labelsCount) * range;
                        const y = chartPadding.top + (1 - (val - min) / range) * (chartHeight - chartPadding.top - chartPadding.bottom);
                        gridlines.push(
                          <g key={i}>
                            <line 
                              x1={chartPadding.left} 
                              y1={y} 
                              x2={chartWidth - chartPadding.right} 
                              y2={y} 
                              stroke="var(--chart-grid)" 
                              strokeDasharray="3,3" 
                            />
                            <text 
                              x={chartPadding.left - 8} 
                              y={y + 3} 
                              fill="var(--text-3)" 
                              fontSize="8" 
                              textAnchor="end" 
                              fontFamily="var(--mono)"
                            >
                              {val.toFixed(1)}
                            </text>
                          </g>
                        );
                      }
                      return gridlines;
                    })()}
                    
                    {/* Axes lines */}
                    <line x1={chartPadding.left} y1={chartPadding.top} x2={chartPadding.left} y2={chartHeight - chartPadding.bottom} stroke="var(--border)" />
                    <line x1={chartPadding.left} y1={chartHeight - chartPadding.bottom} x2={chartWidth - chartPadding.right} y2={chartHeight - chartPadding.bottom} stroke="var(--border)" />

                    {/* Draw curves */}
                    {curveList.length > 0 && (
                      <>
                        <polyline
                          fill="none"
                          stroke="var(--green)"
                          strokeWidth="1.5"
                          strokeDasharray="3,3"
                          points={getCoords('equity_theoretical')}
                        />
                        <polyline
                          fill="none"
                          stroke="var(--cyan)"
                          strokeWidth="2.5"
                          points={getCoords('equity_executable')}
                          style={{ filter: 'drop-shadow(0 0 4px rgba(2, 239, 239, 0.3))' }}
                        />
                        <polyline
                          fill="none"
                          stroke="var(--gold)"
                          strokeWidth="1.5"
                          points={getCoords('equity_benchmark')}
                        />
                      </>
                    )}

                    {/* X Axis Labels */}
                    {(() => {
                      if (curveList.length === 0) return null;
                      const labelsCount = 4;
                      const step = Math.max(1, Math.floor(curveList.length / labelsCount));
                      const labels = [];
                      for (let i = 0; i < curveList.length; i += step) {
                        const item = curveList[i];
                        const x = chartPadding.left + (i / (curveList.length - 1)) * (chartWidth - chartPadding.left - chartPadding.right);
                        labels.push(
                          <text 
                            key={i} 
                            x={x} 
                            y={chartHeight - 10} 
                            fill="var(--text-3)" 
                            fontSize="8" 
                            textAnchor="middle" 
                            fontFamily="var(--mono)"
                          >
                            {item.date.substring(5)}
                          </text>
                        );
                      }
                      const lastIdx = curveList.length - 1;
                      if (lastIdx % step !== 0) {
                        const item = curveList[lastIdx];
                        const x = chartPadding.left + (chartWidth - chartPadding.left - chartPadding.right);
                        labels.push(
                          <text 
                            key={lastIdx} 
                            x={x} 
                            y={chartHeight - 10} 
                            fill="var(--text-3)" 
                            fontSize="8" 
                            textAnchor="middle" 
                            fontFamily="var(--mono)"
                          >
                            {item.date.substring(5)}
                          </text>
                        );
                      }
                      return labels;
                    })()}
                  </svg>
                );
              })()
            ) : (
              // Original SVG Curves
              <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} style={{ width: '100%', height: 'auto', background: 'var(--chart-bg)', borderRadius: '4px', border: '1px solid var(--border)' }}>
                {/* Grid Lines */}
                <line x1={chartPadding.left} y1={chartHeight / 2} x2={chartWidth - chartPadding.right} y2={chartHeight / 2} stroke="var(--chart-grid)" strokeDasharray="3,3" />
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
            )}
          </div>
          
          <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center', marginTop: '0.75rem', fontSize: '0.75rem' }}>
            {activeTab === 'portfolio' ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ display: 'inline-block', width: '10px', height: '10px', backgroundColor: 'var(--cyan)', borderRadius: '50%' }} />
                  <span style={{ color: 'var(--text-2)' }}>{lang === 'zh' ? '组合可执行净值' : 'Portfolio Executable Net'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ display: 'inline-block', width: '10px', height: '10px', border: '1px dashed var(--green)', backgroundColor: 'transparent', borderRadius: '50%' }} />
                  <span style={{ color: 'var(--text-2)' }}>{lang === 'zh' ? '组合理论净值' : 'Portfolio Theoretical Net'}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <span style={{ display: 'inline-block', width: '10px', height: '10px', backgroundColor: 'var(--gold)', borderRadius: '50%' }} />
                  <span style={{ color: 'var(--text-2)' }}>{lang === 'zh' ? '行业基准指数' : 'Sector Benchmark Index'}</span>
                </div>
              </>
            ) : activeTab === 'stock' ? (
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
    </div>
  );
}
