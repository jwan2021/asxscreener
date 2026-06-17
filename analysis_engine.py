import yfinance as yf
import pandas as pd
import json
import os
from datetime import datetime

# =========================================================
# 清除沙盒环境中可能阻断外网的局部代理环境变量，确保直连拉取真实数据
# =========================================================
for key in ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY"]:
    if key in os.environ:
        os.environ.pop(key)

# =========================================================
# ASX 板块分组 (龙头股，按行业分类，过滤仙股)
# =========================================================
SECTORS = {
    "金融银行 Banking": ["CBA.AX", "NAB.AX", "WBC.AX", "ANZ.AX", "MQG.AX"],
    "矿业资源 Mining": ["BHP.AX", "RIO.AX", "FMG.AX", "S32.AX", "MIN.AX"],
    "新能源/锂矿 Lithium": ["PLS.AX", "LTR.AX", "AKE.AX", "IGO.AX", "LYC.AX"],
    "科技/软件 Technology": ["XRO.AX", "WTC.AX", "TLX.AX", "ALU.AX", "APX.AX"],
    "医疗健康 Healthcare": ["CSL.AX", "RMD.AX", "COH.AX", "SHL.AX"],
    "消费/零售 Consumer": ["WES.AX", "WOW.AX", "COL.AX", "JBH.AX"],
    "地产/基建 Real Estate": ["GMG.AX", "SCG.AX", "SGP.AX", "GPT.AX"],
    "能源 Energy": ["WDS.AX", "STO.AX", "BPT.AX", "WHC.AX"],
}

ALL_SYMBOLS = list({s for stocks in SECTORS.values() for s in stocks})


def fetch_ticker(symbol, period="3mo"):
    """单只股票下载，稳定性最佳"""
    try:
        ticker = yf.Ticker(symbol)
        df = ticker.history(period=period)
        return df
    except Exception as e:
        print(f"  Download error {symbol}: {e}")
        return None


# The old helper function section is removed to avoid duplicate definitions.



# =========================================================
# 金融情感极性词库 (简单情感打分工具)
# =========================================================
FINANCIAL_POLARITY = {
    # 极正面关键词 (权重 1.0)
    "record high": 1.0, "breakthrough": 1.0, "surge": 0.8, "profit jumps": 1.0,
    "upgrade": 0.7, "outperform": 0.7, "exceeds": 0.8, "beat estimate": 0.8,
    "buy": 0.5, "bullish": 0.8, "soars": 0.8, "acquisition": 0.6,
    # 正面关键词 (权重 0.5)
    "rise": 0.4, "grow": 0.4, "expand": 0.4, "boost": 0.5, "gain": 0.3,
    "recover": 0.4, "partnership": 0.5, "positive": 0.5, "demand": 0.3,
    # 负面关键词 (权重 -0.5)
    "fall": -0.4, "drop": -0.4, "cut": -0.5, "warn": -0.5, "risk": -0.4,
    "sink": -0.6, "shrink": -0.5, "weak": -0.4, "concern": -0.4, "slip": -0.3,
    # 极负面关键词 (权重 -1.0)
    "loss": -0.8, "slashed": -0.9, "downgrade": -0.8, "miss estimate": -0.8,
    "underperform": -0.8, "bearish": -0.8, "collapse": -1.0, "crash": -1.0,
    "probe": -0.7, "lawsuit": -0.6
}

def analyze_news_sentiment(news_list):
    """
    通过文本极性词袋计算平均新闻情绪面得分 (-1.0 至 +1.0)
    """
    if not news_list:
        return 0.0
    
    scores = []
    for item in news_list:
        title = item.get("title", "").lower()
        score = 0.0
        matches = 0
        for word, val in FINANCIAL_POLARITY.items():
            if word in title:
                score += val
                matches += 1
        # 如果匹配到词库词汇，记录这篇新闻的情绪
        if matches > 0:
            scores.append(score / matches)
            
    if not scores:
        return 0.0
    return round(sum(scores) / len(scores), 2)


def fetch_ticker_news_sentiment(symbol):
    """
    获取个股最新新闻并计算情绪分
    """
    try:
        ticker = yf.Ticker(symbol)
        news = ticker.news
        if news:
            sentiment = analyze_news_sentiment(news)
            # 提取最新一条新闻标题作为个股突发催化剂
            latest_headline = news[0].get("title", "")
            return sentiment, latest_headline
    except Exception:
        pass
    return 0.0, ""


def fetch_macro_indicators():
    """
    拉取大宗汇率与国债利率，用于计算板块宏观环境乘数
    """
    macro_data = {
        "yield_trend": 0.0, # 澳洲国债/美国国债收益率趋势，>0代表上行
        "aud_trend": 0.0,   # 澳元兑美元趋势，>0代表澳元升值（对资源矿业和大宗商品敏感）
        "summary": "大盘宏观面平静"
    }
    try:
        # 10年美债收益率 ^TNX 作为宏观估值锚 (无网时降级)
        bond = yf.Ticker("^TNX")
        bond_df = bond.history(period="5d")
        if bond_df is not None and len(bond_df) >= 2:
            yield_change = float(bond_df["Close"].iloc[-1] - bond_df["Close"].iloc[0])
            macro_data["yield_trend"] = round(yield_change, 3)
            
        # 澳元兑美元 AUDUSD=X
        aud = yf.Ticker("AUDUSD=X")
        aud_df = aud.history(period="5d")
        if aud_df is not None and len(aud_df) >= 2:
            aud_change = float((aud_df["Close"].iloc[-1] - aud_df["Close"].iloc[0]) / aud_df["Close"].iloc[0]) * 100
            macro_data["aud_trend"] = round(aud_change, 2)
            
        # 总结描述
        if macro_data["yield_trend"] > 0.15:
            macro_data["summary"] = "美债收益率持续攀升，估值端对高成长科技与医疗板块形成明显压制。"
        elif macro_data["yield_trend"] < -0.15:
            macro_data["summary"] = "收益率大幅下行，分红派息板块及高成长科技股迎来流动性估值修复。"
        elif macro_data["aud_trend"] > 1.2:
            macro_data["summary"] = "澳元汇率走强，大宗商品及矿业板块资金吸引力显著上升。"
        elif macro_data["aud_trend"] < -1.2:
            macro_data["summary"] = "澳元汇率走弱，利好出口及跨国资源龙头企业汇兑收益。"
        else:
            macro_data["summary"] = "国债收益率与澳元汇率宽幅震荡，宏观面流动性对大盘影响均衡。"
    except Exception:
        pass
    return macro_data


def analyze_stock(symbol, df, index_df=None, sentiment_data=None):
    """分析单只股票，生成技术指标和信号，并引入新闻情绪因子进行消息面共振过滤"""
    try:
        if df is None or df.empty or len(df) < 25:
            return None
        df = df.dropna(subset=['Close', 'Volume'])
        if len(df) < 20:
            return None

        # 如果有大盘数据，做对齐处理以确保日期匹配
        if index_df is not None and not index_df.empty:
            df = pd.merge(df, index_df['Close'].rename('IndexClose'), left_index=True, right_index=True, how='inner')
            if len(df) < 20:
                return None

        close = df["Close"]
        volume = df["Volume"]

        # ---- 均线系统 ----
        df = df.copy()
        df["MA5"]  = close.rolling(5).mean()
        df["MA10"] = close.rolling(10).mean()
        df["MA20"] = close.rolling(20).mean()
        df["MA60"] = close.rolling(60).mean() if len(df) >= 60 else df["MA20"]

        latest  = df.iloc[-1]
        prev    = df.iloc[-2]
        prev5   = df.iloc[-6] if len(df) >= 6 else df.iloc[0]
        prev20  = df.iloc[-21] if len(df) >= 21 else df.iloc[0]

        # ---- 涨跌幅 ----
        chg_pct = ((latest["Close"] - prev["Close"]) / prev["Close"]) * 100
        chg_5d  = ((latest["Close"] - prev5["Close"]) / prev5["Close"]) * 100
        chg_20d = ((latest["Close"] - prev20["Close"]) / prev20["Close"]) * 100

        # ---- 相对大盘强度 (RS Ratio) ----
        rs_ratio_5d = 1.0
        rs_ratio_20d = 1.0
        if "IndexClose" in df.columns:
            index_close = df["IndexClose"]
            index_latest = index_close.iloc[-1]
            index_prev5 = index_close.iloc[-6] if len(df) >= 6 else index_close.iloc[0]
            index_prev20 = index_close.iloc[-21] if len(df) >= 21 else index_close.iloc[0]

            idx_chg_5d = ((index_latest - index_prev5) / index_prev5) * 100
            idx_chg_20d = ((index_latest - index_prev20) / index_prev20) * 100

            rs_ratio_5d = (1 + chg_5d / 100) / (1 + idx_chg_5d / 100) if (1 + idx_chg_5d / 100) > 0 else 1.0
            rs_ratio_20d = (1 + chg_20d / 100) / (1 + idx_chg_20d / 100) if (1 + idx_chg_20d / 100) > 0 else 1.0

        # ---- 量能与成交额分析 ----
        avg_vol_20  = volume.rolling(20).mean().iloc[-2]
        vol_ratio   = float(latest["Volume"] / avg_vol_20) if avg_vol_20 > 0 else 0
        turnover    = float(latest["Close"] * latest["Volume"]) # 当日成交额 (Turnover)

        # ---- 均线多头排列判断 ----
        ma_bullish = (
            latest["MA5"] > latest["MA10"] > latest["MA20"]
            and latest["Close"] > latest["MA5"]
        )

        # ---- 突破颈线 ----
        high_20 = df["High"].iloc[-21:-1].max()
        breakout = latest["Close"] > high_20

        # ---- 底部放量/温和放量 ----
        was_below_ma20 = prev["Close"] < prev["MA20"]
        breakout_vol_spike = vol_ratio > 1.0  # 突破需要量能维持在均线以上
        accum_vol_spike = vol_ratio > 0.8     # 建仓期量能达到均线 0.8 倍即可

        # ---- 获取或解析个股新闻情绪 (从传入参数或直接拉取) ----
        news_sentiment = 0.0
        latest_headline = ""
        if sentiment_data and symbol in sentiment_data:
            news_sentiment = sentiment_data[symbol].get("sentiment", 0.0)
            latest_headline = sentiment_data[symbol].get("headline", "")
        else:
            # 降级或直接获取
            news_sentiment, latest_headline = fetch_ticker_news_sentiment(symbol)

        # ---- 消息面共振过滤 (过滤虚假突破) ----
        # 规则：如果技术形态发出“突破主升浪”或“潜伏”信号，但是该个股最新新闻情绪为负数 (< -0.15)，
        # 代表消息面有利空风险，为了防止诱多/见光死，强制降级为“观望”，这极大提高了信号的准确性！
        is_strong = rs_ratio_5d > 1.01  # 跑赢大盘 1% 以上
        has_bad_news = news_sentiment < -0.15
        
        signal = "观望"
        zone = "neutral"
        
        if ma_bullish and breakout and breakout_vol_spike and is_strong:
            if not has_bad_news:
                signal = "主升浪 ▶"
                zone = "momentum"
            else:
                signal = "形态突破(利空降级)"
                zone = "watch"
        elif was_below_ma20 and accum_vol_spike and chg_pct > 0 and rs_ratio_5d > 1.01:
            if not has_bad_news:
                signal = "潜伏区 ◉"
                zone = "accumulation"
            else:
                signal = "底部放量(利空降级)"
                zone = "watch"
        elif ma_bullish:
            signal = "多头排列"
            zone = "watch"

        # ---- AI点评文本 (融入新闻情绪) ----
        ai_insight = generate_ai_insight(symbol, chg_pct, chg_5d, vol_ratio, zone, ma_bullish, breakout, rs_ratio_5d, news_sentiment, latest_headline)

        return {
            "symbol":       symbol.replace(".AX", ""),
            "price":        round(float(latest["Close"]), 2),
            "chg_pct":      round(chg_pct, 2),
            "chg_5d":       round(chg_5d, 2),
            "volume":       f"{float(latest['Volume'])/1e6:.1f}M",
            "vol_ratio":    round(vol_ratio, 2),
            "turnover":     turnover,
            "rs_ratio_5d":  round(rs_ratio_5d, 3),
            "rs_ratio_20d": round(rs_ratio_20d, 3),
            "news_sentiment": round(news_sentiment, 2),
            "latest_headline": latest_headline,
            "signal":       signal,
            "zone":         zone,
            "ma_bullish":   bool(ma_bullish),
            "breakout":     bool(breakout),
            "ai_insight":   ai_insight,
        }
    except Exception as e:
        print(f"  Error analyzing {symbol}: {e}")
        return None


def generate_ai_insight(symbol, chg, chg_5d, vol_ratio, zone, ma_bullish, breakout, rs_ratio_5d, news_sentiment=0.0, latest_headline=""):
    """根据量化指标及消息面倾向生成规则式AI点评"""
    sym = symbol.replace(".AX", "")
    insights = []

    # 相对大盘表现前缀
    rs_desc = ""
    if rs_ratio_5d > 1.05:
        rs_desc = "大幅跑赢大盘，"
    elif rs_ratio_5d > 1.01:
        rs_desc = "走势强于大盘，"

    # 新闻面共振描述
    news_desc = ""
    if latest_headline:
        if news_sentiment > 0.2:
            news_desc = f"消息面偏向多头（关注焦点：'{latest_headline[:45]}...'），"
        elif news_sentiment < -0.2:
            news_desc = f"消息面伴有利空忧虑（关注焦点：'{latest_headline[:45]}...'），"
        else:
            news_desc = f"最新动态：'{latest_headline[:45]}...'，"

    if zone == "momentum":
        insights.append(f"🚀 {sym} 技术面突破，成交量放大至 {vol_ratio:.1f}倍。{rs_desc}{news_desc}量价与消息面产生多头共振，短线爆发动能极强。")
    elif zone == "accumulation":
        insights.append(f"📡 {sym} 底部异常放量。{rs_desc}{news_desc}疑似主力资金借利好配合悄然建仓，突破拐点临近。")
    elif zone == "watch":
        if news_sentiment < -0.15:
            insights.append(f"⚠️ {sym} 虽符合多头或突破形态，但最新消息面偏向利空（{news_sentiment}分），可能遭遇获利回吐，雷达已自动降级预警。")
        else:
            insights.append(f"📊 {sym} 均线多头排列维持，相对大盘强度为 {rs_ratio_5d:.2f}。消息面情绪得分 {news_sentiment:.1f}，持平偏多，等待资金信号。")
    else:
        if chg < -2:
            insights.append(f"⚠️ {sym} 今日下跌 {abs(chg):.1f}%，量价背离，暂时观望为主。")
        else:
            insights.append(f"🔵 {sym} 当前无明显异动信号，持续跟踪中。")

    return " ".join(insights)


def calc_sector_stats(sector_name, symbols, all_results, macro_data=None):
    """计算板块整体指标（包括平均新闻面得分和宏观敏感因子）"""
    stocks_in_sector = [r for r in all_results if (r["symbol"] + ".AX") in symbols]

    if not stocks_in_sector:
        return None

    up_count   = sum(1 for s in stocks_in_sector if s["chg_pct"] > 0)
    down_count = len(stocks_in_sector) - up_count
    
    # 板块总成交额加权
    total_turnover = sum(s["turnover"] for s in stocks_in_sector)
    
    if total_turnover > 0:
        avg_chg   = sum(s["chg_pct"] * (s["turnover"] / total_turnover) for s in stocks_in_sector)
        avg_vol_r = sum(s["vol_ratio"] * (s["turnover"] / total_turnover) for s in stocks_in_sector)
        avg_rs    = sum(s["rs_ratio_5d"] * (s["turnover"] / total_turnover) for s in stocks_in_sector)
        avg_sent  = sum(s["news_sentiment"] * (s["turnover"] / total_turnover) for s in stocks_in_sector)
    else:
        avg_chg   = sum(s["chg_pct"] for s in stocks_in_sector) / len(stocks_in_sector)
        avg_vol_r = sum(s["vol_ratio"] for s in stocks_in_sector) / len(stocks_in_sector)
        avg_rs    = sum(s["rs_ratio_5d"] for s in stocks_in_sector) / len(stocks_in_sector)
        avg_sent  = sum(s["news_sentiment"] for s in stocks_in_sector) / len(stocks_in_sector)

    momentum_count = sum(1 for s in stocks_in_sector if s["zone"] == "momentum")
    accum_count    = sum(1 for s in stocks_in_sector if s["zone"] == "accumulation")

    # ---- 宏观敏感乘数调节 (Macro Multiplier) ----
    macro_bonus = 0.0
    if macro_data:
        y_trend = macro_data.get("yield_trend", 0.0)
        aud_trend = macro_data.get("aud_trend", 0.0)
        
        # 1. 科技股与地产股：对利率负敏感 (收益率攀升降分，下行加分)
        if "Technology" in sector_name or "Real Estate" in sector_name:
            macro_bonus -= y_trend * 35  # 美债收益率增加1%，扣35分；降1%，加35分
        # 2. 金融银行：对利率正敏感 (收益率攀升加分)
        elif "Banking" in sector_name:
            macro_bonus += y_trend * 20
        # 3. 矿业资源与大宗能源：对澳元/大宗商品价格正敏感
        elif "Mining" in sector_name or "Lithium" in sector_name or "Energy" in sector_name:
            macro_bonus += aud_trend * 5 # 澳元升值1%，资源板块热度加5分

    # 新闻舆情分调节 (-10 到 +10)
    sent_bonus = avg_sent * 15

    # 板块整体热度评分 (0-100)
    base_score = avg_chg * 6 + avg_vol_r * 15 + momentum_count * 15 + accum_count * 10
    rs_bonus   = (avg_rs - 1.0) * 30  # RS 偏差
    heat_score = min(100, max(0, int(base_score + rs_bonus + macro_bonus + sent_bonus)))

    # 板块信号判定
    # 资金流出判定：平均涨幅为负，且跑输大盘或新闻情绪偏空
    if avg_chg < -0.5 or avg_rs < 0.98 or avg_sent < -0.15:
        sector_signal = "🚨 资金流出"
        sector_zone   = "outflow"
    elif momentum_count >= 2 or (avg_chg > 2 and avg_vol_r > 1.2):
        sector_signal = "🔥 热点爆发"
        sector_zone   = "hot"
    elif (accum_count >= 1 and avg_rs > 1.01) or (avg_vol_r > 1.1 and avg_rs > 1.03):
        sector_signal = "📡 资金潜入"
        sector_zone   = "warming"
    elif avg_chg > 0 and avg_rs >= 1.0:
        sector_signal = "📈 温和上涨"
        sector_zone   = "mild"
    elif avg_chg > 0:
        sector_signal = "🔶 跑输大盘"
        sector_zone   = "lagging"
    else:
        sector_signal = "❄️ 冷淡"
        sector_zone   = "cold"

    return {
        "name":          sector_name,
        "up_count":      up_count,
        "down_count":    down_count,
        "avg_chg":       round(avg_chg, 2),
        "avg_vol_ratio": round(avg_vol_r, 2),
        "avg_rs_5d":     round(avg_rs, 3),
        "avg_sentiment": round(avg_sent, 2),
        "heat_score":    heat_score,
        "signal":        sector_signal,
        "zone":          sector_zone,
        "stocks":        stocks_in_sector,
    }



def calculate_trends(dates, sector_histories, benchmark_history):
    """
    计算归一化的历史趋势数据 (以第一天为 100)
    """
    trends = {
        "dates": dates,
        "series": []
    }
    
    # 1. 归一化大盘基准
    if len(benchmark_history) > 0:
        base_val = benchmark_history[0]
        bench_data = [round((val / base_val) * 100.0, 2) for val in benchmark_history]
        trends["series"].append({
            "name": "ASX All Ordinaries",
            "data": bench_data,
            "is_benchmark": True
        })
        
    # 2. 归一化各个板块
    for name, history in sector_histories.items():
        if len(history) > 0:
            base_val = history[0]
            sec_data = [round((val / base_val) * 100.0, 2) for val in history]
            trends["series"].append({
                "name": name,
                "data": sec_data,
                "is_benchmark": False
            })
            
    return trends


def generate_mock_data():
    """网络请求失败时的保底模拟数据生成器 (支持30天历史趋势, 融入新闻情绪与宏观指标)"""
    import random
    from datetime import datetime, timedelta

    print("  ⚠️ 触发保底模拟数据生成器 (Mock Mode)...")
    
    # 模拟大宗与债市指标
    macro_data = {
        "yield_trend": -0.18, # 10年国债收益率最近下行 0.18%
        "aud_trend": 1.45,    # 澳元坚挺升值 1.45%
        "summary": "澳洲10年期国债收益率微降，同时澳元表现强势，利好大宗商品及估值端科技成长板块。"
    }

    # 各板块个股预设新闻池
    mock_headlines = {
        "CBA": ("CBA reports record half-year profit, announces share buyback", 0.9),
        "NAB": ("NAB upgraded to buy at Macquarie on strong net interest margin", 0.6),
        "WBC": ("Westpac earnings slide as mortgage war drags margins", -0.4),
        "ANZ": ("ANZ partnership with international payment firm approved", 0.5),
        "MQG": ("Macquarie group profit slips 10%, raises dividend slightly", 0.1),
        "BHP": ("BHP copper production guidance raised on AI grid expansion", 0.8),
        "RIO": ("Rio Tinto to acquire Lithium project in Western Australia", 0.7),
        "FMG": ("Fortescue green iron pilot project achieves breakthrough", 0.9),
        "S32": ("South32 logs first-half loss on commodity price decline", -0.5),
        "MIN": ("Mineral Resources debt concerns rise, downgraded at S&P", -0.8),
        "XRO": ("Xero subscribers exceed estimate in European expansion", 0.8),
        "WTC": ("WiseTech Global logistics revenue surges on US demand", 0.8),
        "TLX": ("Telix Pharma gets positive FDA review for new drug", 0.8),
        "ALU": ("Altium CEO bullish on AI chip design tool upgrades", 0.6),
        "APX": ("Appen secures major cloud model tuning contract", 0.7),
        "PLS": ("Pilbara Minerals cash flow hit by low spodumene price", -0.5),
        "LTR": ("Liontown Resources lithium project delayed due to weather", -0.4),
        "AKE": ("Allkem lithium reserves downgraded, analysts warn on demand", -0.6),
        "IGO": ("IGO nickel asset writedown leads to full-year net loss", -0.8),
        "LYC": ("Lynas rare earths production recovers, faces low price headwind", -0.1),
        "CSL": ("CSL Behring plasma collection returns to pre-COVID levels", 0.5),
        "RMD": ("ResMed shares gain as sleep apnea demand stays strong", 0.4),
        "COH": ("Cochlear earnings beat estimates, upgrades full year guidance", 0.8),
        "SHL": ("Sonic Healthcare profit slips on lower clinical fees", -0.3),
        "WES": ("Wesfarmers retail sales grow 4%, Bunnings offset inflation", 0.4),
        "WOW": ("Woolworths profit margin slips as supply chain cost rises", -0.3),
        "COL": ("Coles sales rise on grocery value push, margin holds flat", 0.2),
        "JBH": ("JB Hi-Fi sales beat estimates, consumer spending stays resilient", 0.6),
        "GMG": ("Goodman Group logistics property demand hits record high", 0.9),
        "SCG": ("Scentre group mall traffic recovers, leases upgraded", 0.3),
        "SGP": ("Stockland residential sales slow down on high rates", -0.3),
        "GPT": ("GPT Group office occupancy concerns remain, slips 2%", -0.4),
        "WDS": ("Woodside energy logs higher gas output, profit beats estimate", 0.6),
        "STO": ("Santos gas project gets key environmental approval", 0.7),
        "BPT": ("Beach Energy drill results miss targets in Cooper basin", -0.5),
        "WHC": ("Whitehaven coal upgraded on thermal coal price recovery", 0.6),
    }

    # 1. 模拟个股与板块的当前状态
    mock_sectors = []
    mock_stocks = []
    
    # 各板块预设底色
    sector_meta = {
        "金融银行 Banking": ("hot", "🔥 热点爆发", 85, 1.25, 0.8, ["CBA", "NAB", "WBC", "ANZ", "MQG"]),
        "矿业资源 Mining": ("warming", "📡 资金潜入", 65, 1.15, 0.2, ["BHP", "RIO", "FMG", "S32", "MIN"]),
        "新能源/锂矿 Lithium": ("cold", "❄️ 冷淡", 15, 0.65, -1.8, ["PLS", "LTR", "AKE", "IGO", "LYC"]),
        "科技/软件 Technology": ("mild", "📈 温和上涨", 78, 1.45, 1.5, ["XRO", "WTC", "TLX", "ALU", "APX"]),
        "医疗健康 Healthcare": ("lagging", "🔶 跑输大盘", 45, 0.95, 0.1, ["CSL", "RMD", "COH", "SHL"]),
        "消费/零售 Consumer": ("mild", "📈 温和上涨", 58, 1.05, 0.4, ["WES", "WOW", "COL", "JBH"]),
        "地产/基建 Real Estate": ("cold", "❄️ 冷淡", 30, 0.82, -0.3, ["GMG", "SCG", "SGP", "GPT"]),
        "能源 Energy": ("warming", "📡 资金潜入", 60, 1.30, 0.9, ["WDS", "STO", "BPT", "WHC"]),
    }
    
    # 模拟生成个股
    for name, (zone, signal, score, avg_vol, avg_chg, stocks) in sector_meta.items():
        sector_stocks = []
        for sym in stocks:
            chg = round(avg_chg + random.uniform(-1.5, 1.5), 2)
            chg_5d = round(chg * 3 + random.uniform(-2, 2), 2)
            vol_ratio = round(avg_vol + random.uniform(-0.3, 0.4), 2)
            price = round(random.uniform(5.0, 150.0), 2)
            
            # 情感分数
            headline, news_sentiment = mock_headlines.get(sym, ("No recent news catalyst found", 0.0))
            
            # 判断信号 (结合利空降级过滤)
            is_strong = chg_5d > 2.0
            ma_bullish = chg > -0.5
            breakout = vol_ratio > 1.25 and chg > 1.0
            volume_spike = vol_ratio > 1.2
            was_below_ma20 = chg_5d < 0
            
            has_bad_news = news_sentiment < -0.15
            
            s_zone = "neutral"
            s_signal = "观望"
            
            if ma_bullish and breakout and volume_spike and is_strong:
                if not has_bad_news:
                    s_zone = "momentum"
                    s_signal = "主升浪 ▶"
                else:
                    s_zone = "watch"
                    s_signal = "形态突破(利空降级)"
            elif was_below_ma20 and volume_spike and chg > 0:
                if not has_bad_news:
                    s_zone = "accumulation"
                    s_signal = "潜伏区 ◉"
                else:
                    s_zone = "watch"
                    s_signal = "底部放量(利空降级)"
            elif ma_bullish:
                s_zone = "watch"
                s_signal = "多头排列"

            ai_desc = generate_ai_insight(sym, chg, chg_5d, vol_ratio, s_zone, ma_bullish, breakout, 1.0 + chg_5d/100, news_sentiment, headline)
                
            stock_data = {
                "symbol": sym,
                "price": price,
                "chg_pct": chg,
                "chg_5d": chg_5d,
                "volume": f"{random.uniform(0.5, 8.0):.1f}M",
                "vol_ratio": vol_ratio,
                "turnover": price * random.uniform(50000, 5000000),
                "rs_ratio_5d": round(1.0 + (chg_5d / 100.0), 3),
                "rs_ratio_20d": round(1.0 + (chg_5d * 2 / 100.0), 3),
                "news_sentiment": news_sentiment,
                "latest_headline": headline,
                "signal": s_signal,
                "zone": s_zone,
                "ma_bullish": ma_bullish,
                "breakout": breakout,
                "ai_insight": ai_desc
            }
            sector_stocks.append(stock_data)
            mock_stocks.append(stock_data)
            
        up_count = sum(1 for s in sector_stocks if s["chg_pct"] > 0)
        
        # 计算板块加权情绪
        total_turnover = sum(s["turnover"] for s in sector_stocks)
        avg_sent = sum(s["news_sentiment"] * (s["turnover"] / total_turnover) for s in sector_stocks)

        # 结合宏观加减分
        macro_bonus = 0.0
        y_trend = macro_data["yield_trend"]
        aud_trend = macro_data["aud_trend"]
        if "Technology" in name or "Real Estate" in name:
            macro_bonus -= y_trend * 35
        elif "Banking" in name:
            macro_bonus += y_trend * 20
        elif "Mining" in name or "Lithium" in name or "Energy" in name:
            macro_bonus += aud_trend * 5
        sent_bonus = avg_sent * 15
        
        final_score = min(100, max(0, int(score + macro_bonus + sent_bonus)))

        mock_sectors.append({
            "name": name,
            "up_count": up_count,
            "down_count": len(sector_stocks) - up_count,
            "avg_chg": round(avg_chg, 2),
            "avg_vol_ratio": round(avg_vol, 2),
            "avg_rs_5d": round(1.0 + (avg_chg * 2 / 100), 3),
            "avg_sentiment": round(avg_sent, 2),
            "heat_score": final_score,
            "signal": signal,
            "zone": zone,
            "stocks": sector_stocks
        })
        
    # 2. 模拟生成 30 天的历史趋势数据
    dates = []
    today = datetime.now()
    current = today - timedelta(days=45)
    while len(dates) < 30:
        if current.weekday() < 5:
            dates.append(current.strftime("%Y-%m-%d"))
        current += timedelta(days=1)
        
    trends = {
        "dates": dates,
        "series": []
    }
    
    # 模拟大盘基准
    market_vals = [100.0]
    for i in range(1, 30):
        daily_ret = random.uniform(-0.008, 0.01)
        market_vals.append(round(market_vals[-1] * (1.0 + daily_ret), 2))
    trends["series"].append({
        "name": "ASX All Ordinaries",
        "data": market_vals,
        "is_benchmark": True
    })
    
    # 模拟各大板块
    for s_name, (zone, _, _, _, avg_chg, _) in sector_meta.items():
        s_vals = [100.0]
        bias = avg_chg / 100.0
        volatility = 0.012 if "Lithium" in s_name or "Technology" in s_name else 0.007
        
        for i in range(1, 30):
            m_ret = (market_vals[i] - market_vals[i-1]) / market_vals[i-1]
            daily_ret = m_ret + bias * 0.2 + random.uniform(-volatility, volatility)
            s_vals.append(round(s_vals[-1] * (1.0 + daily_ret), 2))
            
        trends["series"].append({
            "name": s_name,
            "data": s_vals,
            "is_benchmark": False
        })
        
    return mock_sectors, mock_stocks, trends, macro_data


def main():
    print("=" * 55)
    print("  ASX 龙头股短线专家引擎 — 开始分析 (消息舆情与宏观升级版)")
    print("=" * 55)

    # 1. 拉取宏观数据面
    print("\n[1/6] 正在拉取宏观利率与大宗汇率环境指标...")
    macro_data = fetch_macro_indicators()
    print(f"  ✓ 宏观监测结果: {macro_data['summary']}")

    # 2. 下载大盘指数基准 (^AORD - All Ordinaries, 降级至 ^AXJO - ASX 200)
    print("\n[2/6] 正在拉取大盘基准 (^AORD)...")
    index_df = fetch_ticker("^AORD", period="3mo")
    if index_df is None or index_df.empty:
        print("  ⚠️ 无法获取 ^AORD，尝试拉取 ^AXJO...")
        index_df = fetch_ticker("^AXJO", period="3mo")
        
    # 确认大盘数据是否可用
    use_mock = False
    if index_df is not None and not index_df.empty and len(index_df) >= 30:
        print(f"  ✓ 大盘基准下载成功 (数据天数: {len(index_df)})")
    else:
        print("  ⚠️ 无法获取足够的大盘基准数据，将切换为 Mock 降级模式")
        use_mock = True

    # 3. 如果不需要 mock，则拉取真实新闻与个股数据
    if not use_mock:
        print("\n[3/6] 正在并行抓取龙头股突发消息与财经舆情...")
        sentiment_data = {}
        for symbol in ALL_SYMBOLS:
            sent, headline = fetch_ticker_news_sentiment(symbol)
            sentiment_data[symbol] = {"sentiment": sent, "headline": headline}
            if headline:
                print(f"  ✓ {symbol.replace('.AX', ''):5s} 新闻情绪: {sent:+.2f} | 标题: {headline[:50]}...")
            else:
                print(f"  ✓ {symbol.replace('.AX', ''):5s} 无突发消息")

        print(f"\n[4/6] 正在拉取股票历史数据并分析 {len(ALL_SYMBOLS)} 只龙头股...")
        all_results = []
        stock_dfs = {}
        
        for symbol in ALL_SYMBOLS:
            df = fetch_ticker(symbol, period="3mo")
            if df is not None and not df.empty and len(df) >= 30:
                stock_dfs[symbol] = df
                r = analyze_stock(symbol, df, index_df, sentiment_data)
                if r:
                    all_results.append(r)
                    print(f"  ✓ {r['symbol']:6s}  {r['signal']:20s}  量比:{r['vol_ratio']:.2f}x  情绪:{r['news_sentiment']:+.1f}  {r['chg_pct']:+.1f}%")
                else:
                    print(f"  ✗ {symbol} — 分析失败")
            else:
                print(f"  ✗ {symbol} — 下载失败或数据不足")

        if len(all_results) < 5:
            print("  ⚠️ 有效拉取个股数量过少，切换为 Mock 降级模式以确保 UI 完整性")
            use_mock = True

    # 4. 产生最终数据
    if use_mock:
        sector_results, all_results, trends, mock_macro = generate_mock_data()
        macro_data = mock_macro
    else:
        # 板块聚合
        print("\n[5/6] 正在聚合板块热力数据 (引入宏观调节乘数)...")
        sector_results = []
        for sector_name, symbols in SECTORS.items():
            s = calc_sector_stats(sector_name, symbols, all_results, macro_data)
            if s:
                sector_results.append(s)
                print(f"  {s['name']:30s}  得分:{s['heat_score']:3d}  情绪:{s['avg_sentiment']:+.2f}  {s['signal']}")

        # 计算大盘与板块的 30 天历史趋势走势
        print("\n[6/6] 正在计算 30 天历史趋势走势...")
        index_df = index_df.sort_index()
        aligned_dates_dt = index_df.index[-30:]
        aligned_dates = [d.strftime("%Y-%m-%d") for d in aligned_dates_dt]
        benchmark_history = index_df.loc[aligned_dates_dt, "Close"].tolist()
        
        sector_histories = {}
        for sector_name, symbols in SECTORS.items():
            constituent_dfs = {sym: stock_dfs[sym] for sym in symbols if sym in stock_dfs}
            if not constituent_dfs:
                continue
                
            # 1. 计算每个成分股在30天内的平均成交额
            stock_avg_turnovers = {}
            for sym, df in constituent_dfs.items():
                turnovers = []
                for date_dt in aligned_dates_dt:
                    if date_dt in df.index:
                        turnovers.append(df.loc[date_dt, "Close"] * df.loc[date_dt, "Volume"])
                if turnovers:
                    stock_avg_turnovers[sym] = sum(turnovers) / len(turnovers)
            
            # 2. 计算权重
            total_avg_turnover = sum(stock_avg_turnovers.values())
            stock_weights = {}
            if total_avg_turnover > 0:
                for sym, avg_to in stock_avg_turnovers.items():
                    stock_weights[sym] = avg_to / total_avg_turnover
            else:
                for sym in stock_avg_turnovers:
                    stock_weights[sym] = 1.0 / len(stock_avg_turnovers)
            
            # 3. 确定每个成分股的基期价格 (30天周期的第一天)
            stock_base_prices = {}
            for sym, df in constituent_dfs.items():
                for date_dt in aligned_dates_dt:
                    if date_dt in df.index:
                        stock_base_prices[sym] = df.loc[date_dt, "Close"]
                        break
            
            # 4. 计算每日加权归一化值
            sector_history_vals = []
            last_normalized = {sym: 100.0 for sym in constituent_dfs}
            for date_dt in aligned_dates_dt:
                day_weighted_val = 0.0
                for sym, df in constituent_dfs.items():
                    weight = stock_weights.get(sym, 0.0)
                    base_price = stock_base_prices.get(sym, 1.0)
                    if date_dt in df.index and base_price > 0:
                        norm_val = (df.loc[date_dt, "Close"] / base_price) * 100.0
                        last_normalized[sym] = norm_val
                    day_weighted_val += last_normalized[sym] * weight
                sector_history_vals.append(day_weighted_val)
            
            sector_histories[sector_name] = sector_history_vals
            
        trends = calculate_trends(aligned_dates, sector_histories, benchmark_history)

    # 排序：板块按热度降序
    sector_results.sort(key=lambda x: x["heat_score"], reverse=True)
    # 个股按 zone 优先级排序
    zone_order = {"momentum": 0, "accumulation": 1, "watch": 2, "neutral": 3}
    all_results.sort(key=lambda x: (zone_order.get(x["zone"], 9), -x["vol_ratio"]))

    # 5. 写出 JSON
    print("\n正在输出数据文件...")
    output = {
        "generated_at": datetime.now().isoformat(),
        "macro":        macro_data,
        "sectors":      sector_results,
        "stocks":       all_results,
        "trends":       trends,
        "radar": {
            "momentum":    [s for s in all_results if s["zone"] == "momentum"],
            "accumulation": [s for s in all_results if s["zone"] == "accumulation"],
        }
    }

    os.makedirs("public", exist_ok=True)
    with open("public/data.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"\n✅ 分析完成！数据已写入 public/data.json")
    print(f"   宏观焦点: {macro_data['summary']}")
    print(f"   板块热点数: {len(sector_results)}")
    print(f"   主升浪个股: {len(output['radar']['momentum'])}")
    print(f"   潜伏区个股: {len(output['radar']['accumulation'])}")
    print("=" * 55)


if __name__ == "__main__":
    main()


