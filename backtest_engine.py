import os
import json
import psycopg2
import pandas as pd
import numpy as np

def run_backtest(algo_version="v1.2.0"):
    """
    Queries database for historical signals, aligns price sequences using standard Trading Calendar
    built from Benchmark (^AORD), calculates alpha relative returns, implements transaction cost penalty,
    uses constituent-based average returns for sector backtesting, and writes to public/backtest.json.
    """
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("[BACKTEST] DATABASE_URL not set. Skipping backtest generation.")
        return

    print("\n[BACKTEST] Running historical backtest calculations...")
    conn = None
    try:
        conn = psycopg2.connect(db_url)
        
        # Load all historical signals for the current algorithm version
        query = """
            SELECT date, symbol, price, signal, zone 
            FROM stock_signals 
            WHERE algo_version = %s 
            ORDER BY symbol, date ASC;
        """
        df = pd.read_sql(query, conn, params=(algo_version,))
        
        # Load sector signals for the current algorithm version
        sector_query = """
            SELECT date, sector_name, avg_chg, signal, zone 
            FROM sector_signals 
            WHERE algo_version = %s 
            ORDER BY sector_name, date ASC;
        """
        df_sector = pd.read_sql(sector_query, conn, params=(algo_version,))
        
        if df.empty:
            print("[BACKTEST] No stock signals found in DB for this version.")
            write_empty_backtest("No historical signals in database.")
            return

        # 1. Establishment of canonical Trading Calendar from Benchmark (^AORD)
        import yfinance as yf
        try:
            print("  Downloading benchmark index (^AORD) history...")
            aord_ticker = yf.Ticker("^AORD")
            aord_df = aord_ticker.history(period="2y")
            if aord_df.empty:
                aord_df = yf.Ticker("^AXJO").history(period="2y")
        except Exception as e:
            print(f"  ⚠️ Benchmark download failed: {e}. Falling back to DB date sequence.")
            unique_db_dates = sorted(df['date'].unique())
            aord_df = pd.DataFrame(index=pd.to_datetime(unique_db_dates))
            aord_df['Close'] = 1.0
            
        aord_df.index = pd.to_datetime(aord_df.index).tz_localize(None).normalize()
        benchmark_df = aord_df[['Close']].rename(columns={'Close': 'benchmark_price'}).sort_index()
        benchmark_df = benchmark_df[~benchmark_df.index.duplicated(keep='first')]

        # Calculate benchmark returns over future trading days
        benchmark_df['bench_ret_1d'] = (benchmark_df['benchmark_price'].shift(-1) - benchmark_df['benchmark_price']) / benchmark_df['benchmark_price'] * 100
        benchmark_df['bench_ret_3d'] = (benchmark_df['benchmark_price'].shift(-3) - benchmark_df['benchmark_price']) / benchmark_df['benchmark_price'] * 100
        benchmark_df['bench_ret_5d'] = (benchmark_df['benchmark_price'].shift(-5) - benchmark_df['benchmark_price']) / benchmark_df['benchmark_price'] * 100
        benchmark_df['bench_ret_10d'] = (benchmark_df['benchmark_price'].shift(-10) - benchmark_df['benchmark_price']) / benchmark_df['benchmark_price'] * 100

        # 2. Reindexing individual stock price sequences onto the canonical calendar
        df['date'] = pd.to_datetime(df['date']).dt.tz_localize(None).dt.normalize()
        price_df = df[['date', 'symbol', 'price']].copy()
        price_df['price'] = pd.to_numeric(price_df['price'])
        price_df = price_df.drop_duplicates(subset=['date', 'symbol'])
        
        # Pivot to wider format: index=date, columns=symbol, values=price
        price_pivot = price_df.pivot(index='date', columns='symbol', values='price')
        
        # Build joint date range to avoid date clipping
        full_dates = benchmark_df.index.union(price_pivot.index).sort_values()
        benchmark_df = benchmark_df.reindex(full_dates).ffill()
        price_pivot = price_pivot.reindex(full_dates).ffill()

        # Calculate actual N-trading-day shifts
        ret_1d_mat = (price_pivot.shift(-1) - price_pivot) / price_pivot * 100
        ret_3d_mat = (price_pivot.shift(-3) - price_pivot) / price_pivot * 100
        ret_5d_mat = (price_pivot.shift(-5) - price_pivot) / price_pivot * 100
        ret_10d_mat = (price_pivot.shift(-10) - price_pivot) / price_pivot * 100

        # Flatten/Stack back to long format
        ret_1d_s = ret_1d_mat.stack().rename('ret_1d')
        ret_3d_s = ret_3d_mat.stack().rename('ret_3d')
        ret_5d_s = ret_5d_mat.stack().rename('ret_5d')
        ret_10d_s = ret_10d_mat.stack().rename('ret_10d')
        aligned_prices = price_pivot.stack().rename('aligned_price')

        aligned_metrics = pd.concat([aligned_prices, ret_1d_s, ret_3d_s, ret_5d_s, ret_10d_s], axis=1).reset_index()
        aligned_metrics.columns = ['date', 'symbol', 'aligned_price', 'ret_1d', 'ret_3d', 'ret_5d', 'ret_10d']

        # Join the calculated metrics back to the original df
        df_merged = pd.merge(df.drop(columns=['ret_1d', 'ret_3d', 'ret_5d', 'ret_10d'], errors='ignore'),
                             aligned_metrics, on=['date', 'symbol'], how='inner')

        # Add corresponding benchmark returns
        df_merged = pd.merge(df_merged, benchmark_df[['bench_ret_1d', 'bench_ret_3d', 'bench_ret_5d', 'bench_ret_10d']],
                             left_on='date', right_index=True, how='left')

        # Calculate Stock Alpha returns
        df_merged['alpha_1d'] = df_merged['ret_1d'] - df_merged['bench_ret_1d']
        df_merged['alpha_3d'] = df_merged['ret_3d'] - df_merged['bench_ret_3d']
        df_merged['alpha_5d'] = df_merged['ret_5d'] - df_merged['bench_ret_5d']
        df_merged['alpha_10d'] = df_merged['ret_10d'] - df_merged['bench_ret_10d']

        # 3. Calculate Sector performance from actual component stocks
        from stock_analyzer import SECTORS
        CLEAN_SECTORS = {k: [s.replace(".AX", "") for s in v] for k, v in SECTORS.items()}
        
        symbol_to_sector = {}
        for sec_name, symbols in CLEAN_SECTORS.items():
            for sym in symbols:
                symbol_to_sector[sym] = sec_name
                
        df_merged['sector_name'] = df_merged['symbol'].map(symbol_to_sector)
        
        # Calculate daily sector returns by averaging constituent stock returns
        sector_daily_returns = df_merged.groupby(['date', 'sector_name'])[[
            'ret_1d', 'ret_3d', 'ret_5d', 'ret_10d',
            'alpha_1d', 'alpha_3d', 'alpha_5d', 'alpha_10d'
        ]].mean().reset_index()

        # Join component-based sector returns to df_sector
        df_sector['date'] = pd.to_datetime(df_sector['date']).dt.tz_localize(None).dt.normalize()
        df_sector_merged = pd.merge(df_sector.drop(columns=['ret_1d', 'ret_3d', 'ret_5d', 'ret_10d'], errors='ignore'),
                                    sector_daily_returns, on=['date', 'sector_name'], how='inner')
        df_sector_merged = pd.merge(df_sector_merged, benchmark_df[['bench_ret_1d', 'bench_ret_3d', 'bench_ret_5d', 'bench_ret_10d']],
                                    left_on='date', right_index=True, how='left')

        # 4. Filters & Dynamic Sliding Window Constraint (Issue 10)
        periods = [('1d', 'ret_1d', 'bench_ret_1d', 'alpha_1d'),
                   ('3d', 'ret_3d', 'bench_ret_3d', 'alpha_3d'),
                   ('5d', 'ret_5d', 'bench_ret_5d', 'alpha_5d'),
                   ('10d', 'ret_10d', 'bench_ret_10d', 'alpha_10d')]
        
        def is_trigger_signal(sig):
            if not sig:
                return False
            base_triggers = ['主升浪 ▶', '主升浪(超买) ▶', 'V型反转 ⚡', '潜伏区 ◉', '消息共振 ◉', '主升浪 (轻仓)', '潜伏区 (轻仓)']
            return any(base in sig for base in base_triggers)

        MIN_SAMPLE_SIZE = 30
        max_date = df_merged['date'].max()
        
        # Try 180 days -> 360 days -> All time
        cutoff_date = max_date - pd.Timedelta(days=180)
        signals_df = df_merged[df_merged['signal'].apply(is_trigger_signal) & (df_merged['date'] >= cutoff_date)].copy()
        
        if len(signals_df) < MIN_SAMPLE_SIZE:
            cutoff_date = max_date - pd.Timedelta(days=360)
            signals_df = df_merged[df_merged['signal'].apply(is_trigger_signal) & (df_merged['date'] >= cutoff_date)].copy()
            
        if len(signals_df) < MIN_SAMPLE_SIZE:
            signals_df = df_merged[df_merged['signal'].apply(is_trigger_signal)].copy()
            
        # 5. Apply Transaction Cost Penalty for Win Rate (Issue 9)
        TRANSACTION_COST_PCT = 0.2
        double_cost = TRANSACTION_COST_PCT * 2

        def get_confidence(size):
            return "high" if size >= 100 else ("medium" if size >= 50 else "low")

        overall_stats = {}
        zone_stats = {"momentum": {}, "accumulation": {}}
        liquidity_stats = {"normal": {}, "low": {}}
        historical_logs = []
        status_flag = "success"

        if len(signals_df) < MIN_SAMPLE_SIZE:
            status_flag = "insufficient_data"
            overall_stats = {p[0]: {"win_rate": 0.0, "avg_return": 0.0, "avg_benchmark_return": 0.0, "avg_alpha": 0.0, "sample_size": 0, "confidence": "low"} for p in periods}
            zone_stats = {z: {p[0]: {"win_rate": 0.0, "avg_return": 0.0, "avg_benchmark_return": 0.0, "avg_alpha": 0.0, "sample_size": 0, "confidence": "low"} for p in periods} for z in zone_stats}
            liquidity_stats = {l: {p[0]: {"win_rate": 0.0, "avg_return": 0.0, "avg_benchmark_return": 0.0, "avg_alpha": 0.0, "sample_size": 0, "confidence": "low"} for p in periods} for l in liquidity_stats}
        else:
            # Overall Stats
            for name, col, b_col, a_col in periods:
                valid_rows = signals_df[signals_df[col].notna()]
                if not valid_rows.empty:
                    win_count = sum(valid_rows[col] > double_cost)
                    win_rate = (win_count / len(valid_rows)) * 100
                    overall_stats[name] = {
                        "win_rate": round(float(win_rate), 2),
                        "avg_return": round(float(valid_rows[col].mean() - double_cost), 2),
                        "avg_return_gross": round(float(valid_rows[col].mean()), 2),
                        "avg_return_net": round(float(valid_rows[col].mean() - double_cost), 2),
                        "avg_benchmark_return": round(float(valid_rows[b_col].mean()), 2),
                        "avg_alpha": round(float(valid_rows[a_col].mean() - double_cost), 2),
                        "avg_alpha_gross": round(float(valid_rows[a_col].mean()), 2),
                        "avg_alpha_net": round(float(valid_rows[a_col].mean() - double_cost), 2),
                        "sample_size": len(valid_rows),
                        "confidence": get_confidence(len(valid_rows))
                    }
                else:
                    overall_stats[name] = {"win_rate": 0.0, "avg_return": 0.0, "avg_benchmark_return": 0.0, "avg_alpha": 0.0, "sample_size": 0, "confidence": "low"}
            
            # Zone Stats
            for zone in ['momentum', 'accumulation']:
                zone_df = signals_df[signals_df['zone'] == zone]
                zone_stats[zone] = {}
                for name, col, b_col, a_col in periods:
                    valid_z = zone_df[zone_df[col].notna()]
                    if not valid_z.empty:
                        win_count = sum(valid_z[col] > double_cost)
                        win_rate = (win_count / len(valid_z)) * 100
                        zone_stats[zone][name] = {
                            "win_rate": round(float(win_rate), 2),
                            "avg_return": round(float(valid_z[col].mean() - double_cost), 2),
                            "avg_return_gross": round(float(valid_z[col].mean()), 2),
                            "avg_return_net": round(float(valid_z[col].mean() - double_cost), 2),
                            "avg_benchmark_return": round(float(valid_z[b_col].mean()), 2),
                            "avg_alpha": round(float(valid_z[a_col].mean() - double_cost), 2),
                            "avg_alpha_gross": round(float(valid_z[a_col].mean()), 2),
                            "avg_alpha_net": round(float(valid_z[a_col].mean() - double_cost), 2),
                            "sample_size": len(valid_z),
                            "confidence": get_confidence(len(valid_z))
                        }
                    else:
                        zone_stats[zone][name] = {"win_rate": 0.0, "avg_return": 0.0, "avg_benchmark_return": 0.0, "avg_alpha": 0.0, "sample_size": 0, "confidence": "low"}

            # Liquidity Stratification Stats
            for liq_key, contains_low in [("low", True), ("normal", False)]:
                if contains_low:
                    liq_df = signals_df[signals_df['signal'].str.contains("低流动性", na=False)]
                else:
                    liq_df = signals_df[~signals_df['signal'].str.contains("低流动性", na=False)]
                
                for name, col, b_col, a_col in periods:
                    valid_l = liq_df[liq_df[col].notna()]
                    if not valid_l.empty:
                        win_count = sum(valid_l[col] > double_cost)
                        win_rate = (win_count / len(valid_l)) * 100
                        liquidity_stats[liq_key][name] = {
                            "win_rate": round(float(win_rate), 2),
                            "avg_return": round(float(valid_l[col].mean() - double_cost), 2),
                            "avg_return_gross": round(float(valid_l[col].mean()), 2),
                            "avg_return_net": round(float(valid_l[col].mean() - double_cost), 2),
                            "avg_benchmark_return": round(float(valid_l[b_col].mean()), 2),
                            "avg_alpha": round(float(valid_l[a_col].mean() - double_cost), 2),
                            "avg_alpha_gross": round(float(valid_l[a_col].mean()), 2),
                            "avg_alpha_net": round(float(valid_l[a_col].mean() - double_cost), 2),
                            "sample_size": len(valid_l),
                            "confidence": get_confidence(len(valid_l))
                        }
                    else:
                        liquidity_stats[liq_key][name] = {"win_rate": 0.0, "avg_return": 0.0, "avg_benchmark_return": 0.0, "avg_alpha": 0.0, "sample_size": 0, "confidence": "low"}

            # Historical Logs
            log_df = signals_df.sort_values('date', ascending=False)
            for _, row in log_df.iterrows():
                historical_logs.append({
                    "date": row['date'].strftime("%Y-%m-%d"),
                    "symbol": row['symbol'],
                    "signal": row['signal'],
                    "zone": row['zone'],
                    "price": float(row['price']),
                    "ret_1d": None if pd.isna(row['ret_1d']) else round(float(row['ret_1d']), 2),
                    "bench_ret_1d": None if pd.isna(row['bench_ret_1d']) else round(float(row['bench_ret_1d']), 2),
                    "alpha_1d": None if pd.isna(row['alpha_1d']) else round(float(row['alpha_1d']), 2),
                    "ret_3d": None if pd.isna(row['ret_3d']) else round(float(row['ret_3d']), 2),
                    "bench_ret_3d": None if pd.isna(row['bench_ret_3d']) else round(float(row['bench_ret_3d']), 2),
                    "alpha_3d": None if pd.isna(row['alpha_3d']) else round(float(row['alpha_3d']), 2),
                    "ret_5d": None if pd.isna(row['ret_5d']) else round(float(row['ret_5d']), 2),
                    "bench_ret_5d": None if pd.isna(row['bench_ret_5d']) else round(float(row['bench_ret_5d']), 2),
                    "alpha_5d": None if pd.isna(row['alpha_5d']) else round(float(row['alpha_5d']), 2),
                    "ret_10d": None if pd.isna(row['ret_10d']) else round(float(row['ret_10d']), 2),
                    "bench_ret_10d": None if pd.isna(row['bench_ret_10d']) else round(float(row['bench_ret_10d']), 2),
                    "alpha_10d": None if pd.isna(row['alpha_10d']) else round(float(row['alpha_10d']), 2),
                })

        # 6. Sector Signal Window and Stats Calculation
        trigger_sectors = ['🔥 热点爆发', '📡 资金潜入', '📡 资金潜入(舆情降级)', '📈 温和上涨']
        
        cutoff_sec_date = max_date - pd.Timedelta(days=180)
        sector_signals_df = df_sector_merged[df_sector_merged['signal'].isin(trigger_sectors) & (df_sector_merged['date'] >= cutoff_sec_date)].copy()
        
        if len(sector_signals_df) < MIN_SAMPLE_SIZE:
            cutoff_sec_date = max_date - pd.Timedelta(days=360)
            sector_signals_df = df_sector_merged[df_sector_merged['signal'].isin(trigger_sectors) & (df_sector_merged['date'] >= cutoff_sec_date)].copy()
            
        if len(sector_signals_df) < MIN_SAMPLE_SIZE:
            sector_signals_df = df_sector_merged[df_sector_merged['signal'].isin(trigger_sectors)].copy()

        sector_overall = {}
        sector_logs = []

        if len(sector_signals_df) < MIN_SAMPLE_SIZE:
            sector_overall = {p[0]: {"win_rate": 0.0, "avg_return": 0.0, "avg_benchmark_return": 0.0, "avg_alpha": 0.0, "sample_size": 0} for p in periods}
        else:
            for name, col, b_col, a_col in periods:
                valid_sec = sector_signals_df[sector_signals_df[col].notna()]
                if not valid_sec.empty:
                    win_count = sum(valid_sec[col] > double_cost)
                    win_rate = (win_count / len(valid_sec)) * 100
                    sector_overall[name] = {
                        "win_rate": round(float(win_rate), 2),
                        "avg_return": round(float(valid_sec[col].mean() - double_cost), 2),
                        "avg_return_gross": round(float(valid_sec[col].mean()), 2),
                        "avg_return_net": round(float(valid_sec[col].mean() - double_cost), 2),
                        "avg_benchmark_return": round(float(valid_sec[b_col].mean()), 2),
                        "avg_alpha": round(float(valid_sec[a_col].mean() - double_cost), 2),
                        "avg_alpha_gross": round(float(valid_sec[a_col].mean()), 2),
                        "avg_alpha_net": round(float(valid_sec[a_col].mean() - double_cost), 2),
                        "sample_size": len(valid_sec),
                        "confidence": get_confidence(len(valid_sec))
                    }
                else:
                    sector_overall[name] = {"win_rate": 0.0, "avg_return": 0.0, "avg_benchmark_return": 0.0, "avg_alpha": 0.0, "sample_size": 0, "confidence": "low"}

            sec_log_df = sector_signals_df.sort_values('date', ascending=False)
            for _, row in sec_log_df.iterrows():
                sector_logs.append({
                    "date": row['date'].strftime("%Y-%m-%d"),
                    "sector": row['sector_name'],
                    "signal": row['signal'],
                    "zone": row['zone'],
                    "avg_chg": float(row['avg_chg']),
                    "ret_1d": None if pd.isna(row['ret_1d']) else round(float(row['ret_1d']), 2),
                    "bench_ret_1d": None if pd.isna(row['bench_ret_1d']) else round(float(row['bench_ret_1d']), 2),
                    "alpha_1d": None if pd.isna(row['alpha_1d']) else round(float(row['alpha_1d']), 2),
                    "ret_3d": None if pd.isna(row['ret_3d']) else round(float(row['ret_3d']), 2),
                    "bench_ret_3d": None if pd.isna(row['bench_ret_3d']) else round(float(row['bench_ret_3d']), 2),
                    "alpha_3d": None if pd.isna(row['alpha_3d']) else round(float(row['alpha_3d']), 2),
                    "ret_5d": None if pd.isna(row['ret_5d']) else round(float(row['ret_5d']), 2),
                    "bench_ret_5d": None if pd.isna(row['bench_ret_5d']) else round(float(row['bench_ret_5d']), 2),
                    "alpha_5d": None if pd.isna(row['alpha_5d']) else round(float(row['alpha_5d']), 2),
                    "ret_10d": None if pd.isna(row['ret_10d']) else round(float(row['ret_10d']), 2),
                    "bench_ret_10d": None if pd.isna(row['bench_ret_10d']) else round(float(row['bench_ret_10d']), 2),
                    "alpha_10d": None if pd.isna(row['alpha_10d']) else round(float(row['alpha_10d']), 2),
                })

        output = {
            "algo_version": algo_version,
            "total_signals": len(signals_df),
            "last_updated": pd.Timestamp.now().isoformat(),
            "overall": overall_stats,
            "by_zone": zone_stats,
            "by_liquidity": liquidity_stats,
            "logs": historical_logs,
            "sector_overall": sector_overall,
            "sector_logs": sector_logs,
            "status": status_flag
        }

        os.makedirs("public", exist_ok=True)
        with open("public/backtest.json", "w", encoding="utf-8") as f:
            json.dump(output, f, ensure_ascii=False, indent=2)

        print("[BACKTEST] Successfully generated public/backtest.json!")

    except Exception as e:
        print(f"[BACKTEST] Error running backtester: {e}")
        import traceback
        traceback.print_exc()
        write_empty_backtest(f"Error: {e}")
    finally:
        if conn:
            conn.close()

def write_empty_backtest(msg):
    """Outputs an empty structure in case of failure or lack of data."""
    output = {
        "status": "pending",
        "message": msg,
        "total_signals": 0,
        "overall": {},
        "by_zone": {},
        "logs": [],
        "sector_overall": {},
        "sector_logs": []
    }
    os.makedirs("public", exist_ok=True)
    with open("public/backtest.json", "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

if __name__ == "__main__":
    run_backtest()
