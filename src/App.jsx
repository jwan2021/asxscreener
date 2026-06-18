import React, { useState, useEffect } from 'react';


/* ============================================================
   BILINGUAL TRANSLATION SYSTEM
   ============================================================ */
const TRANSLATIONS = {
  zh: {
    title: "ASX 短线专家终端",
    sub: "板块热度 · 突破雷达 · AI异动点评",
    loading: "正在加载市场分析数据…",
    errorTitle: "未找到数据，请先运行 Python 分析引擎：",
    macroTitle: "全球宏观",
    yieldTrend: "10年期美债收益率变动 (5天)",
    audTrend: "澳元兑美元变动 (5天)",
    heatmapTitle: "板块热力追踪",
    heatmapDesc: "动态展现各大板块的资金流动与热度评分，直观看到资金热点",
    avgChg: "平均涨幅",
    volRatioAvg: "量比均值",
    heatScore: "热度评分",
    upCount: "涨",
    downCount: "跌",
    stocksUnit: "只",
    radarTitle: "起飞雷达",
    radarDesc: "形态指标与新闻面舆情交叉验证，置信度高，利空消息自动降级防爆",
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
    insightsTitle: "AI 舆情与异动点评",
    insightsDesc: "对异动龙头股生成量化逻辑点评，揭示资金动向与潜在催化剂",
    emptyInsights: "暂无明显异动信号，市场处于平静期",
    trendTitle: "板块历史走势",
    trendDesc: "各大板块最近 30 个交易日的成交额加权归一化收益对比，包含大盘基准",
    updateAt: "更新于",
    eodBadge: "盘后数据",
    langName: "English",
    
    lineageTitle: "数据可信度",
    lineageReal: "真实数据",
    lineageDegraded: "数据降级",
    lineageMock: "全仿真模式",
    valveTitle: "信号下发阀门",
    valveActive: "正常运行",
    valveHalted: "信号已熔断",
    waneyeTitle: "全球舆情中心",
    waneyeDesc: "实时抓取全球金融情报终端的最新舆情数据与头条新闻",
    waneyeScore: "全球市场舆情分",
    waneyeSentiment: "市场舆情态度",
    headlinesList: "实时金融资讯头条",
    highlightsList: "全球宏观核心摘要",
    warningsTitle: "系统运行诊断与警告",
    waneyeSentimentPos: "多头共振",
    waneyeSentimentNeg: "空头警惕",
    waneyeSentimentNeu: "中性观望",
    
    tradingStateTitle: "风控交易状态",
    stateActive: "正常交易",
    stateLowRisk: "低警示避险",
    stateMediumRisk: "中警示冻结",
    stateHalted: "高风险警示",
    
    risksSectionTitle: "全球风险监测与规避评估",
    oppsSectionTitle: "战术配置机会",
    defSectionTitle: "防御与风险规避",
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
    
    // Risk State English
    tradingStateTitle: "Risk Control State",
    stateActive: "Normal (ACTIVE)",
    stateLowRisk: "Low Warning (LOW RISK)",
    stateMediumRisk: "Med Frozen (MED RISK)",
    stateHalted: "High Warning (HIGH RISK)",
    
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
    "主升浪(超买) ▶": "主升浪(超买⚠) ▶",
    "V型反转 ⚡": "V型反转 ⚡",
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
    "信号已拦截": "⚠️ 信号已拦截",
    "主升浪 (轻仓)": "主升浪 (轻仓) ▷",
    "潜伏区 (轻仓)": "潜伏区 (轻仓) ○",
    "冻结新增 (风控)": "冻结新增 (风控) ⏸",
    "减仓避险": "减仓避险 ⬇"
  },
  en: {
    "主升浪 ▶": "Momentum ▶",
    "主升浪(超买) ▶": "Momentum (Overbought⚠) ▶",
    "V型反转 ⚡": "V-Reversal ⚡",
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
    "信号已拦截": "⚠️ Halted",
    "主升浪 (轻仓)": "Momentum (Light) ▷",
    "潜伏区 (轻仓)": "Accumulation (Light) ○",
    "冻结新增 (风控)": "Frozen (Risk Control) ⏸",
    "减仓避险": "De-risk / Reduce ⬇"
  }
};

const WANEYE_TRANSLATIONS = {
  // Highlights
  "Fed holds rates steady under new Chair Warsh, but hawkish signals roil markets.": "美联储在新任主席沃什的领导下维持利率不变，但鹰派信号使市场剧烈震荡。",
  "Oil prices tumble 4% to three-month lows on hopes of Hormuz reopening.": "由于霍尔木兹海峡有望重新开放，油价大跌4%至三个月低点。",
  "SpaceX shares fall for first time since debut; retail frenzy continues.": "SpaceX 股价自上市以来首次下跌；零售散户狂热仍在继续。",
  
  // Headlines
  "ASML CEO Sees Musk’s Terafab as Test for Supply Lines": "阿斯麦 (ASML) 首席执行官认为马斯克的 Terafab 是对供应链的考验",
  "JP Morgan extends DCM dominance; Goldman and Morgan Stanley climb rankings": "摩根大通扩大在债券资本市场的领先地位；高盛和摩根士丹利排名上升",
  "Interest rates expected to be held by Bank of England": "预计英国央行将维持利率不变",
  "Fmr. Fed Vice Chair Blinder on FOMC Decision, Inflation": "前美联储副主席布林德谈美联储公开市场委员会决议与通胀",
  "Hyperscaler’s Multiyear Commitment with Western Digital (WDC) Highlights Robust Demand": "超大型数据中心与西部数据 (WDC) 的数年期承诺凸显强劲需求",

  // Risks
  "Hawkish Fed Policy Error": "美联储鹰派政策失误",
  "High": "高",
  "Medium": "中",
  "Low": "低",
  "Diversify into short-duration bonds, defensive sectors (utilities, healthcare), and cash.": "分散投资至短期债券、防御型板块（公用事业、医疗健康）和现金。",
  "Oil Supply Disruption / Geopolitical Escalation": "石油供应中断 / 地缘政治冲突升级",
  "Hedge with energy sector exposure and commodities.": "通过配置能源板块和大宗商品进行对冲。",

  // Opportunities
  "Buy Micron Technology (MU) on AI memory demand": "因人工智能内存需求买入美光科技 (MU)",
  "medium-term": "中期",
  "long-term": "长期",
  "longlong-term": "超长期",
  "Explosive demand for high-bandwidth memory driven by AI infrastructure buildout. MU": "人工智能基础设施建设推动了对高带宽内存的爆发性需求。美光科技 (MU)",

  // Defensive
  "Increase cash allocation and short-duration Treasuries": "增加现金配置和短期国债",
  "short-term": "短期",
  "Hawkish Fed and potential rate hike by October warrant caution. SHY BIL": "美联储的鹰派立场以及10月前潜在的加息促使保持谨慎。SHY BIL",

  // Stocks latest headlines
  "Xero subscribers exceed estimate in European expansion": "Xero 欧洲扩张订阅用户数超预期",
  "WiseTech Global logistics revenue surges on US demand": "科创全球 (WiseTech) 物流收入受美国需求拉动激增",
  "Audinate reports surging export demand for daily breakout": "Audinate 报告其 Dante 音频系统的出口需求激增",
  "Audinate reports surging export demand for Dante audio systems": "Audinate 报告其 Dante 音频系统的出口需求激增",
  "Appen secures major cloud model tuning contract": "Appen 获得重大云模型微调合同",
  "CBA reports record half-year profit, announces share buyback": "联邦银行 (CBA) 报告创纪录的半年度利润并宣布股票回购",
  "NAB upgraded to buy at Macquarie on strong net interest margin": "由于强劲的净息差，国民银行 (NAB) 被麦格理评级上调至买入",
  "Westpac earnings slide as mortgage war drags margins": "由于房贷战拉低利润率，西太平洋银行 (Westpac) 净利润下滑",
  "ANZ partnership with international payment firm approved": "澳新银行 (ANZ) 与国际支付公司的合作关系获得批准",
  "Macquarie group profit slips 10%, raises dividend slightly": "麦格理集团利润下降 10%，小幅提高股息",
  "BHP copper production guidance raised on AI grid expansion": "得益于人工智能电网扩张，必和必拓 (BHP) 上调铜产量指引",
  "Rio Tinto to acquire Lithium project in Western Australia": "力拓 (Rio Tinto) 将在西澳大利亚收购锂项目",
  "Fortescue green iron pilot project achieves breakthrough": "福特斯库 (Fortescue) 绿色铁示范项目取得突破",
  "South32 logs first-half loss on commodity price decline": "由于大宗商品价格下跌，南32 (South32) 录得半年度亏损",
  "Mineral Resources debt concerns rise, downgraded at S&P": "矿业资源 (Mineral Resources) 债务担忧加剧，评级被标普下调",
  "Pilbara Minerals cash flow hit by low spodumene price": "受低锂辉石价格打击，皮尔巴拉矿业 (Pilbara Minerals) 现金流受损",
  "Liontown Resources lithium project delayed due to weather": "由于天气原因，狮子镇资源 (Liontown Resources) 锂项目被推迟",
  "IGO nickel asset writedown leads to full-year net loss": "IGO 镍资产减值导致全年净亏损",
  "Lynas rare earths production recovers, faces low price headwind": "莱纳斯 (Lynas) 稀土产量有所恢复，但面临低价逆风",
  "CSL Behring plasma collection returns to pre-COVID levels": "CSL 贝林血浆采集恢复至疫情前水平",
  "ResMed shares gain as sleep apnea demand stays strong": "由于睡眠呼吸暂停设备需求保持强劲，瑞思迈 (ResMed) 股价上涨",
  "Cochlear earnings beat estimates, upgrades full year guidance": "科利耳 (Cochlear) 收益超预期，并上调全年业绩指引",
  "Sonic Healthcare profit slips on lower clinical fees": "由于临床费用下降，索尼克医疗 (Sonic Healthcare) 利润小幅下滑",
  "Wesfarmers retail sales grow 4%, Bunnings offset inflation": "西农集团 (Wesfarmers) 零售销售额增长 4%，Bunnings 抵消了通胀影响",
  "Woolworths profit margin slips as supply chain cost rises": "由于供应链成本上升，伍尔沃斯 (Woolworths) 利润率有所下滑",
  "Coles sales rise on grocery value push, margin holds flat": "因食品杂货促销拉动销售，科尔斯 (Coles) 销售额上升且利润率持平",
  "JB Hi-Fi sales beat estimates, consumer spending stays resilient": "JB Hi-Fi 销售额超预期，消费者支出保持韧性",
  "Goodman Group logistics property demand hits record high": "嘉民集团 (Goodman Group) 物流地产需求创历史新高",
  "Scentre group mall traffic recovers, leases upgraded": "Scentre 集团商场客流量恢复，租金上调",
  "Stockland residential sales slow down on high rates": "由于高利率，斯托克兰 (Stockland) 住宅销售放缓",
  "GPT Group office occupancy concerns remain, slips 2%": "GPT 集团写字楼入驻率担忧仍在，小幅下跌 2%",
  "Woodside energy logs higher gas output, profit beats estimate": "伍德赛德能源 (Woodside Energy) 录得更高的天然气产量，利润超预期",
  "Santos gas project gets key environmental approval": "桑托斯 (Santos) 天然气项目获得关键环保批准",
  "Beach Energy drill results miss targets in Cooper basin": "海滩能源 (Beach Energy) 在库珀盆地的钻探结果未达预期",
  "Whitehaven coal upgraded on thermal coal price recovery": "受益于动力煤价格复苏，白天堂煤业 (Whitehaven Coal) 评级上调",
  "No recent news catalyst found": "未发现近期新闻催化剂"
};

const getT = (lang) => (key) => TRANSLATIONS[lang]?.[key] || key;

const translateDynamic = (text, lang) => {
  if (lang !== 'zh' || !text) return text;
  return WANEYE_TRANSLATIONS[text] || text;
};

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
  if (lang === 'zh' || !text) return text;
  let en = text;
  en = en.replace(/鉴于当前系统触发交易阀门拦截或全真数据失效，/g, "Due to system signal valve halting or data lineage fallback, ");
  en = en.replace(/的交易信号已被自动拦截锁定，请保持观望。/g, " trading signals have been automatically locked and halted. Stay neutral.");
  en = en.replace(/技术面突破，成交量放大至/g, "technical breakout, volume expanded to ");
  en = en.replace(/倍/g, "x");
  en = en.replace(/量价与消息面产生多头共振，短线爆发动能极强。/g, "price-volume and news sentiment in resonance, strong short-term momentum.");
  en = en.replace(/底部异常放量。/g, "abnormal volume spike at bottom.");
  en = en.replace(/疑似主力资金借利好配合悄然建仓，突破拐点临近。/g, "suspected institutional accumulation, breakout point approaching.");
  en = en.replace(/虽符合多头或突破形态，但最新消息面偏向利空/g, "shows bullish/breakout pattern, but latest news is bearish");
  en = en.replace(/（([\d.-]+)分）/g, " ($1 pts)");
  en = en.replace(/\(([\d.-]+)分\)/g, " ($1 pts)");
  en = en.replace(/可能遭遇获利回吐，雷达已自动降级预警。/g, "risk of profit-taking, downgraded by radar.");
  en = en.replace(/均线多头排列维持/g, "bullish MA alignment maintained");
  en = en.replace(/相对大盘强度为/g, "relative strength vs index is");
  en = en.replace(/消息面情绪得分/g, "News sentiment score");
  en = en.replace(/持平偏多，等待资金信号/g, "neutral-bullish, waiting for capital signal");
  en = en.replace(/今日下跌/g, "down today");
  en = en.replace(/，量价变离，暂时观望为主。/g, ", volume divergence, neutral stance recommended.");
  en = en.replace(/，量价背离，暂时观望为主。/g, ", volume divergence, neutral stance recommended.");
  en = en.replace(/当前无明显异动信号，持续跟踪中。/g, "no significant anomalies, tracking closely.");
  en = en.replace(/大幅跑赢大盘/g, "significantly outperforming index");
  en = en.replace(/走势强于大盘/g, "stronger than index");
  en = en.replace(/消息面偏向多头（关注焦点：/g, "bullish news sentiment (focus: ");
  en = en.replace(/消息面伴有利空忧虑（关注焦点：/g, "bearish news concerns (focus: ");
  en = en.replace(/最新动态：/g, "latest news: ");
  en = en.replace(/’），/g, "'), ");
  en = en.replace(/'），/g, "'), ");
  en = en.replace(/低风险提示：建议轻仓/g, "Low Risk: Light position advised");
  // RSI 翻译
  en = en.replace(/RSI\((\d+)\)进入超买区间，追高需谨慎。/g, "RSI($1) overbought zone, chasing highs is risky.");
  en = en.replace(/RSI\((\d+)\)进入超卖区间，反弹概率较大。/g, "RSI($1) oversold zone, bounce probability is high.");
  return en;
};

const translateWarning = (warn, lang) => {
  if (lang === 'zh' || !warn) return warn;
  
  const exactMap = {
    "无法连接到 Waneye.com 获取实时全球舆情，已使用备用本地策略": "Unable to connect to Waneye.com for real-time global sentiment; backup local policy is used.",
    "大盘基准 ^AORD 抓取失败，降级至 ^AXJO 基准": "Market benchmark ^AORD failed to pull; degraded to ^AXJO benchmark.",
    "大盘数据不足，强制切换至全仿真 Mock 模式": "Insufficient market data; forced switch to simulation (Mock) mode.",
    "手动控制阀门打开，已强制开启高风险预警": "Manual control valve open; high-risk warning forced active.",
    "有效拉取个股少于5只，已自动转为仿真数据运行": "Fewer than 5 stocks successfully pulled; automatically switched to simulation (Mock) data.",
    "有效拉取个股数量过少，切换为 Mock 降级模式以确保 UI 完整性": "Too few valid stocks pulled; switched to Mock degraded mode to ensure UI integrity.",
    "仿真模式警告：已自动补全缺失数据，当前显示为离线生成测试数据": "Simulation warning: Missing data auto-filled, displaying offline mock test data."
  };
  
  if (exactMap[warn]) return exactMap[warn];
  
  let res = warn;
  res = res.replace(/全局市场极度恐慌 \(Waneye 得分 (\d+) < 30\)，触发系统高风险避险机制/g, "Extreme global panic (Waneye score $1 < 30); triggering high-risk hedging mechanism.");
  res = res.replace(/全球宏观\/地缘政治威胁极高 \(威胁指数 ([\d.]+)\s*>= 10.0\)，系统已进入高风险防御状态/g, "High global/geopolitical threat (threat index $1 >= 10.0); system in defensive mode.");
  res = res.replace(/检测到中度市场风险 \(Waneye 得分 (\d+), 威胁指数 ([\d.]+)\)，系统冻结新增仓，并下发减仓避险提示/g, "Medium risk detected (Waneye score $1, threat $2); frozen new positions, advising de-risking.");
  res = res.replace(/检测到轻度市场风险 \(Waneye 得分 (\d+), 威胁指数 ([\d.]+)\)，系统提高信号触发阈值并建议轻仓操作/g, "Low risk detected (Waneye score $1, threat $2); increased signal threshold and advising light positions.");
  res = res.replace(/个股拉取出现部分缺失，失败数: (\d+)\/(\d+)，系统在降级数据源下运行/g, "Partial stock pull failures ($1/$2); system running under degraded data sources.");
  
  return res;
};

/* ============================================================
   HELPER COMPONENTS
   ============================================================ */

/* ============================================================
   STATUS BAR (DATA LINEAGE & VALVE CONTROL STATUS)
   ============================================================ */
function LineageStatusBar({ lineage, tradingState, waneye, lang }) {
  const t = getT(lang);

  // Lineage configurations
  const lineageConf = {
    real: { text: t('lineageReal'), class: 'lineage-real', icon: '🟢' },
    degraded: { text: t('lineageDegraded'), class: 'lineage-degraded', icon: '🟡' },
    mock: { text: t('lineageMock'), class: 'lineage-mock', icon: '🔴' }
  };
  const currentLineage = lineageConf[lineage] || lineageConf['mock'];

  // Risk state configurations
  const stateConf = {
    active: { text: t('stateActive'), class: 'valve-active', icon: '⚡' },
    low_risk: { text: t('stateLowRisk'), class: 'valve-low-risk', icon: '⚠️' },
    medium_risk: { text: t('stateMediumRisk'), class: 'valve-med-risk', icon: '⏸' },
    halted: { text: t('stateHalted'), class: 'valve-halted', icon: '🛑' },
    high_risk: { text: t('stateHalted'), class: 'valve-halted', icon: '🛑' }
  };
  const currentRisk = stateConf[tradingState] || stateConf['halted'];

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
        <span className="status-label">{t('tradingStateTitle')}</span>
        <span className={`status-badge ${currentRisk.class}`}>
          <span className="badge-dot"></span>
          {currentRisk.icon} {currentRisk.text}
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
            <span className="warning-dot"></span> {translateWarning(warn, lang)}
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
}/* ============================================================
   MODULE 2: TAKE-OFF RADAR
   ============================================================ */
function TakeoffRadar({ radar, lang, tradingState }) {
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



      <div className="radar-rules-info" style={{
        background: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)',
        padding: '0.75rem 1rem',
        marginBottom: '1.2rem',
        fontSize: '0.75rem',
        color: 'var(--text-2)',
        display: 'flex',
        flexWrap: 'wrap',
        gap: '1rem',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
          <div>
            <span style={{ color: 'var(--orange)', fontWeight: 700, marginRight: '0.3rem' }}>
              {lang === 'zh' ? '▶ 主升浪条件:' : '▶ Momentum Criteria:'}
            </span>
            <span>
              {lang === 'zh' 
                ? '价格创20日新高 + 今日放量(量比>1.0) + 均线呈多头排列 + 相对强度偏强' 
                : '20-day High Breakout + Volume Spike (>1.0x) + Bullish MAs + Strong RS'}
            </span>
          </div>
          <div>
            <span style={{ color: 'var(--gold)', fontWeight: 700, marginRight: '0.3rem' }}>
              {lang === 'zh' ? '◉ 潜伏区条件:' : '◉ Accumulation Criteria:'}
            </span>
            <span>
              {lang === 'zh' 
                ? '今日收正 + 从20日均线下方放量突破(量比>0.8) + 相对强度偏强' 
                : 'Positive Close + Bottom Volume Spike (>0.8x from below MA20) + Strong RS'}
            </span>
          </div>
        </div>
        <div style={{ color: 'var(--text-3)', fontSize: '0.7rem' }}>
          {lang === 'zh' ? '※ 雷达专注于当日放量突破筛选，非近期累计波段涨幅。' : '※ Radar filters for daily breakout spikes, not historical cumulative gains.'}
        </div>
      </div>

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
    </div>
  );
}
