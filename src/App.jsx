import React, { useState, useEffect } from 'react';


/* ============================================================
   BILINGUAL TRANSLATION SYSTEM
   ============================================================ */
const TRANSLATIONS = {
  zh: {
    title: "ASX 短线专家终端",
    sub: "Sector Heat · Breakout Radar · AI Insights",
    loading: "正在加载市场分析数据…",
    errorTitle: "未找到数据，请先运行 Python 分析引擎：",
    macroTitle: "GLOBAL MACRO 全球宏观",
    yieldTrend: "10Y 美债收益率变动 (5d)",
    audTrend: "澳元兑美元变动 (5d)",
    heatmapTitle: "板块热力追踪 Market Heatmap",
    heatmapDesc: "动态展现 ASX 各大板块的资金净流入与热度评分，直观看到\"资金在攻击哪里\"",
    avgChg: "平均涨幅",
    volRatioAvg: "量比均值",
    heatScore: "热度评分",
    upCount: "涨",
    downCount: "跌",
    stocksUnit: "只",
    radarTitle: "起飞雷达 Take-off Radar",
    radarDesc: "形态指标 + 新闻面舆情交叉验证，置信度高，利空消息自动降级防爆",
    momentumZone: "突破确认区",
    momentumBadge: "主升浪",
    accumZone: "资金建仓观察",
    accumBadge: "潜伏区",
    emptyMomentum: "当前无主升浪信号",
    emptyMomentumSub: "等待量价共振确认",
    emptyAccum: "当前无潜伏信号",
    emptyAccumSub: "市场暂处蛰伏期",
    resonancePos: "🟢 舆情共振",
    resonanceNeg: "🔴 舆情预警",
    resonanceNeutral: "临界点",
    volRatio: "量比",
    sentiment: "舆情",
    breakout: "突破",
    insightsTitle: "AI 舆情与异动点评 Anomaly Insights",
    insightsDesc: "对异动龙头股生成量化逻辑点评，揭示资金动向与潜在催化剂",
    emptyInsights: "暂无明显异动信号，市场处于平静期",
    trendTitle: "板块历史走势 Trend Tracker",
    trendDesc: "各大板块最近 30 个交易日的成交额加权归一化收益对比，包含 ASX All Ordinaries 大盘基准",
    updateAt: "更新于",
    eodBadge: "EOD Data",
    langName: "English",
    
    // 新增字段的中文翻译
    lineageTitle: "数据可信度",
    lineageReal: "真实数据 (REAL)",
    lineageDegraded: "数据降级 (DEGRADED)",
    lineageMock: "全仿真模式 (MOCK)",
    valveTitle: "信号下发阀门",
    valveActive: "正常运行 (ACTIVE)",
    valveHalted: "信号已熔断 (HALTED)",
    waneyeTitle: "Waneye 全球舆情中心",
    waneyeDesc: "实时抓取自 Waneye.com 全球金融情报终端的最新舆情数据与头条新闻",
    waneyeScore: "全球市场舆情分",
    waneyeSentiment: "市场舆情态度",
    headlinesList: "实时金融资讯头条",
    highlightsList: "全球宏观核心摘要",
    warningsTitle: "系统运行诊断与警告",
    waneyeSentimentPos: "多头共振 (Positive)",
    waneyeSentimentNeg: "空头警惕 (Negative)",
    waneyeSentimentNeu: "中性观望 (Neutral)",
    
    // Risks and Recs
    risksSectionTitle: "全球风险监测与规避评估",
    oppsSectionTitle: "战术配置机会 (Opportunities)",
    defSectionTitle: "防御与风险规避 (Defensive)",
    impactLabel: "影响级别",
    likelihoodLabel: "发生概率",
    mitigationLabel: "规避方案",
    timeframeLabel: "投资周期"
  },
  en: {
    title: "ASX Trader Expert Terminal",
    sub: "Sector Heat · Breakout Radar · AI Insights",
    loading: "Loading market analysis data...",
    errorTitle: "No data found. Please run Python analysis engine first:",
    macroTitle: "GLOBAL MACRO",
    yieldTrend: "10Y US Yield Change (5d)",
    audTrend: "AUD/USD Forex Change (5d)",
    heatmapTitle: "Market Heatmap",
    heatmapDesc: "Real-time fund flows and heat scores across key ASX sectors. Spot 'where the capital attacks'.",
    avgChg: "Avg Change",
    volRatioAvg: "Avg Vol Ratio",
    heatScore: "Heat Score",
    upCount: "Up",
    downCount: "Down",
    stocksUnit: "stocks",
    radarTitle: "Take-off Radar",
    radarDesc: "High-conviction alerts using technical patterns crossed with yfinance sentiment filtering.",
    momentumZone: "Breakout Confirmation",
    momentumBadge: "Momentum",
    accumZone: "Capital Accumulation",
    accumBadge: "Accumulation",
    emptyMomentum: "No momentum signal detected",
    emptyMomentumSub: "Waiting for price-volume resonance",
    emptyAccum: "No accumulation signal detected",
    emptyAccumSub: "Market in incubation phase",
    resonancePos: "🟢 Sentiment Resonance",
    resonanceNeg: "🔴 Sentiment Warning",
    resonanceNeutral: "⚪ Sentiment Stable",
    volRatio: "Vol Ratio",
    sentiment: "Sent",
    breakout: "Breakout",
    insightsTitle: "Anomaly AI Insights",
    insightsDesc: "Quantitative and news-driven insights detailing major price movements.",
    emptyInsights: "No anomaly signals today. Market is quiet.",
    trendTitle: "Trend Tracker",
    trendDesc: "30-day normalized index of sector performance using turnover-weighting against ^AORD benchmark.",
    updateAt: "Updated at",
    eodBadge: "EOD Data",
    langName: "中文",
    
    // 新增字段的英文翻译
    lineageTitle: "Data Lineage",
    lineageReal: "Real yfinance Data",
    lineageDegraded: "Degraded Data",
    lineageMock: "Simulation Mode (Mock)",
    valveTitle: "Signal Valve",
    valveActive: "Signals Active (On)",
    valveHalted: "Signals Halted (Off)",
    waneyeTitle: "Waneye News Hub",
    waneyeDesc: "Live headlines and macro sentiment scores scraped from Waneye.com global financial intelligence.",
    waneyeScore: "Global Market Score",
    waneyeSentiment: "Global Sentiment",
    headlinesList: "Live Financial Headlines",
    highlightsList: "Global Macro Highlights",
    warningsTitle: "System Diagnostics & Alerts",
    waneyeSentimentPos: "Positive",
    waneyeSentimentNeg: "Negative",
    waneyeSentimentNeu: "Neutral",
    
    // Risks and Recs
    risksSectionTitle: "Global Financial Risks & Assessment",
    oppsSectionTitle: "Tactical Opportunities",
    defSectionTitle: "Defensive Strategies",
    impactLabel: "Impact",
    likelihoodLabel: "Likelihood",
    mitigationLabel: "Mitigation",
    timeframeLabel: "Timeframe"
  }
};

const SIGNAL_MAP = {
  zh: {
    "主升浪 ▶": "主升浪 ▶",
    "潜伏区 ◉": "潜伏区 ◉",
    "多头排列": "多头排列",
    "观望": "观望",
    "形态突破(利空降级)": "形态突破(利空降级)",
    "底部放量(利空降级)": "底部放量(利空降级)",
    "🚨 资金流出": "🚨 资金流出",
    "🔥 热点爆发": "🔥 热点爆发",
    "📡 资金潜入": "📡 资金潜入",
    "📈 温和上涨": "📈 温和上涨",
    "🔶 跑输大盘": "🔶 跑输大盘",
    "❄️ 冷淡": "❄️ 冷淡",
    "信号已拦截": "⚠️ 信号已拦截"
  },
  en: {
    "主升浪 ▶": "Momentum ▶",
    "潜伏区 ◉": "Accumulation ◉",
    "多头排列": "Bullish",
    "观望": "Neutral",
    "形态突破(利空降级)": "Breakout (Downgraded)",
    "底部放量(利空降级)": "Accumulation (Downgraded)",
    "🚨 资金流出": "🚨 Outflow",
    "🔥 热点爆发": "🔥 Hot Spot",
    "📡 资金潜入": "📡 Warming Up",
    "📈 温和上涨": "📈 Mild Rise",
    "🔶 跑输大盘": "🔶 Lagging",
    "❄️ 冷淡": "❄️ Cold",
    "信号已拦截": "⚠️ Halted"
  }
};

const getT = (lang) => (key) => TRANSLATIONS[lang]?.[key] || key;

const formatSectorName = (name, lang) => {
  if (!name) return "";
  const parts = name.split(' ');
  if (parts.length >= 2) {
    return lang === 'zh' ? parts[0] : parts.slice(1).join(' ');
  }
  return name;
};

const translateSummary = (summary, lang) => {
  if (lang === 'zh') return summary;
  const map = {
    "美债收益率持续攀升，估值端对高成长科技与医疗板块形成明显压制。": "US yields climbing; valuation pressure on growth tech and healthcare sectors.",
    "收益率大幅下行，分红派息板块及高成长科技股迎来流动性估值修复。": "Yields declining; valuation recovery for high-dividend and growth tech sectors.",
    "澳元汇率走强，大宗商品及矿业板块资金吸引力显著上升。": "AUD strengthening; commodity and mining sectors attract capital.",
    "澳元汇率走弱，利好出口及跨国资源龙头企业汇兑收益。": "AUD weakening; export and resources giants benefit from FX gains.",
    "国债收益率与澳元汇率宽幅震荡，宏观面流动性对大盘影响均衡。": "Yields and AUD trading in range; balanced macroeconomic impact on market.",
    "澳洲10年期国债收益率微降，同时澳元表现强势，利好大宗商品及估值端科技成长板块。": "AU 10Y yields slip while AUD remains strong, positive for commodities and growth tech.",
    "大盘宏观面平静": "Macroeconomic environment remains calm."
  };
  return map[summary] || summary;
};

const translateInsight = (text, lang) => {
  if (lang === 'zh') return text;
  let en = text;
  en = en.replace(/鉴于当前系统触发交易阀门拦截或全真数据失效，/g, "Due to system signal valve halting or data lineage fallback, ");
  en = en.replace(/的交易信号已被自动拦截锁定，请保持观望。/g, " trading signals have been automatically locked and halted. Stay neutral.");
  en = en.replace(/技术面突破，成交量放大至/g, "technical breakout, volume expanded to");
  en = en.replace(/倍/g, "x");
  en = en.replace(/量价与消息面产生多头共振，短线爆发动能极强。/g, "price-volume and news sentiment in resonance, strong short-term momentum.");
  en = en.replace(/底部异常放量。/g, "abnormal volume spike at bottom.");
  en = en.replace(/疑似主力资金借利好配合悄然建仓，突破拐点临近。/g, "suspected institutional accumulation, breakout point approaching.");
  en = en.replace(/虽符合多头或突破形态，但最新消息面偏向利空/g, "shows bullish/breakout pattern, but latest news is bearish");
  en = en.replace(/分/g, "pts");
  en = en.replace(/可能遭遇获利回吐，雷达已自动降级预警。/g, "risk of profit-taking, downgraded by radar.");
  en = en.replace(/均线多头排列维持，相对大盘强度为/g, "bullish MA alignment maintained, RS ratio is");
  en = en.replace(/。消息面情绪得分/g, ". News sentiment score ");
  en = en.replace(/，持平偏多，等待资金信号。/g, ", neutral-bullish, waiting for capital signal.");
  en = en.replace(/今日下跌/g, "down today");
  en = en.replace(/，量价背离，暂时观望为主。/g, ", volume divergence, neutral stance recommended.");
  en = en.replace(/当前无明显异动信号，持续跟踪中。/g, "no significant anomalies, tracking closely.");
  en = en.replace(/大幅跑赢大盘，/g, "significantly outperforming index, ");
  en = en.replace(/走势强于大盘，/g, "stronger than index, ");
  en = en.replace(/消息面偏向多头（关注焦点：/g, "bullish news sentiment (focus: ");
  en = en.replace(/消息面伴有利空忧虑（关注焦点：/g, "bearish news concerns (focus: ");
  en = en.replace(/最新动态：/g, "latest news: ");
  en = en.replace(/’），/g, "'), ");
  en = en.replace(/'），/g, "'), ");
  return en;
};

/* ============================================================
   HELPER COMPONENTS
   ============================================================ */

/* ============================================================
   STATUS BAR (DATA LINEAGE & VALVE CONTROL STATUS)
   ============================================================ */
function LineageStatusBar({ lineage, haltSignals, waneye, lang }) {
  const t = getT(lang);

  // Lineage configurations
  const lineageConf = {
    real: { text: t('lineageReal'), class: 'lineage-real', icon: '🟢' },
    degraded: { text: t('lineageDegraded'), class: 'lineage-degraded', icon: '🟡' },
    mock: { text: t('lineageMock'), class: 'lineage-mock', icon: '🔴' }
  };
  const currentLineage = lineageConf[lineage] || lineageConf['mock'];

  // Sentiment maps
  const getSentText = (sentiment) => {
    const s = (sentiment || "").toLowerCase();
    if (s.includes('pos')) return t('waneyeSentimentPos');
    if (s.includes('neg')) return t('waneyeSentimentNeg');
    return t('waneyeSentimentNeu');
  };

  return (
    <div className="status-bar">
      <div className="status-item">
        <span className="status-label">{t('lineageTitle')}</span>
        <span className={`status-badge ${currentLineage.class}`}>
          <span className="badge-dot"></span>
          {currentLineage.icon} {currentLineage.text}
        </span>
      </div>

      <div className="status-item">
        <span className="status-label">{t('valveTitle')}</span>
        <span className={`status-badge ${haltSignals ? 'valve-halted' : 'valve-active'}`}>
          <span className="badge-dot"></span>
          {haltSignals ? '🛑 ' + t('valveHalted') : '⚡ ' + t('valveActive')}
        </span>
      </div>

      {waneye && (
        <div className="status-item score-item">
          <span className="status-label">{t('waneyeScore')}</span>
          <span className="status-val font-mono">{waneye.score}/100</span>
          <span className={`sentiment-indicator ${waneye.score >= 50 ? 'pos' : 'neg'}`}>
            ({getSentText(waneye.sentiment)})
          </span>
        </div>
      )}
    </div>
  );
}

/* ============================================================
   WARNINGS PANEL
   ============================================================ */
function WarningsPanel({ warnings, lang }) {
  const t = getT(lang);
  if (!warnings || warnings.length === 0) return null;

  return (
    <div className="warnings-panel">
      <div className="warnings-header">
        <span className="warning-icon">⚠️</span>
        <span className="warning-title">{t('warningsTitle')}</span>
      </div>
      <ul className="warnings-list">
        {warnings.map((warn, i) => (
          <li key={i} className="warning-item">
            <span className="warning-dot"></span> {warn}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ============================================================
   HELPER: MACRO PANEL
   ============================================================ */
function MacroPanel({ macro, lang }) {
  if (!macro) return null;
  const t = getT(lang);
  
  const isYieldUp = macro.yield_trend > 0;
  const isAudUp = macro.aud_trend > 0;

  return (
    <div className="macro-panel">
      <div className="macro-header">
        <span className="macro-tag">{t('macroTitle')}</span>
        <span className="macro-desc">{translateSummary(macro.summary, lang)}</span>
      </div>
      <div className="macro-stats">
        <div className="macro-stat-item">
          <span className="macro-label">{t('yieldTrend')}</span>
          <span className={`macro-val ${isYieldUp ? 'pos' : 'neg'}`}>
            {isYieldUp ? '▲' : '▼'} {Math.abs(macro.yield_trend).toFixed(2)}%
          </span>
        </div>
        <div className="macro-stat-item">
          <span className="macro-label">{t('audTrend')}</span>
          <span className={`macro-val ${isAudUp ? 'pos' : 'neg'}`}>
            {isAudUp ? '▲' : '▼'} {Math.abs(macro.aud_trend).toFixed(2)}%
          </span>
        </div>
      </div>
    </div>
  );
}

function Header({ updatedAt, lang, setLang }) {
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
      <div className="header-meta">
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

/* ============================================================
   MODULE 1: SECTOR HEATMAP
   ============================================================ */
function SectorHeatmap({ sectors, lang }) {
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
          <div className="heatmap-sidebar" style={{ flex: '1 1 350px', minWidth: '320px' }}>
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
  if (sector.avg_sentiment > 0.15) {
    sentIcon = t('resonancePos');
    sentClass = "pos";
  } else if (sector.avg_sentiment < -0.15) {
    sentIcon = t('resonanceNeg');
    sentClass = "neg";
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
        <span className={`sector-sent-badge ${sentClass}`}>{sentIcon}</span>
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
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      gap: '1rem',
      borderLeft: '4px solid var(--cyan)'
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
      <div className="sector-detail-recs" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.8rem', maxHeight: '360px', paddingRight: '0.3rem' }}>
        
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
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-1)' }}>{risk.title}</span>
                    <span className="risk-detail-badge" style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem', borderRadius: '3px', background: 'rgba(249, 115, 22, 0.12)', color: 'var(--orange)' }}>
                      {risk.impact}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-2)', lineHeight: 1.3 }}>
                    <strong style={{ color: 'var(--cyan)' }}>{t('mitigationLabel')}:</strong> {risk.mitigation}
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
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-1)' }}>{opp.title}</span>
                    {opp.timeframe && (
                      <span style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem', borderRadius: '3px', background: 'rgba(34, 217, 138, 0.08)', color: 'var(--green)' }}>{opp.timeframe}</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-2)', lineHeight: 1.3 }}>
                    {opp.description}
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
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-1)' }}>{def.title}</span>
                    {def.timeframe && (
                      <span style={{ fontSize: '0.55rem', padding: '0.05rem 0.2rem', borderRadius: '3px', background: 'rgba(99, 179, 237, 0.08)', color: 'var(--cyan)' }}>{def.timeframe}</span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-2)', lineHeight: 1.3 }}>
                    {def.description}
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
}/* ============================================================
   MODULE 2: TAKE-OFF RADAR
   ============================================================ */
function TakeoffRadar({ radar, lang, haltSignals }) {
  const t = getT(lang);
  return (
    <section className="module">
      <div className="section-header">
        <div className="section-icon icon-radar">📡</div>
        <div>
          <div className="section-title">{t('radarTitle')}</div>
          <div className="section-desc">{t('radarDesc')}</div>
        </div>
      </div>

      {haltSignals ? (
        <div className="radar-halted-banner">
          <div className="halted-icon">🛑</div>
          <div className="halted-text">
            <h4>{lang === 'zh' ? '交易下发信号已阻断' : 'Signal Transmission Halted'}</h4>
            <p>{lang === 'zh' ? '检测到数据血缘异常或外部预警，系统已锁定下发信号以保资金安全。' : 'Data anomalies or macro risk detected. Signals locked for risk management.'}</p>
          </div>
        </div>
      ) : (
        <div className="radar-grid">
          {/* 主升浪区 */}
          <div className="radar-zone">
            <div className="radar-zone-header">
              <span className="zone-badge momentum">{t('momentumBadge')}</span>
              <span className="radar-zone-title">{t('momentumZone')}</span>
              <span className="radar-zone-sub">{(radar.momentum ?? []).length} {t('stocksUnit')}</span>
            </div>
            <div className="radar-list">
              {(radar.momentum ?? []).length === 0 ? (
                <div className="empty-state">{t('emptyMomentum')}<br /><span style={{fontSize:'0.72rem'}}>{t('emptyMomentumSub')}</span></div>
              ) : (
                radar.momentum.map(stock => <RadarRow key={stock.symbol} stock={stock} lang={lang} />)
              )}
            </div>
          </div>

          {/* 潜伏区 */}
          <div className="radar-zone">
            <div className="radar-zone-header">
              <span className="zone-badge accumulation">{t('accumBadge')}</span>
              <span className="radar-zone-title">{t('accumZone')}</span>
              <span className="radar-zone-sub">{(radar.accumulation ?? []).length} {t('stocksUnit')}</span>
            </div>
            <div className="radar-list">
              {(radar.accumulation ?? []).length === 0 ? (
                <div className="empty-state">{t('emptyAccum')}<br /><span style={{fontSize:'0.72rem'}}>{t('emptyAccumSub')}</span></div>
              ) : (
                radar.accumulation.map(stock => <RadarRow key={stock.symbol} stock={stock} lang={lang} />)
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function RadarRow({ stock, lang }) {
  const t = getT(lang);
  let resonanceBadge = null;
  if (stock.news_sentiment > 0.15) {
    resonanceBadge = <span className="radar-res-badge pos" title={t('resonancePos')}>{t('resonancePos')}</span>;
  } else if (stock.news_sentiment < -0.15) {
    resonanceBadge = <span className="radar-res-badge neg" title={t('resonanceNeg')}>{t('resonanceNeg')}</span>;
  } else {
    resonanceBadge = <span className="radar-res-badge neutral" title={t('resonanceNeutral')}>{t('resonanceNeutral')}</span>;
  }

  const translatedSignal = SIGNAL_MAP[lang]?.[stock.signal] || stock.signal;

  return (
    <div className="radar-row">
      <div>
        <div className="radar-symbol">{stock.symbol}</div>
        {resonanceBadge}
      </div>
      <div>
        <div style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--text-1)' }}>{translatedSignal}</div>
        <div className="radar-signal-text">{t('volRatio')} {stock.vol_ratio}x · {t('sentiment')}: {stock.news_sentiment > 0 ? '+' : ''}{stock.news_sentiment} · {t('breakout')}: {stock.breakout ? '✓' : '✗'}</div>
      </div>
      <div className="radar-right">
        <div className={`radar-chg ${stock.chg_pct >= 0 ? 'pos' : 'neg'}`}>
          {stock.chg_pct >= 0 ? '+' : ''}{stock.chg_pct.toFixed(1)}%
        </div>
        <div className="radar-vol">5d {stock.chg_5d >= 0 ? '+' : ''}{stock.chg_5d.toFixed(1)}%</div>
      </div>
    </div>
  );
}

/* ============================================================
   MODULE 3: AI INSIGHTS
   ============================================================ */
function AiInsights({ stocks, lang }) {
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
          notable.map(stock => (
            <div key={stock.symbol} className={`insight-card ${stock.zone}`}>
              <div className="insight-sym">{stock.symbol}</div>
              <div className="insight-text">
                {translateInsight(stock.ai_insight, lang)}
                <span style={{ display: 'block', marginTop: '0.4rem', fontSize: '0.75rem', color: 'var(--text-3)', fontFamily: 'var(--mono)' }}>
                  ${stock.price} · {stock.chg_pct >= 0 ? '+' : ''}{stock.chg_pct.toFixed(1)}% · {t('volRatio')} {stock.vol_ratio}x · {stock.volume}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

/* ============================================================
   MODULE 4: WANEYE GLOBAL NEWS AND MACRO INTEGRATION
   ============================================================ */
function WaneyePanel({ waneye, lang }) {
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
                  <div className="highlight-text">{item}</div>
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
                      {headline.title}
                    </a>
                  ) : (
                    <span className="headline-text-only">{headline.title}</span>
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
                    <span className="risk-detail-title" style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-1)', marginRight: 'auto' }}>{risk.title}</span>
                    <span className={`risk-detail-badge impact-${risk.impact.toLowerCase()}`} style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem', borderRadius: '4px', background: risk.impact.toLowerCase() === 'high' ? 'rgba(255, 92, 114, 0.15)' : 'rgba(249, 115, 22, 0.15)', color: risk.impact.toLowerCase() === 'high' ? 'var(--red)' : 'var(--orange)' }}>
                      {t('impactLabel')}: {risk.impact}
                    </span>
                    <span className="risk-detail-badge" style={{ fontSize: '0.65rem', padding: '0.1rem 0.35rem', borderRadius: '4px', background: 'rgba(255, 255, 255, 0.05)', color: 'var(--text-2)' }}>
                      {t('likelihoodLabel')}: {risk.likelihood}
                    </span>
                  </div>
                  <div className="risk-detail-mitigation" style={{ fontSize: '0.76rem', color: 'var(--text-2)', lineHeight: 1.4 }}>
                    <strong style={{ color: 'var(--cyan)' }}>{t('mitigationLabel')}:</strong> {risk.mitigation}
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
                      <span className="rec-detail-title" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-1)' }}>{item.title}</span>
                      {item.timeframe && (
                        <span className="rec-detail-timeframe" style={{ fontSize: '0.65rem', padding: '0.05rem 0.3rem', borderRadius: '4px', background: 'rgba(34, 217, 138, 0.1)', color: 'var(--green)' }}>{item.timeframe}</span>
                      )}
                    </div>
                    <p className="rec-detail-desc" style={{ fontSize: '0.76rem', color: 'var(--text-2)', lineHeight: 1.4 }}>{item.description}</p>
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
                      <span className="rec-detail-title" style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-1)' }}>{item.title}</span>
                      {item.timeframe && (
                        <span className="rec-detail-timeframe" style={{ fontSize: '0.65rem', padding: '0.05rem 0.3rem', borderRadius: '4px', background: 'rgba(99, 179, 237, 0.1)', color: 'var(--cyan)' }}>{item.timeframe}</span>
                      )}
                    </div>
                    <p className="rec-detail-desc" style={{ fontSize: '0.76rem', color: 'var(--text-2)', lineHeight: 1.4 }}>{item.description}</p>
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

/* ============================================================
   MODULE 1.5: SECTOR TREND CHART (SVG Based)
   ============================================================ */
function SectorTrendChart({ trends, lang }) {
  if (!trends || !trends.dates || !trends.series) return null;

  const t = getT(lang);
  const { dates, series } = trends;
  const [activeSeries, setActiveSeries] = React.useState(() => {
    const keys = {};
    series.forEach(s => {
      keys[s.name] = true;
    });
    return keys;
  });

  const [hoverIndex, setHoverIndex] = useState(null);

  const toggleSeries = (name) => {
    setActiveSeries(prev => ({
      ...prev,
      [name]: !prev[name]
    }));
  };

  const width = 1000;
  const height = 340;
  const padding = { top: 20, right: 30, bottom: 40, left: 50 };

  const activeLines = series.filter(s => activeSeries[s.name]);
  let minY = 95;
  let maxY = 105;

  if (activeLines.length > 0) {
    const allValues = activeLines.flatMap(s => s.data);
    minY = Math.min(...allValues) - 1.0;
    maxY = Math.max(...allValues) + 1.0;
  }

  const getSvgPath = (data) => {
    return data.map((val, idx) => {
      const x = padding.left + (idx / (dates.length - 1)) * (width - padding.left - padding.right);
      const y = padding.top + (1 - (val - minY) / (maxY - minY)) * (height - padding.top - padding.bottom);
      return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join(' ');
  };

  const getSeriesStyle = (s) => {
    if (s.is_benchmark) return { stroke: '#94a3b8', strokeDasharray: '5,5', strokeWidth: 2, glow: 'rgba(148, 163, 184, 0.2)' };
    
    const colors = [
      '#22d98a',
      '#f97316',
      '#63b3ed',
      '#f6c90e',
      '#a855f7',
      '#ec4899',
      '#3b82f6',
      '#14b8a6'
    ];
    
    let hash = 0;
    for (let i = 0; i < s.name.length; i++) {
      hash = s.name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const color = colors[Math.abs(hash) % colors.length];
    return { stroke: color, strokeDasharray: 'none', strokeWidth: 2.5, glow: color };
  };

  const gridCount = 5;
  const gridLines = Array.from({ length: gridCount }).map((_, i) => {
    const yVal = minY + (i / (gridCount - 1)) * (maxY - minY);
    const y = padding.top + (1 - (yVal - minY) / (maxY - minY)) * (height - padding.top - padding.bottom);
    return { y, label: `${yVal.toFixed(1)}%` };
  });

  const handleMouseMove = (e) => {
    const svgRect = e.currentTarget.getBoundingClientRect();
    const mouseX = e.clientX - svgRect.left;
    const chartWidth = width - padding.left - padding.right;
    const ratio = (mouseX - padding.left) / chartWidth;
    let idx = Math.round(ratio * (dates.length - 1));
    idx = Math.max(0, Math.min(dates.length - 1, idx));
    setHoverIndex(idx);
  };

  const activeHoverData = hoverIndex !== null ? {
    date: dates[hoverIndex],
    items: series
      .filter(s => activeSeries[s.name])
      .map(s => ({
        name: s.name,
        val: s.data[hoverIndex],
        style: getSeriesStyle(s)
      }))
      .sort((a, b) => b.val - a.val)
  } : null;

  return (
    <section className="module">
      <div className="section-header">
        <div className="section-icon icon-heatmap" style={{ background: 'rgba(99, 179, 237, 0.12)', borderColor: 'rgba(99, 179, 237, 0.2)' }}>📈</div>
        <div>
          <div className="section-title">{t('trendTitle')}</div>
          <div className="section-desc">{t('trendDesc')}</div>
        </div>
      </div>

      <div className="trend-container">
        {/* Legends Toggles */}
        <div className="trend-legends">
          {series.map(s => {
            const style = getSeriesStyle(s);
            const active = activeSeries[s.name];
            return (
              <button
                key={s.name}
                className={`legend-btn ${active ? 'active' : ''}`}
                onClick={() => toggleSeries(s.name)}
                style={{
                  '--legend-color': style.stroke,
                  borderColor: active ? style.stroke : 'var(--border)'
                }}
              >
                <span className="legend-dot" style={{ backgroundColor: style.stroke }} />
                <span className="legend-name">{formatSectorName(s.name, lang)}</span>
              </button>
            );
          })}
        </div>

        <div className="trend-chart-wrapper">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="trend-svg"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverIndex(null)}
          >
            {/* Defs for gradients/shadows */}
            <defs>
              {series.map(s => {
                const style = getSeriesStyle(s);
                return (
                  <filter key={`glow-${s.name}`} id={`filter-glow-${s.name.replace(/\s+/g, '-')}`} x="-10%" y="-10%" width="120%" height="120%">
                    <feGaussianBlur stdDeviation="4" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                );
              })}
            </defs> club

            {/* Grid Lines */}
            {gridLines.map((line, i) => (
              <g key={i}>
                <line
                  x1={padding.left}
                  y1={line.y}
                  x2={width - padding.right}
                  y2={line.y}
                  stroke="var(--border)"
                  strokeWidth="0.8"
                />
                <text
                  x={padding.left - 10}
                  y={line.y + 4}
                  fill="var(--text-2)"
                  fontSize="11"
                  textAnchor="end"
                  fontFamily="var(--mono)"
                >
                  {line.label}
                </text>
              </g>
            ))}

            {/* Dates (X Axis) */}
            {dates.map((date, idx) => {
              if (idx % 6 !== 0 && idx !== dates.length - 1) return null;
              const x = padding.left + (idx / (dates.length - 1)) * (width - padding.left - padding.right);
              return (
                <text
                  key={idx}
                  x={x}
                  y={height - 10}
                  fill="var(--text-2)"
                  fontSize="11"
                  textAnchor="middle"
                  fontFamily="var(--mono)"
                >
                  {date.substring(5)}
                </text>
              );
            })}

            {/* Draw Trend Lines */}
            {series.map(s => {
              if (!activeSeries[s.name]) return null;
              const style = getSeriesStyle(s);
              return (
                <path
                  key={s.name}
                  d={getSvgPath(s.data)}
                  fill="none"
                  stroke={style.stroke}
                  strokeWidth={style.strokeWidth}
                  strokeDasharray={style.strokeDasharray}
                  style={{ filter: s.is_benchmark ? 'none' : `url(#filter-glow-${s.name.replace(/\s+/g, '-')})` }}
                />
              );
            })}

            {/* Hover Crosshair */}
            {hoverIndex !== null && (
              <g>
                <line
                  x1={padding.left + (hoverIndex / (dates.length - 1)) * (width - padding.left - padding.right)}
                  y1={padding.top}
                  x2={padding.left + (hoverIndex / (dates.length - 1)) * (width - padding.left - padding.right)}
                  y2={height - padding.bottom}
                  stroke="rgba(99, 179, 237, 0.4)"
                  strokeWidth="1.5"
                  strokeDasharray="3,3"
                />
                {/* Dots on line intersections */}
                {series.map(s => {
                  if (!activeSeries[s.name]) return null;
                  const style = getSeriesStyle(s);
                  const val = s.data[hoverIndex];
                  const x = padding.left + (hoverIndex / (dates.length - 1)) * (width - padding.left - padding.right);
                  const y = padding.top + (1 - (val - minY) / (maxY - minY)) * (height - padding.top - padding.bottom);
                  return (
                    <circle
                      key={s.name}
                      cx={x}
                      cy={y}
                      r="5"
                      fill="var(--bg)"
                      stroke={style.stroke}
                      strokeWidth="2.5"
                    />
                  );
                })}
              </g>
            )}
          </svg>

          {/* Tooltip Overlay */}
          {activeHoverData && (
            <div
              className="trend-tooltip"
              style={{
                left: `${(hoverIndex / (dates.length - 1)) * 80 + 10}%`
              }}
            >
              <div className="tooltip-date">{activeHoverData.date}</div>
              <div className="tooltip-items">
                {activeHoverData.items.map(item => (
                  <div key={item.name} className="tooltip-row">
                    <span className="tooltip-dot" style={{ backgroundColor: item.style.stroke }} />
                    <span className="tooltip-name">{formatSectorName(item.name, lang)}</span>
                    <span className="tooltip-val" style={{ color: item.val >= 100.0 ? 'var(--green)' : 'var(--red)' }}>
                      {item.val >= 100.0 ? '+' : ''}{(item.val - 100.0).toFixed(2)}%
                    </span>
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

/* ============================================================
   ROOT APP
   ============================================================ */
export default function App() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [lang, setLang]       = useState('zh');

  useEffect(() => {
    fetch('/data.json')
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(json => { setData(json); setLoading(false); })
      .catch(err  => { setError(err.message); setLoading(false); });
  }, []);

  const t = getT(lang);

  if (loading) {
    return (
      <div className="app">
        <Header lang={lang} setLang={setLang} />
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
        <Header lang={lang} setLang={setLang} />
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
      <Header updatedAt={data.generated_at} lang={lang} setLang={setLang} />
      
      {/* 1. Data Lineage Status Bar */}
      <LineageStatusBar 
        lineage={data.data_lineage ?? 'real'} 
        haltSignals={data.halt_signals ?? false} 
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
        haltSignals={data.halt_signals ?? false} 
      />

      {/* 7. Waneye Headlines and Highlights center */}
      <WaneyePanel waneye={data.waneye} lang={lang} />

      {/* 8. AI Analysis Insights list */}
      <AiInsights stocks={data.stocks ?? []} lang={lang} />
    </div>
  );
}
