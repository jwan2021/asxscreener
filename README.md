# ASX Short-Term Specialist Terminal (ASX 龙头股短线专家终端)

A high-performance quantitative analysis terminal and backtesting dashboard for ASX leading stocks. This project uses a hybrid serverless/static architecture where a Python analysis engine runs daily, writes structured signals to a secure PostgreSQL database, evaluates historical performance via a backtester, and deploys a fully static React-based frontend dashboard (supporting English & Chinese) with responsive visuals.

---

## 🚀 Key Features (核心功能)

1. **Take-off Breakout Radar (起飞雷达)**
   - Technical pattern breakout recognition crossed with news sentiment scores.
   - Automatically classifies stocks into **Breakout Confirmation (主升浪)** and **Capital Accumulation (潜伏期)** zones.
   - Built-in risk-based automatic signal downgrading to prevent chasing highs near bad news.

2. **Market Heatmap & Analysis (板块热力追踪与诊断)**
   - Computes real-time fund flows, average changes, volume ratios, and sentiment metrics across 12 key ASX sectors.
   - Bloomberg-style interactive detail sidebar displaying matched global risks, catalysts (opportunities/defensive setups), and detailed constituent stock listings.

3. **Global Macro & Intelligence (全球宏观与舆情)**
   - Integrates global macro indicators (10Y US Treasury yields, AUD/USD exchange rates) and financial intelligence (headlines, market scores) scraped from Waneye.com.

4. **Multi-Period Backtesting (多维度量化回测)**
   - Performs historical calculations for **1D, 3D, 5D, and 10D holding periods** for both **Stocks** and **Sectors**.
   - Computes dynamic win rates, sample sizes, and average returns on the fly on the client side.
   - Implements a **180-day sliding window** to keep backtesting payloads lightweight and scalable.

5. **Premium UI/UX Design (极简现代暗黑终端)**
   - Highly responsive React frontend with localization tabs (中文 / English).
   - High-fidelity custom SVG holding period return curves.
   - Modern customized narrow scrollbars designed specifically for dark themes.
   - Interactive data-list filters allowing search/select by Ticker, Sector Name, and Signal Date (defaults to the last 30 days of data on load).

---

## 🛠 Architecture & Tech Stack (系统架构与技术栈)

```mermaid
graph TD
    A[Cron Job / GitHub Actions] -->|DATABASE_URL| B(analysis_engine.py)
    B -->|Fetch Stock Data| C[yfinance API]
    B -->|Fetch Macro Info| D[Waneye.com / Yahoo Finance]
    B -->|Write snap/signals| E[(Neon PostgreSQL)]
    E --> F(backtest_engine.py)
    F -->|Verify & Shift Returns| F
    F -->|Export static JSON| G[public/backtest.json]
    B -->|Export static JSON| H[public/data.json]
    G --> I[React Frontend Dashboard]
    H --> I
    I -->|Deploy static build| J[GitHub Pages]
```

* **Frontend**: React (Vite, HSL-tailored vanilla CSS theme, responsive SVG charts, local storage language caching).
* **Backend**: Python 3 (pandas, numpy, psycopg2-binary, yfinance).
* **Database**: Neon Serverless PostgreSQL.
* **Deployment/Automation**: GitHub Actions (CI/CD) and GitHub Pages (Static Web Hosting).

---

## 📦 Getting Started (快速开始)

### Prerequisites
- Python 3.10+
- Node.js 18+
- PostgreSQL database (e.g., Neon.tech)

### 1. Python Engine Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/dwen168/asxscreener101.git
   cd asxscreener
   ```
2. Create and activate a virtual environment:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Set up your environment variables (e.g., in a `.env` file or export directly):
   ```bash
   export DATABASE_URL="your-postgresql-connection-string"
   ```
5. Run the analysis engine to analyze market data, update the database, and generate backtests:
   ```bash
   python analysis_engine.py
   ```

### 2. Frontend Setup
1. Install node dependencies:
   ```bash
   npm install
   ```
2. Run the frontend local development server:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:5173` in your browser.
4. To build for production deployment:
   ```bash
   npm run build
   ```

---

## 🗄 Database Schema (数据库表结构)

The database schema is initialized automatically by `db_writer.py` on connection. The key tables are:
- `algo_config_versions`: Tracks versions of quantitative rules, parameters, and commit SHAs.
- `market_snapshots`: Stores daily runs and raw JSON payloads of macro states.
- `sector_signals`: Stores historical daily statistics and signals (`🔥 热点爆发`, `📡 资金潜入`...) for each sector.
- `stock_signals`: Stores historical daily prices, indicators (RSI, Relative Strength), and radar alert signals (`主升浪 ▶`, `潜伏区 ◉`...) for each stock.

---

## 🤖 CI/CD Automation (GitHub Actions 自动任务)

The pipeline is defined in `.github/workflows/update_data.yml` and is configured to run automatically:
* **Pre-market scan (盘前扫描)**: 09:30 AEST (23:30 UTC previous day)
* **Mid-day scan (盘中扫描)**: 12:00 AEST (02:00 UTC)
* **Post-market full run (收盘后分析)**: 17:00 AEST (07:00 UTC)

### Required GitHub Secrets
To configure CI/CD in your repository settings:
- Add `DATABASE_URL`: Connection string to your PostgreSQL instance.

---

## 📜 License
This project is private and proprietary.
