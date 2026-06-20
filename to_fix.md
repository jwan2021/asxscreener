# ASX 选板块/选股/回测逻辑 Review 与改进清单

## 总体结论

当前系统适合作为“每日短线雷达”：用技术形态、相对强度、成交量、新闻情绪、宏观风险做快速筛选，能帮助发现 ASX 龙头股里的热点板块和异动个股。

但如果要把它升级成可交易、可复盘、可优化的量化选股系统，现在最大的短板是：回测还不是严格意义上的交易回测，而是“历史信号后 N 日表现统计”；选股和板块打分阈值大多是经验值；数据源、信号时间、执行价、交易成本、仓位约束和样本偏差还没有被严谨建模。

优先级建议：先修回测可信度，再调信号参数。否则容易在不准确的回测上过拟合。

## P0：必须优先修

### 1. 回测价格来源有严重缺口：只用数据库里的信号日价格，不能形成真实日线收益序列

位置：`backtest_engine.py` 第 23-30 行、第 70-88 行。

当前 `stock_signals` 只存每日扫描结果里的 `price`，回测再把这些信号日价格 pivot 成价格矩阵，然后 `ffill/bfill` 后做 `shift(-1/-3/-5/-10)`。这不是完整日线价格序列，而是“有扫描记录的日期序列”。如果某只股票中间没有记录，收益会被前后填充扭曲。

改进：
- 回测时应单独拉取或存储完整 OHLCV 历史，而不是依赖 `stock_signals.price`。
- 建议新增 `daily_prices` 表：`date, symbol, open, high, low, close, volume, adj_close`。
- 信号表只保存信号与特征快照，收益计算从完整价格表读取。
- 禁止对个股价格使用 `bfill`，否则会把未来价格填回过去，产生前视偏差风险。

### 2. 执行价假设不清晰，容易把收盘后才知道的信号按同日收盘价成交

位置：`analysis_engine.py` 第 352-379 行，`backtest_engine.py` 第 84-88 行。

当前信号使用当天最新日线 `latest["Close"]` 计算，也用同一个 `price` 做回测起点。若系统在收盘后运行，这相当于用收盘数据生成信号，再假设能在同一收盘价买入，真实交易中通常不可执行。

改进：
- 明确三种运行场景：盘前、盘中、收盘后。
- 收盘后信号应默认按下一交易日开盘价或 VWAP 执行。
- 盘中信号应记录实际生成时间和当时价格，不能混用日线最终 close。
- 回测输出应同时给出 `close_to_close` 和 `next_open_to_close` 两套结果，后者更接近真实交易。

### 3. `halt_signals` 没有真正生效，高风险状态仍可能输出交易信号

位置：`analysis_engine.py` 第 206-225 行、第 359 行；`stock_analyzer.py` 第 154-161 行、第 226-251 行。

当前 `trading_state` 会变成 `high_risk/medium_risk/low_risk`，但 `halt_signals` 永远是 `False`。`analyze_stock` 只对 `low_risk` 提高阈值，没有针对 `medium_risk/high_risk` 冻结新增信号。`calc_sector_stats` 判断的是 `trading_state == "halted"`，但主流程从未设置这个值。

改进：
- 统一状态枚举：`active / low_risk / medium_risk / high_risk / halted`。
- `medium_risk`：允许已有持仓管理，但不新增 `momentum/accumulation`。
- `high_risk` 或手动暂停：`halt_signals=True`，所有个股买入信号降级为 `watch` 或 `blocked`。
- `calc_sector_stats` 应识别 `high_risk`，不只识别 `halted`。

### 4. 回测只统计胜率和平均收益，没有组合层面的风控与收益曲线

位置：`backtest_engine.py` 第 138-264 行。

现在每条信号独立统计 1/3/5/10 日收益，没有解决同一天出现多个信号时买哪几个、每个买多少、最多持仓多少、信号重叠如何处理。这会让胜率看起来有参考价值，但无法回答“这个系统实际跑起来是否赚钱”。

改进：
- 增加组合回测：每日按 `zone + heat_score + vol_ratio + rs_ratio_5d` 排序选 Top N。
- 设置最大持仓数、单票权重、板块权重上限、最小成交额门槛。
- 处理持仓重叠：同一股票持有期内重复信号是加仓、忽略还是重置持有期。
- 输出 equity curve、最大回撤、Sharpe/Sortino、Calmar、换手率、平均持仓天数。

## P1：高价值改进

### 5. 板块样本存在重复归属和权重污染

位置：`stock_analyzer.py` 第 8-59 行、第 334-410 行。

例如 `NXT.AX` 和 `TNE.AX` 同时在 Technology 和 AI Infra。重复归属本身可以接受，但回测和热力图要明确这是主题板块，不是 GICS 互斥行业。否则同一只股票会重复贡献多个板块的热度，容易放大 AI/科技方向。

改进：
- 区分 `official_sector` 与 `theme_bucket`。
- 官方板块用于组合风险暴露，主题篮子用于雷达展示。
- 对重复归属股票设置贡献上限，或在主题板块里显示“主题重叠权重”。

### 6. 板块热度公式太依赖经验权重，且未经过回测校准

位置：`stock_analyzer.py` 第 379-410 行。

当前 `avg_chg * 6 + avg_vol_r * 15 + momentum_count * 15 + accum_count * 10 + macro/sentiment/risk` 是直觉上合理的打分，但不同量纲混合后，哪个因子真正有效并不清楚。比如 `aud_trend * 10` 可能在资源股上过强，`avg_sent * 15` 可能对词袋情绪过度信任。

改进：
- 把每个因子拆开记录到 DB：`avg_chg_score, volume_score, rs_score, macro_score, sentiment_score, risk_score`。
- 回测每个因子分层表现，看 top quantile 是否真的有超额收益。
- 用 walk-forward 方式校准权重，避免用全历史调参。
- 热度分保留解释性，但交易排序可以用独立的 `rank_score`。

### 7. 选股信号太宽，主升浪 3/4 条件可能引入假突破

位置：`stock_analyzer.py` 第 136-161 行、第 208-234 行。

`ma_bullish, breakout, volume_spike, relative_strength` 四个条件满足三个就算主升浪。问题是 `vol_ratio > 1.0` 太低，`rs_ratio_5d > 1.01` 也偏低，在强势大盘中容易产生普通上涨也被标成突破。

改进：
- 主升浪至少要求 `breakout=True`，否则“多头排列 + 放量 + 相对强”也可能只是趋势延续，不是突破。
- 将 `vol_ratio` 阈值按股票历史分位数处理，例如过去 60 日成交量分位大于 70%。
- 加入 ATR/波动率过滤，避免小波动股票轻易触发。
- 加入收盘价离 20 日高点的距离，而不是只用是否高于前高。

### 8. 潜伏区定义可能把下跌反抽误判成建仓

位置：`stock_analyzer.py` 第 147-152 行、第 212-214 行。

当前潜伏区是最近 10 天跌破 MA20、当天上涨、量比大于阈值、5 日相对强度大于 1.01。这个逻辑能抓反弹，但也容易抓到下降趋势中的单日反抽。

改进：
- 增加趋势底部条件：价格不低于 60 日低点一定比例，或 20 日跌幅已收敛。
- 增加 OBV/成交额连续改善，而不只看单日量比。
- 要求 3-5 日内至少 2 天上涨且低点抬高。
- 单独拆分信号：`反弹观察` 与 `潜伏建仓`，不要混在同一区。

### 9. 情绪分析过于粗糙，容易被标题关键词误导

位置：`macro_fetcher.py` 第 8-45 行，`waneye_scraper.py` 词库与板块映射，`stock_analyzer.py` 第 163-203 行。

现在使用简单词袋，比如标题里出现 `cut`、`risk`、`buy` 就影响分数，无法理解语境。“rate cut” 对成长股可能是利好，`buy` 可能只是 “not a buy”。此外 yfinance 新闻并不一定覆盖 ASX 本地公告。

改进：
- 新闻情绪只作为降级/提示，不直接强力加分。
- 加入 ASX announcements 作为高优先级数据源，尤其是 trading halt、capital raising、quarterly、guidance。
- 对标题做否定词处理和短语优先级处理。
- 记录新闻发布时间，超过 3 天的个股新闻不应影响短线信号。

### 10. 成交额与流动性过滤不足，小票信号可能不可交易

位置：`stock_analyzer.py` 第 131-134 行，`analysis_engine.py` 第 347-350 行。

当前计算了 `turnover`，但没有设置最小成交额门槛。像部分锂矿/铀矿小票可能技术信号很好，但滑点和成交冲击远大于 0.2% 成本假设。

改进：
- 设置最低 20 日平均成交额，例如 `AUD 2m/5m/10m` 三档。
- 回测成本按流动性动态调整：大票 0.15%-0.25%，小票 0.5%-1.5%。
- 排序不要只按 `zone` 和 `vol_ratio`，应加入成交额质量、价差风险、是否低价股。

## P2：中期优化

### 11. 回测样本量门槛太低，容易产生偶然结论

位置：`backtest_engine.py` 第 146-172 行。

`MIN_SAMPLE_SIZE = 15` 对短线系统太低。15 条样本的胜率非常不稳定，尤其按 zone 或 sector 拆分后更明显。

改进：
- 总体统计至少 50-100 条信号再展示强结论。
- 分板块/分信号至少 30 条，否则标记为 `low_confidence`。
- 输出置信区间，例如 Wilson interval 或 bootstrap。

### 12. 交易成本只影响胜率，没有影响平均收益和 alpha

位置：`backtest_engine.py` 第 160-184 行、第 251-260 行。

当前 `double_cost` 只用于判断 win count，`avg_return` 和 `avg_alpha` 仍是未扣成本收益。用户看到平均收益可能高估。

改进：
- 同时输出 `gross_return` 和 `net_return`。
- alpha 也应给 `net_alpha`。
- 成本按买入+卖出+滑点计算，并允许不同股票动态成本。

### 13. benchmark 单一，行业/主题应使用更贴近的基准

位置：`backtest_engine.py` 第 46-68 行、第 104-112 行。

所有股票都用 `^AORD/^AXJO` 做 alpha 基准，能反映大盘超额，但不能判断资源股相对资源指数、银行股相对金融指数是否真的强。

改进：
- 保留 ASX 大盘 alpha。
- 新增板块内 alpha 或行业 ETF/指数 alpha。
- 对资源、黄金、能源加商品价格 beta 校正，如铁矿、黄金、油价、铀价 proxy。

### 14. 数据血缘混合了“数据缺失”和“风险预警”

位置：`analysis_engine.py` 第 255-273 行。

只要 `warnings_list` 有内容就把 `data_lineage` 设为 `degraded`，但 warnings 里可能只是风险预警，并不代表数据质量差。

改进：
- 拆成 `data_quality_warnings` 与 `market_risk_warnings`。
- `data_lineage` 只由数据完整性决定。
- 前端应分别展示“数据可信度”和“市场风险状态”。

### 15. 参数版本没有和代码/配置强绑定

位置：`analysis_engine.py` 第 26 行，`db_writer.py` 版本注册逻辑。

`ALGO_VERSION = "v1.2.0"` 手动写死，容易出现代码改了但版本没变，回测把不同参数的信号混在一起。

改进：
- 把所有阈值集中到 `strategy_config.py` 或 YAML。
- 根据配置 hash + git commit 生成策略版本。
- DB 中保存完整配置快照，便于复现历史信号。

## 建议的实施顺序

1. 先修 `halt_signals/trading_state`，确保高风险状态不会继续发新增买入信号。
2. 建 `daily_prices` 或在回测中拉完整 OHLCV，重写收益计算，去掉个股价格 `bfill`。
3. 把回测执行价改为下一交易日 open，并输出净收益。
4. 增加组合回测：Top N、仓位上限、持仓期、重复信号处理。
5. 拆分并记录因子分，做分层回测后再调整板块热度权重。
6. 优化主升浪/潜伏区阈值，加入成交额、ATR、历史分位过滤。
7. 改进新闻数据源与情绪处理，把 ASX 公告放到最高优先级。

## 我对当前策略的交易层面判断

现有逻辑最强的部分是：短线动量、相对强度、量能、板块热度之间的框架方向是对的，适合 ASX 这种板块轮动明显、资源/银行/医疗权重大的市场。

最需要警惕的是：它现在会偏向“已经涨起来且成交量放大”的股票，如果执行价又按信号日收盘价计算，回测会天然乐观。真正落地时，应把信号定位成“次日候选池”，而不是“立即买入指令”；再用开盘缺口、流动性和大盘状态过滤一次。

