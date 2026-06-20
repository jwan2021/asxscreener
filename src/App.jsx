import React, { useState, useEffect } from 'react';
import { getT } from './utils/translations';
import Header from './components/Header';
import LineageStatusBar from './components/LineageStatusBar';
import WarningsPanel from './components/WarningsPanel';
import MacroPanel from './components/MacroPanel';
import SectorHeatmap from './components/SectorHeatmap';
import SectorTrendChart from './components/SectorTrendChart';
import TakeoffRadar from './components/TakeoffRadar';
import WaneyePanel from './components/WaneyePanel';
import AiInsights from './components/AiInsights';
import BacktestView from './components/BacktestView';

export default function App() {
  const [data, setData]             = useState(null);
  const [backtestData, setBacktestData] = useState(null);
  const [versionsData, setVersionsData] = useState({ latest: '', versions: [] });
  const [selectedVersion, setSelectedVersion] = useState('');
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [lang, setLang]             = useState('en');
  const [activeTab, setActiveTab]   = useState('terminal');
  const [theme, setTheme]           = useState(() => localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    // 1. Fetch live market analysis data
    fetch('/data.json')
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(json => { 
        setData(json); 
        setLoading(false); 
      })
      .catch(err => { 
        setError(err.message); 
        setLoading(false); 
      });

    // 2. Fetch pre-generated backtest results (fails silently if not present yet)
    fetch('/backtest.json')
      .then(r => {
        if (r.ok) return r.json();
        return null;
      })
      .then(json => {
        setBacktestData(json);
      })
      .catch(() => {});

    // 3. Fetch version list
    fetch('/backtest_versions.json')
      .then(r => r.ok ? r.json() : null)
      .then(json => {
        if (json) {
          setVersionsData(json);
          setSelectedVersion(json.latest);
        }
      })
      .catch(() => {});
  }, []);

  const loadBacktestVersion = (version) => {
    setSelectedVersion(version);
    const filename = version === versionsData.latest ? '/backtest.json' : `/backtest_${version}.json`;
    fetch(filename)
      .then(r => r.ok ? r.json() : null)
      .then(json => {
        if (json) setBacktestData(json);
      })
      .catch(() => {});
  };

  const t = getT(lang);

  if (loading) {
    return (
      <div className="app">
        <Header lang={lang} setLang={setLang} activeTab={activeTab} setActiveTab={setActiveTab} hasBacktestData={!!backtestData} theme={theme} setTheme={setTheme} />
        <div className="loading-screen">
          <div className="spinner" />
          <div className="loading-text">{t('loading')}</div>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="app">
        <Header lang={lang} setLang={setLang} activeTab={activeTab} setActiveTab={setActiveTab} hasBacktestData={!!backtestData} theme={theme} setTheme={setTheme} />
        <div className="loading-screen">
          <div style={{ fontSize: '2rem' }}>⚠️</div>
          <div className="loading-text">
            {t('errorTitle')}<br />
            <code style={{ color: 'var(--green)', fontFamily: 'var(--mono)', marginTop: '0.5rem', display: 'block' }}>
              python analysis_engine.py
            </code>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <Header 
        updatedAt={data.generated_at} 
        lang={lang} 
        setLang={setLang} 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        hasBacktestData={!!backtestData}
        theme={theme}
        setTheme={setTheme}
      />
      
      {activeTab === 'terminal' ? (
        <>
          {/* 1. Data Lineage Status Bar */}
          <LineageStatusBar 
            lineage={data.data_lineage ?? 'real'} 
            tradingState={data.trading_state ?? (data.halt_signals ? 'halted' : 'active')} 
            waneye={data.waneye} 
            lang={lang} 
          />

          {/* 2. Warning Diagnostics Panel */}
          <WarningsPanel warnings={data.warnings ?? []} lang={lang} />
          
          {/* 3. Global Macro Factors */}
          <MacroPanel macro={data.macro} lang={lang} />
          
          {/* 4. Sector Heatmap grid */}
          <SectorHeatmap sectors={data.sectors ?? []} lang={lang} />
          
          {/* 5. Sector Performance Trends */}
          <SectorTrendChart trends={data.trends} lang={lang} />
          
          {/* 6. Take-off Radar alerts */}
          <TakeoffRadar 
            radar={data.radar ?? {}} 
            lang={lang} 
            tradingState={data.trading_state ?? (data.halt_signals ? 'halted' : 'active')} 
          />

          {/* 7. Waneye Headlines and Highlights center */}
          <WaneyePanel waneye={data.waneye} lang={lang} />

          {/* 8. AI Analysis Insights list */}
          <AiInsights stocks={data.stocks ?? []} lang={lang} />
        </>
      ) : (
        <BacktestView 
          backtestData={backtestData} 
          lang={lang} 
          versionsData={versionsData}
          selectedVersion={selectedVersion}
          onVersionChange={loadBacktestVersion}
        />
      )}
    </div>
  );
}
