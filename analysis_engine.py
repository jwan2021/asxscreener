import json
import os
import time
from datetime import datetime, timezone
from dotenv import load_dotenv
load_dotenv()

# =========================================================
# 清除沙盒环境中可能阻断外网的局部代理环境变量，确保直连拉取真实数据
# =========================================================
for key in ["http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY"]:
    if key in os.environ:
        os.environ.pop(key)

# =========================================================
# 手动控制阀门：如果设为 True，强制禁止交易信号下发
# =========================================================
MANUAL_HALT_SIGNALS = False

# Import modular components
from waneye_scraper import fetch_waneye_data, analyze_waneye_sentiment, match_text_to_sectors
from macro_fetcher import fetch_macro_indicators, fetch_ticker, fetch_ticker_news_sentiment
from stock_analyzer import SECTORS, ALL_SYMBOLS, analyze_stock, calc_sector_stats, calculate_trends
from mock_generator import generate_mock_data
from db_writer import write_to_db, write_daily_prices_to_db
from backtest_engine import run_backtest
from strategy_config import ALGO_VERSION, STRATEGY_CONFIG

def main():
    print("=" * 55)
    print("  ASX 龙头股短线专家引擎 — 开始分析 (模块重构版)")
    print("=" * 55)

    warnings_list = []
    use_mock = False
    stock_dfs = {}

    # 1. 抓取 Waneye 全球宏观与舆情数据 (做为行业舆情指标支撑)
    print("\n[1/7] 正在抓取 Waneye.com 全球金融情绪与头条...")
    waneye_data = fetch_waneye_data()
    waneye_sector_sent = {}
    if waneye_data and waneye_data["headlines"]:
        waneye_sector_sent = analyze_waneye_sentiment(waneye_data["headlines"])
    else:
        warnings_list.append("无法连接到 Waneye.com 获取实时全球舆情，已使用备用本地策略")
        waneye_data = {
            "score": 50,
            "sentiment": "Neutral",
            "highlights": [],
            "headlines": [],
            "risks": [],
            "opportunities": [],
            "defensive": []
        }

    # 2. 拉取宏观数据面
    print("\n[2/7] 正在拉取宏观利率与大宗汇率环境指标...")
    macro_data = fetch_macro_indicators()
    print(f"  ✓ 宏观监测结果: {macro_data['summary']}")

    # 3. 下载大盘指数基准
    print("\n[3/7] 正在拉取大盘基准 (^AORD)...")
    index_df = fetch_ticker("^AORD", period="3mo")
    if index_df is None or index_df.empty:
        print("  ⚠️ 无法获取 ^AORD，尝试拉取 ^AXJO...")
        warnings_list.append("大盘基准 ^AORD 抓取失败，降级至 ^AXJO 基准")
        index_df = fetch_ticker("^AXJO", period="3mo")
        
    if index_df is not None and not index_df.empty and len(index_df) >= 30:
        print(f"  ✓ 大盘基准下载成功 (数据天数: {len(index_df)})")
    else:
        print("  ⚠️ 无法获取足够的大盘基准数据，将切换为 Mock 降级模式")
        warnings_list.append("大盘数据不足，强制切换至全仿真 Mock 模式")
        use_mock = True

    # Calculate modifiers from risks and recommendations to check valve status
    sector_risk_penalties = {s: 0 for s in SECTORS}
    sector_opportunity_boosts = {s: 0 for s in SECTORS}
    sector_defensive_boosts = {s: 0 for s in SECTORS}
    
    sector_matched_risks = {s: [] for s in SECTORS}
    sector_matched_opportunities = {s: [] for s in SECTORS}
    sector_matched_defensive = {s: [] for s in SECTORS}
    
    threat_values = []
    
    if waneye_data:
        for r in waneye_data.get("risks", []):
            impact = (r.get("impact") or "").strip().lower()
            likelihood = (r.get("likelihood") or "").strip().lower()
            title = r.get("title") or ""
            mitigation = r.get("mitigation") or ""
            
            threat_val = 0
            if impact == "high":
                threat_val += 6
            elif impact == "medium":
                threat_val += 3
            else:
                threat_val += 1
                
            if likelihood == "high":
                threat_val += 4
            elif likelihood == "medium":
                threat_val += 2
            else:
                threat_val += 1
            
            threat_values.append(threat_val)
            
            # 使用包含置信度的匹配
            matched_sec_conf = []
            matched_sec_conf.extend(match_text_to_sectors(title))
            matched_sec_conf.extend(match_text_to_sectors(mitigation))
            for s in SECTORS:
                s_clean = s.lower()
                if any(part in title.lower() or part in mitigation.lower() for part in s_clean.replace('/', ' ').split()):
                    if not any(x["sector"] == s for x in matched_sec_conf):
                        matched_sec_conf.append({"sector": s, "confidence": "high"})
            
            sec_dict = {}
            for x in matched_sec_conf:
                sec = x["sector"]
                conf = x["confidence"]
                if sec not in sec_dict or (sec_dict[sec] == "low" and conf == "high"):
                    sec_dict[sec] = conf
            
            penalty = 15 if impact == "high" else (8 if impact == "medium" else 3)
            for s, conf in sec_dict.items():
                if conf == "high":
                    sector_risk_penalties[s] += penalty
                
                r_with_conf = r.copy()
                r_with_conf["match_confidence"] = conf
                sector_matched_risks[s].append(r_with_conf)
        
        for o in waneye_data.get("opportunities", []):
            title = o.get("title") or ""
            desc = o.get("description") or ""
            
            matched_sec_conf = []
            matched_sec_conf.extend(match_text_to_sectors(title))
            matched_sec_conf.extend(match_text_to_sectors(desc))
            for s in SECTORS:
                s_clean = s.lower()
                if any(part in title.lower() or part in desc.lower() for part in s_clean.replace('/', ' ').split()):
                    if not any(x["sector"] == s for x in matched_sec_conf):
                        matched_sec_conf.append({"sector": s, "confidence": "high"})
            
            sec_dict = {}
            for x in matched_sec_conf:
                sec = x["sector"]
                conf = x["confidence"]
                if sec not in sec_dict or (sec_dict[sec] == "low" and conf == "high"):
                    sec_dict[sec] = conf
                    
            for s, conf in sec_dict.items():
                if conf == "high":
                    sector_opportunity_boosts[s] += 10
                
                o_with_conf = o.copy()
                o_with_conf["match_confidence"] = conf
                sector_matched_opportunities[s].append(o_with_conf)
                
        for d in waneye_data.get("defensive", []):
            title = d.get("title") or ""
            desc = d.get("description") or ""
            
            matched_sec_conf = []
            matched_sec_conf.extend(match_text_to_sectors(title))
            matched_sec_conf.extend(match_text_to_sectors(desc))
            for s in SECTORS:
                s_clean = s.lower()
                if any(part in title.lower() or part in desc.lower() for part in s_clean.replace('/', ' ').split()):
                    if not any(x["sector"] == s for x in matched_sec_conf):
                        matched_sec_conf.append({"sector": s, "confidence": "high"})
            
            sec_dict = {}
            for x in matched_sec_conf:
                sec = x["sector"]
                conf = x["confidence"]
                if sec not in sec_dict or (sec_dict[sec] == "low" and conf == "high"):
                    sec_dict[sec] = conf
            
            for s, conf in sec_dict.items():
                if conf == "high":
                    sector_defensive_boosts[s] += 8
                
                d_with_conf = d.copy()
                d_with_conf["match_confidence"] = conf
                sector_matched_defensive[s].append(d_with_conf)

    # 确认交易信号风控状态
    waneye_score = waneye_data.get("score", 50)
    
    # 计算威胁指数：最大单一风险 + 5% 其它风险的累积 (上限 1.5 权重点，避免小风险堆叠导致误熔断)
    if threat_values:
        max_threat = max(threat_values)
        other_threats_sum = sum(threat_values) - max_threat
        global_threat_score = round(max_threat + min(1.5, 0.05 * other_threats_sum), 1)
    else:
        global_threat_score = 0.0
        
    # 3.1 确定风控级别 (根据归一化威胁指数 — 已提高阈值避免过度敏感)
    # 单个最极端风险（Impact High + Likelihood High = 10点）+ 大量累积才触发 high_risk (阈值 >= 12.0)
    # 单个偏高风险（8点）+ 中等累积触发 medium_risk (9.0 <= 阈值 < 12.0)
    # 单个中度风险（5点）+ 轻微累积触发 low_risk (7.0 <= 阈值 < 9.0)
    trading_state = "active"
    if MANUAL_HALT_SIGNALS or (waneye_score < 30) or (global_threat_score >= 12.0):
        trading_state = "high_risk"
    elif (30 <= waneye_score < 40) or (9.0 <= global_threat_score < 12.0):
        trading_state = "medium_risk"
    elif (40 <= waneye_score < 50) or (7.0 <= global_threat_score < 9.0):
        trading_state = "low_risk"

    if MANUAL_HALT_SIGNALS:
        warnings_list.append("手动控制阀门打开，已强制开启高风险预警")
    elif waneye_score < 30:
        warnings_list.append(f"全局市场极度恐慌 (Waneye 得分 {waneye_score} < 30)，触发系统高风险避险机制")
    elif trading_state == "high_risk":
        warnings_list.append(f"全球宏观/地缘政治威胁极高 (威胁指数 {global_threat_score:.1f} >= 10.0)，系统已进入高风险防御状态")
    elif trading_state == "medium_risk":
        warnings_list.append(f"检测到中度市场风险 (Waneye 得分 {waneye_score}, 威胁指数 {global_threat_score:.1f})，系统冻结新增仓，并下发减仓避险提示")
    elif trading_state == "low_risk":
        warnings_list.append(f"检测到轻度市场风险 (Waneye 得分 {waneye_score}, 威胁指数 {global_threat_score:.1f})，系统提高信号触发阈值并建议轻仓操作")

    halt_signals = False

    # 4. 如果不需要 mock，则拉取真实新闻与个股数据
    if not use_mock:
        print("\n[4/7] 正在抓取个股突发消息与财经舆情...")
        sentiment_data = {}
        for i, symbol in enumerate(ALL_SYMBOLS):
            if i > 0 and i % 10 == 0:
                time.sleep(2)  # 速率限制：每 10 只股票暂停 2 秒，避免被 yfinance 封禁
            sentiment_data[symbol] = fetch_ticker_news_sentiment(symbol)

        print(f"\n[5/7] 正在拉取股票历史数据并分析 {len(ALL_SYMBOLS)} 只龙头股...")
        all_results = []
        stock_dfs = {}
        failed_count = 0
        
        for i, symbol in enumerate(ALL_SYMBOLS):
            if i > 0 and i % 10 == 0:
                time.sleep(2)  # 速率限制
            df = fetch_ticker(symbol, period="3mo")
            if df is not None and not df.empty and len(df) >= 30:
                stock_dfs[symbol] = df
                r = analyze_stock(symbol, df, index_df, sentiment_data, waneye_sector_sent, trading_state=trading_state)
                if r:
                    all_results.append(r)
                else:
                    failed_count += 1
            else:
                failed_count += 1

        if index_df is not None and not index_df.empty:
            stock_dfs["^AORD"] = index_df

        if failed_count > 0:
            warnings_list.append(f"个股拉取出现部分缺失，失败数: {failed_count}/{len(ALL_SYMBOLS)}，系统在降级数据源下运行")
            
        if len(all_results) < 5:
            print("  ⚠️ 有效拉取个股数量过少，切换为 Mock 降级模式以确保 UI 完整性")
            warnings_list.append("有效拉取个股少于5只，已自动转为仿真数据运行")
            use_mock = True

    # 5. 决定数据血缘 Data Lineage (分离风控状态)
    if use_mock:
        data_lineage = "mock"
        sector_results, all_results, trends, mock_macro, mock_waneye = generate_mock_data(warnings_list, trading_state=trading_state)
        macro_data = mock_macro
        waneye_data = mock_waneye
    else:
        if failed_count > 0:
            data_lineage = "degraded"
        else:
            data_lineage = "real"

        # 板块聚合
        print("\n[6/7] 正在聚合板块热力数据 (引入宏观与 Waneye 舆情分)...")
        sector_results = []
        for sector_name, symbols in SECTORS.items():
            penalty = sector_risk_penalties.get(sector_name, 0)
            opt_boost = sector_opportunity_boosts.get(sector_name, 0)
            def_boost = sector_defensive_boosts.get(sector_name, 0)
            s = calc_sector_stats(
                sector_name, symbols, all_results, macro_data, waneye_sector_sent, trading_state=trading_state,
                risk_penalty=penalty, opportunity_boost=opt_boost, defensive_boost=def_boost,
                matched_risks=sector_matched_risks.get(sector_name, []),
                matched_opportunities=sector_matched_opportunities.get(sector_name, []),
                matched_defensive=sector_matched_defensive.get(sector_name, [])
            )
            if s:
                sector_results.append(s)

        # 计算 30 天历史趋势走势
        print("\n[7/7] 正在计算 30 天历史趋势走势...")
        index_df = index_df.sort_index()
        aligned_dates_dt = index_df.index[-30:]
        aligned_dates = [d.strftime("%Y-%m-%d") for d in aligned_dates_dt]
        benchmark_history = index_df.loc[aligned_dates_dt, "Close"].tolist()
        
        sector_histories = {}
        for sector_name, symbols in SECTORS.items():
            constituent_dfs = {sym: stock_dfs[sym] for sym in symbols if sym in stock_dfs}
            if not constituent_dfs:
                continue
                
            stock_avg_turnovers = {}
            for sym, df in constituent_dfs.items():
                turnovers = []
                for date_dt in aligned_dates_dt:
                    if date_dt in df.index:
                        turnovers.append(df.loc[date_dt, "Close"] * df.loc[date_dt, "Volume"])
                if turnovers:
                    stock_avg_turnovers[sym] = sum(turnovers) / len(turnovers)
            
            total_avg_turnover = sum(stock_avg_turnovers.values())
            stock_weights = {}
            if total_avg_turnover > 0:
                for sym, avg_to in stock_avg_turnovers.items():
                    stock_weights[sym] = avg_to / total_avg_turnover
            else:
                for sym in stock_avg_turnovers:
                    stock_weights[sym] = 1.0 / len(stock_avg_turnovers)
            
            stock_base_prices = {}
            for sym, df in constituent_dfs.items():
                for date_dt in aligned_dates_dt:
                    if date_dt in df.index:
                        stock_base_prices[sym] = df.loc[date_dt, "Close"]
                        break
            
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

    # 排序
    # 先按板块类型排序 (industry 在前，theme 在后)，再按热度评分降序排列
    sector_results.sort(key=lambda x: (0 if x.get("type", "industry") == "industry" else 1, -x["heat_score"]))
    zone_order = {"momentum": 0, "accumulation": 1, "watch": 2, "neutral": 3}
    all_results.sort(key=lambda x: (zone_order.get(x["zone"], 9), -x["vol_ratio"]))

    # 输出 JSON
    print("\n正在输出数据文件...")
    output = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "data_lineage": data_lineage,
        "trading_state": trading_state,
        "risk_level":    trading_state,
        "warnings":     warnings_list,
        "halt_signals": halt_signals,
        "waneye":       waneye_data,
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

    # 8. 同步写入 PostgreSQL 数据库
    latest_trading_date = aligned_dates[-1] if ('aligned_dates' in locals() and aligned_dates) else None
    write_to_db(output, ALGO_VERSION, run_date=latest_trading_date)

    if not use_mock and stock_dfs:
        write_daily_prices_to_db(stock_dfs)

    # 9. 执行回测计算，并生成静态 backtest.json
    run_backtest(ALGO_VERSION)

    print(f"\n✅ 分析完成！数据已写入 public/data.json")
    print(f"   数据血缘: {data_lineage.upper()}")
    print(f"   风控状态: {trading_state.upper()}")
    print(f"   警告信息: {len(warnings_list)} 条")
    print(f"   交易信号阀门下发: {'拦截中 (HALTED)' if halt_signals else '正常下发 (ACTIVE)'}")
    print(f"   主升浪个股: {len(output['radar']['momentum'])}")
    print(f"   潜伏区个股: {len(output['radar']['accumulation'])}")
    print("=" * 55)

if __name__ == "__main__":
    main()
