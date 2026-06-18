import pandas as pd
from macro_fetcher import fetch_ticker_news_sentiment

# =========================================================
# ASX 板块分组 (龙头股，已扩容以减少样本偏差)
# =========================================================
SECTORS = {
    "金融银行 Banking": [
        "CBA.AX", "NAB.AX", "WBC.AX", "ANZ.AX", "MQG.AX", 
        "BEN.AX", "BOQ.AX", "SUN.AX"
    ],
    "矿业资源 Mining": [
        "BHP.AX", "RIO.AX", "FMG.AX", "S32.AX", "MIN.AX", 
        "NST.AX", "EVN.AX", "SFR.AX"
    ],
    "新能源/锂矿 Lithium": [
        "PLS.AX", "LTR.AX", "IGO.AX", "LYC.AX", "WC8.AX"
    ],
    "科技/软件 Technology": [
        "XRO.AX", "WTC.AX", "TLX.AX", "AD8.AX", "APX.AX", 
        "TNE.AX", "NXT.AX", "DDR.AX"
    ],
    "医疗健康 Healthcare": [
        "CSL.AX", "RMD.AX", "COH.AX", "SHL.AX", 
        "FPH.AX", "ANN.AX", "SIG.AX"
    ],
    "消费/零售 Consumer": [
        "WES.AX", "WOW.AX", "COL.AX", "JBH.AX", 
        "MTS.AX", "TWE.AX", "SUL.AX"
    ],
    "地产/基建 Real Estate": [
        "GMG.AX", "SCG.AX", "SGP.AX", "GPT.AX", 
        "CHC.AX", "DXS.AX", "VCX.AX"
    ],
    "能源 Energy": [
        "WDS.AX", "STO.AX", "BPT.AX", "WHC.AX", 
        "YAL.AX", "NHC.AX", "ORG.AX"
    ],
}

ALL_SYMBOLS = list({s for stocks in SECTORS.values() for s in stocks})

def analyze_stock(symbol, df, index_df=None, sentiment_data=None, waneye_sector_sent=None, halt_signals=False):
    """分析单只股票，生成技术指标和信号，并引入新闻舆情进行降级过滤"""
    try:
        if df is None or df.empty or len(df) < 25:
            return None
        df = df.dropna(subset=['Close', 'Volume'])
        if len(df) < 20:
            return None

        # 如果有大盘数据，做对齐处理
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
        turnover    = float(latest["Close"] * latest["Volume"])

        # ---- 均线多头排列判断 ----
        ma_bullish = (
            latest["MA5"] > latest["MA10"] > latest["MA20"]
            and latest["Close"] > latest["MA5"]
        )

        # ---- 突破颈线 ----
        high_20 = df["High"].iloc[-21:-1].max()
        breakout = latest["Close"] > high_20

        # ---- 放量判断 ----
        was_below_ma20 = prev["Close"] < prev["MA20"]
        breakout_vol_spike = vol_ratio > 1.0
        accum_vol_spike = vol_ratio > 0.8

        # ---- 情感值计算 (融合个股 yfinance 舆情和 Waneye 板块舆情) ----
        news_sentiment = 0.0
        latest_headline = ""
        if sentiment_data and symbol in sentiment_data:
            news_sentiment = sentiment_data[symbol].get("sentiment", 0.0)
            latest_headline = sentiment_data[symbol].get("headline", "")
        else:
            news_sentiment, latest_headline = fetch_ticker_news_sentiment(symbol)
            
        # 融合机制：如果 yfinance 个股新闻缺失或平淡，继承 Waneye 对应的行业情绪分
        if news_sentiment == 0.0 and waneye_sector_sent:
            for sec_name, symbols in SECTORS.items():
                if symbol in symbols:
                    news_sentiment = waneye_sector_sent.get(sec_name, 0.0)
                    break

        is_strong = rs_ratio_5d > 1.01
        has_bad_news = news_sentiment < -0.15
        
        signal = "观望"
        zone = "neutral"
        
        # 信号下发控制
        if halt_signals:
            signal = "信号已拦截"
            zone = "neutral"
        else:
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

        ai_insight = generate_ai_insight(symbol, chg_pct, chg_5d, vol_ratio, zone, ma_bullish, breakout, rs_ratio_5d, news_sentiment, latest_headline, halt_signals)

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

def generate_ai_insight(symbol, chg, chg_5d, vol_ratio, zone, ma_bullish, breakout, rs_ratio_5d, news_sentiment=0.0, latest_headline="", halt_signals=False):
    """根据量化指标及消息面倾向生成规则式AI点评"""
    sym = symbol.replace(".AX", "")
    insights = []

    if halt_signals:
        return f"⚠️ 鉴于当前系统触发交易阀门拦截或全真数据失效，{sym} 的交易信号已被自动拦截锁定，请保持观望。"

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

def calc_sector_stats(sector_name, symbols, all_results, macro_data=None, waneye_sector_sent=None, halt_signals=False, risk_penalty=0, opportunity_boost=0, defensive_boost=0, matched_risks=None, matched_opportunities=None, matched_defensive=None):
    """计算板块整体指标"""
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

    # 允许覆盖为 Waneye 抓取到的行业舆情值
    if waneye_sector_sent and sector_name in waneye_sector_sent:
        avg_sent = waneye_sector_sent[sector_name]

    momentum_count = sum(1 for s in stocks_in_sector if s["zone"] == "momentum")
    accum_count    = sum(1 for s in stocks_in_sector if s["zone"] == "accumulation")

    # ---- 宏观敏感乘数调节 (Macro Multiplier) ----
    macro_bonus = 0.0
    if macro_data:
        y_trend = macro_data.get("yield_trend", 0.0)
        aud_trend = macro_data.get("aud_trend", 0.0)
        
        if "Technology" in sector_name or "Real Estate" in sector_name:
            macro_bonus -= y_trend * 35  
        elif "Banking" in sector_name:
            macro_bonus += y_trend * 20
        elif "Mining" in sector_name or "Lithium" in sector_name or "Energy" in sector_name:
            macro_bonus += aud_trend * 5 

    # 新闻舆情分调节
    sent_bonus = avg_sent * 15

    # 板块整体热度评分 (0-100) — 融入Waneye风险惩罚、战术机会、防御策略调节
    base_score = avg_chg * 6 + avg_vol_r * 15 + momentum_count * 15 + accum_count * 10
    rs_bonus   = (avg_rs - 1.0) * 30  
    heat_score = min(100, max(0, int(base_score + rs_bonus + macro_bonus + sent_bonus - risk_penalty + opportunity_boost + defensive_boost)))

    # 板块信号判定
    if halt_signals:
        sector_signal = "信号已拦截"
        sector_zone   = "cold"
    else:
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
        "matched_risks": matched_risks or [],
        "matched_opportunities": matched_opportunities or [],
        "matched_defensive": matched_defensive or [],
    }

def calculate_trends(dates, sector_histories, benchmark_history):
    """计算归一化的历史趋势数据 (以第一天为 100)"""
    trends = {
        "dates": dates,
        "series": []
    }
    
    if len(benchmark_history) > 0:
        base_val = benchmark_history[0]
        bench_data = [round((val / base_val) * 100.0, 2) for val in benchmark_history]
        trends["series"].append({
            "name": "ASX All Ordinaries",
            "data": bench_data,
            "is_benchmark": True
        })
        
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
