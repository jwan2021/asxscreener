import os
import json
import psycopg2
import pandas as pd
import numpy as np

def run_backtest(algo_version="v1.2.0"):
    """
    Queries database for historical signals, calculates returns over holding 
    periods of 1d, 3d, 5d, and 10d using pandas, and writes results to public/backtest.json.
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
        
        # Initialize periods list
        periods = [('1d', 'ret_1d'), ('3d', 'ret_3d'), ('5d', 'ret_5d'), ('10d', 'ret_10d')]
        
        # --- STOCK BACKTEST CALCULATIONS ---
        has_stock_data = not df.empty and len(df) >= 5
        if has_stock_data:
            df['date'] = pd.to_datetime(df['date'])
            df = df.sort_values(['symbol', 'date']).reset_index(drop=True)
            
            # Use pandas groupby shift to find future prices after N trading days
            df['price_1d'] = df.groupby('symbol')['price'].shift(-1)
            df['price_3d'] = df.groupby('symbol')['price'].shift(-3)
            df['price_5d'] = df.groupby('symbol')['price'].shift(-5)
            df['price_10d'] = df.groupby('symbol')['price'].shift(-10)

            # Calculate returns in percentage
            df['ret_1d'] = (df['price_1d'] - df['price']) / df['price'] * 100
            df['ret_3d'] = (df['price_3d'] - df['price']) / df['price'] * 100
            df['ret_5d'] = (df['price_5d'] - df['price']) / df['price'] * 100
            df['ret_10d'] = (df['price_10d'] - df['price']) / df['price'] * 100

            # Filter out rows that are not trigger signals
            trigger_signals = ['主升浪 ▶', '主升浪(超买) ▶', 'V型反转 ⚡', '潜伏区 ◉', '主升浪 (轻仓)', '潜伏区 (轻仓)']
            signals_df = df[df['signal'].isin(trigger_signals)].copy()

            # Apply 180-day sliding window constraint
            if not signals_df.empty:
                max_date = signals_df['date'].max()
                cutoff_date = max_date - pd.Timedelta(days=180)
                signals_df = signals_df[signals_df['date'] >= cutoff_date].copy()
        else:
            signals_df = pd.DataFrame()

        if signals_df.empty:
            total_signals = 0
            stats = {p[0]: {"win_rate": 0.0, "avg_return": 0.0, "sample_size": 0} for p in periods}
            zone_stats = {"momentum": {p[0]: {"win_rate": 0.0, "avg_return": 0.0, "sample_size": 0} for p in periods},
                          "accumulation": {p[0]: {"win_rate": 0.0, "avg_return": 0.0, "sample_size": 0} for p in periods}}
            historical_logs = []
        else:
            total_signals = len(signals_df)
            stats = {}
            for name, col in periods:
                valid_rows = signals_df[signals_df[col].notna()]
                if not valid_rows.empty:
                    win_count = sum(valid_rows[col] > 0)
                    win_rate = (win_count / len(valid_rows)) * 100
                    avg_ret = valid_rows[col].mean()
                    stats[name] = {
                        "win_rate": round(float(win_rate), 2),
                        "avg_return": round(float(avg_ret), 2),
                        "sample_size": len(valid_rows)
                    }
                else:
                    stats[name] = {"win_rate": 0.0, "avg_return": 0.0, "sample_size": 0}

            zone_stats = {}
            for zone in ['momentum', 'accumulation']:
                zone_df = signals_df[signals_df['zone'] == zone]
                zone_stats[zone] = {}
                for name, col in periods:
                    valid_z = zone_df[zone_df[col].notna()]
                    if not valid_z.empty:
                        win_r = (sum(valid_z[col] > 0) / len(valid_z)) * 100
                        avg_r = valid_z[col].mean()
                        zone_stats[zone][name] = {
                            "win_rate": round(float(win_r), 2),
                            "avg_return": round(float(avg_r), 2),
                            "sample_size": len(valid_z)
                        }
                    else:
                        zone_stats[zone][name] = {"win_rate": 0.0, "avg_return": 0.0, "sample_size": 0}

            log_df = signals_df.sort_values('date', ascending=False)
            historical_logs = []
            for _, row in log_df.iterrows():
                historical_logs.append({
                    "date": row['date'].strftime("%Y-%m-%d"),
                    "symbol": row['symbol'],
                    "signal": row['signal'],
                    "zone": row['zone'],
                    "price": float(row['price']),
                    "ret_1d": None if pd.isna(row['ret_1d']) else round(float(row['ret_1d']), 2),
                    "ret_3d": None if pd.isna(row['ret_3d']) else round(float(row['ret_3d']), 2),
                    "ret_5d": None if pd.isna(row['ret_5d']) else round(float(row['ret_5d']), 2),
                    "ret_10d": None if pd.isna(row['ret_10d']) else round(float(row['ret_10d']), 2),
                })

        # --- SECTOR BACKTEST CALCULATIONS ---
        has_sector_data = not df_sector.empty and len(df_sector) >= 3
        if has_sector_data:
            df_sector['date'] = pd.to_datetime(df_sector['date'])
            df_sector = df_sector.sort_values(['sector_name', 'date']).reset_index(drop=True)
            
            # Compute synthetic sector price using cumulative product of daily returns
            df_sector['price'] = df_sector.groupby('sector_name')['avg_chg'].transform(
                lambda x: 100.0 * (1 + x / 100.0).cumprod()
            )
            
            # Calculate forward prices
            df_sector['price_1d'] = df_sector.groupby('sector_name')['price'].shift(-1)
            df_sector['price_3d'] = df_sector.groupby('sector_name')['price'].shift(-3)
            df_sector['price_5d'] = df_sector.groupby('sector_name')['price'].shift(-5)
            df_sector['price_10d'] = df_sector.groupby('sector_name')['price'].shift(-10)

            # Calculate returns in percentage
            df_sector['ret_1d'] = (df_sector['price_1d'] - df_sector['price']) / df_sector['price'] * 100
            df_sector['ret_3d'] = (df_sector['price_3d'] - df_sector['price']) / df_sector['price'] * 100
            df_sector['ret_5d'] = (df_sector['price_5d'] - df_sector['price']) / df_sector['price'] * 100
            df_sector['ret_10d'] = (df_sector['price_10d'] - df_sector['price']) / df_sector['price'] * 100

            # Sector alert trigger signals
            trigger_sectors = ['🔥 热点爆发', '📡 资金潜入', '📈 温和上涨']
            sector_signals_df = df_sector[df_sector['signal'].isin(trigger_sectors)].copy()

            # Apply 180-day sliding window constraint
            if not sector_signals_df.empty:
                max_sec_date = sector_signals_df['date'].max()
                cutoff_sec_date = max_sec_date - pd.Timedelta(days=180)
                sector_signals_df = sector_signals_df[sector_signals_df['date'] >= cutoff_sec_date].copy()
        else:
            sector_signals_df = pd.DataFrame()

        if sector_signals_df.empty:
            sector_overall = {p[0]: {"win_rate": 0.0, "avg_return": 0.0, "sample_size": 0} for p in periods}
            sector_logs = []
        else:
            sector_overall = {}
            for name, col in periods:
                valid_sec = sector_signals_df[sector_signals_df[col].notna()]
                if not valid_sec.empty:
                    win_count = sum(valid_sec[col] > 0)
                    win_rate = (win_count / len(valid_sec)) * 100
                    avg_ret = valid_sec[col].mean()
                    sector_overall[name] = {
                        "win_rate": round(float(win_rate), 2),
                        "avg_return": round(float(avg_ret), 2),
                        "sample_size": len(valid_sec)
                    }
                else:
                    sector_overall[name] = {"win_rate": 0.0, "avg_return": 0.0, "sample_size": 0}

            sec_log_df = sector_signals_df.sort_values('date', ascending=False)
            sector_logs = []
            for _, row in sec_log_df.iterrows():
                sector_logs.append({
                    "date": row['date'].strftime("%Y-%m-%d"),
                    "sector": row['sector_name'],
                    "signal": row['signal'],
                    "zone": row['zone'],
                    "avg_chg": float(row['avg_chg']),
                    "ret_1d": None if pd.isna(row['ret_1d']) else round(float(row['ret_1d']), 2),
                    "ret_3d": None if pd.isna(row['ret_3d']) else round(float(row['ret_3d']), 2),
                    "ret_5d": None if pd.isna(row['ret_5d']) else round(float(row['ret_5d']), 2),
                    "ret_10d": None if pd.isna(row['ret_10d']) else round(float(row['ret_10d']), 2),
                })

        output = {
            "algo_version": algo_version,
            "total_signals": total_signals,
            "last_updated": pd.Timestamp.now().isoformat(),
            "overall": stats,
            "by_zone": zone_stats,
            "logs": historical_logs,
            "sector_overall": sector_overall,
            "sector_logs": sector_logs,
            "status": "success"
        }

        os.makedirs("public", exist_ok=True)
        with open("public/backtest.json", "w", encoding="utf-8") as f:
            json.dump(output, f, ensure_ascii=False, indent=2)

        print("[BACKTEST] Successfully generated public/backtest.json!")

    except Exception as e:
        print(f"[BACKTEST] Error running backtester: {e}")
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
