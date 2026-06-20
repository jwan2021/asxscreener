import React from 'react';
import { getT } from '../utils/translations';

export default function Header({ updatedAt, lang, setLang, activeTab, setActiveTab, hasBacktestData, theme, setTheme }) {
  const t = getT(lang);
  return (
    <header className="header">
      <div className="logo">
        <div className="logo-icon">⚡</div>
        <div>
          <div className="logo-text">{t('title')}</div>
          <div className="logo-sub">{t('sub')}</div>
        </div>
      </div>

      {/* Tab Selector Navigation */}
      <div className="tab-navigation" style={{ display: 'flex', gap: '0.5rem', marginLeft: '2rem', marginRight: 'auto' }}>
        <button 
          className={`tab-btn ${activeTab === 'terminal' ? 'active' : ''}`}
          onClick={() => setActiveTab('terminal')}
          style={{
            background: activeTab === 'terminal' ? 'rgba(99, 179, 237, 0.15)' : 'transparent',
            border: '1px solid',
            borderColor: activeTab === 'terminal' ? 'var(--cyan)' : 'transparent',
            color: activeTab === 'terminal' ? 'var(--cyan)' : 'var(--text-2)',
            padding: '0.4rem 1rem',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '0.8rem',
            fontWeight: 600,
            transition: 'all 0.2s'
          }}
        >
          ⚡ {t('viewTerminal')}
        </button>
        <button 
          className={`tab-btn ${activeTab === 'backtest' ? 'active' : ''}`}
          onClick={() => setActiveTab('backtest')}
          style={{
            background: activeTab === 'backtest' ? 'rgba(99, 179, 237, 0.15)' : 'transparent',
            border: '1px solid',
            borderColor: activeTab === 'backtest' ? 'var(--cyan)' : 'transparent',
            color: activeTab === 'backtest' ? 'var(--cyan)' : 'var(--text-2)',
            padding: '0.4rem 1rem',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '0.8rem',
            fontWeight: 600,
            transition: 'all 0.2s',
            opacity: hasBacktestData ? 1 : 0.6
          }}
          title={!hasBacktestData ? t('noBacktestData') : ''}
        >
          📊 {t('viewBacktest')}
        </button>
      </div>

      <div className="header-meta">
        <button 
          className="lang-toggle-btn" 
          onClick={() => setTheme(th => th === 'dark' ? 'light' : 'dark')}
          style={{ marginRight: '0.25rem' }}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {theme === 'dark' ? t('themeLight') : t('themeDark')}
        </button>
        <button 
          className="lang-toggle-btn" 
          onClick={() => setLang(l => l === 'zh' ? 'en' : 'zh')}
        >
          <span className="lang-toggle-icon">🌐</span>
          {t('langName')}
        </button>
        <div className="live-badge">
          <div className="live-dot" />
          {t('eodBadge')}
        </div>
        {updatedAt && (
          <div className="updated-at">
            {t('updateAt')} {new Date(updatedAt).toLocaleString(lang === 'zh' ? 'zh-CN' : 'en-US', { hour12: false })}
          </div>
        )}
      </div>
    </header>
  );
}
