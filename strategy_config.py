import json
import hashlib

# Centralized strategy configuration parameters
STRATEGY_CONFIG = {
    "stock_analyzer": {
        "min_data_len_initial": 25,
        "min_data_len_aligned": 20,
        "rsi_period": 14,
        "rsi_overbought_threshold": 75,
        "rsi_fallback_value": 50.0,
        "breakout_lookback_days": 21,
        
        # Volatility & Momentum thresholds
        "atr_period": 14,
        "atr_pct_threshold": 2.0,
        "momentum_ma_conditions_min": 2,  # sum([ma_bullish, breakout_vol_spike, is_strong]) >= 2
        
        # State-dependent thresholds (default vs low_risk)
        "vol_percentile_threshold": {
            "default": 0.70,
            "low_risk": 0.75
        },
        "accum_spike_threshold": {
            "default": 0.8,
            "low_risk": 1.0
        },
        "rs_threshold": {
            "default": 1.01,
            "low_risk": 1.03
        },
        
        # Trend and bottom confirmations
        "low_60d_floor_multiplier": 1.05,
        "recent_days_count": 5,
        "up_days_min": 2,
        
        # V-Reversal criteria
        "v_reversal_chg_pct_min": 3.0,
        "v_reversal_chg_5d_max": -5.0,
        "v_reversal_vol_ratio_min": 2.0,
        
        # Sentiment decay and bad news filters
        "sentiment_bad_threshold": -0.15,
        "sentiment_good_threshold": 0.25,
        "freshness_bad_threshold": 0.3,
        "freshness_good_threshold": 0.4,
        
        # Sector formula weights/caps
        "base_tech_rs_cap": 70.0,
        "sent_bonus_multiplier": 15.0,
        "macro_bonus_tech_grow_multiplier": -25.0,
        "macro_bonus_banking_multiplier": 20.0,
        "macro_bonus_resource_multiplier": 10.0,
        "macro_bonus_healthcare_multiplier": -20.0,
        "macro_bonus_consumer_multiplier": -15.0,
        
        # Turnover/Liquidity filter limits
        "turnover_tier2_limit": 2000000.0,  # AUD 2M
        "turnover_tier3_limit": 500000.0,   # AUD 500K
    },
    "backtest_engine": {
        "min_sample_size": 30,
        "transaction_cost_pct": 0.2,
        "holding_periods": [1, 3, 5, 10],
        "top_n_portfolio": 5,
    }
}

def get_config_fingerprint():
    """Generates an 8-character MD5 hash fingerprint of the configuration dict."""
    config_str = json.dumps(STRATEGY_CONFIG, sort_keys=True)
    return hashlib.md5(config_str.encode('utf-8')).hexdigest()[:8]

BASE_ALGO_VERSION = "v1.2.0"
ALGO_VERSION = f"{BASE_ALGO_VERSION}-{get_config_fingerprint()}"
