import React, { useState, useEffect } from 'react';
import { getT, translateInsight } from '../utils/translations';
import { analyzeStockJS, calculateSentimentScore } from '../utils/stockAnalyzer';
import { analyzeWyckoff, analyzeWyckoffMacd } from '../utils/wyckoffAnalyzer';

export default function LiveAnalyzer({ globalData, lang, theme }) {
  const t = getT(lang);
  const [symbol, setSymbol] = useState('TLS.AX');
  const [sectorName, setSectorName] = useState('Auto');
  const [manualSentiment, setManualSentiment] = useState(0.0);
  const [customHeadline, setCustomHeadline] = useState('');
  const [analysisMethod, setAnalysisMethod] = useState('classic'); // 'classic' | 'wyckoff'
  const [sensitivity, setSensitivity] = useState(0.3); // 0.1 to 1.0 (default 0.3 is conservative)
  const [chartZoomRange, setChartZoomRange] = useState('30d'); // '30d' | '90d' | '180d' | 'all'
  const [hoveredIndex, setHoveredIndex] = useState(null); // null or index of hovered data point

  
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState('');
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  // Cached chart states for instant local recalculation
  const [cachedStockChart, setCachedStockChart] = useState(null);
  const [cachedIndexChart, setCachedIndexChart] = useState(null);
  const [currentCleanSymbol, setCurrentCleanSymbol] = useState('');

  // Popular tickers for quick-click
  const quickTickers = [
    { code: 'BHP.AX', name: 'BHP Group' },
    { code: 'TLS.AX', name: 'Telstra' },
    { code: '600519.SS', name: '贵州茅台' },
    { code: '002594.SZ', name: '比亚迪' },
    { code: '0700.HK', name: '腾讯控股' },
    { code: 'AAPL', name: 'Apple Inc.' },
    { code: 'TSLA', name: 'Tesla Inc.' }
  ];

  // List of available sectors from the global market data
  const sectorsList = globalData?.sectors && Array.isArray(globalData.sectors)
    ? globalData.sectors.map(sec => sec.name)
    : [];

  const handleQuickClick = (code) => {
    setSymbol(code);
    handleAnalyze(code);
  };

  // Instant local recalculation whenever inputs change
  useEffect(() => {
    if (!cachedStockChart) return;
    
    try {
      let analysis;
      if (analysisMethod === 'wyckoff') {
        analysis = analyzeWyckoff(
          currentCleanSymbol,
          cachedStockChart,
          cachedIndexChart,
          sensitivity
        );
      } else if (analysisMethod === 'wyckoff_macd') {
        analysis = analyzeWyckoffMacd(
          currentCleanSymbol,
          cachedStockChart,
          cachedIndexChart,
          sensitivity
        );
      } else {
        // Determine sector
        let matchedSector = sectorName;
        if (matchedSector === 'Auto') {
          matchedSector = 'Generic';
          if (globalData?.sectors && Array.isArray(globalData.sectors)) {
            for (const secData of globalData.sectors) {
              const cleanSym = currentCleanSymbol.replace('.AX', '');
              const constituents = secData.stocks || secData.constituents || [];
              if (constituents.some(c => c.symbol === cleanSym || c.symbol === currentCleanSymbol)) {
                matchedSector = secData.name;
                break;
              }
            }
          }
        }

        // Calculate sentiment
        const finalSentiment = parseFloat(manualSentiment);
        const tradingState = globalData?.macro?.trading_state || "active";
        
        analysis = analyzeStockJS(
          currentCleanSymbol,
          cachedStockChart,
          cachedIndexChart,
          tradingState,
          finalSentiment,
          customHeadline || (lang === 'zh' ? '实时诊断自选股' : 'Live diagnosed custom stock')
        );

        // Attach sector data
        analysis.sector = matchedSector;
        analysis.sectorData = globalData?.sectors && Array.isArray(globalData.sectors)
          ? globalData.sectors.find(sec => sec.name === matchedSector) || null
          : null;
      }

      if (analysis.error) {
        setError(analysis.error);
        setResult(null);
        return;
      }

      setResult(analysis);
      setError(null);
    } catch (err) {
      setError(err.message);
      setResult(null);
    }
  }, [cachedStockChart, cachedIndexChart, manualSentiment, customHeadline, sectorName, lang, analysisMethod, sensitivity]);

  const handleAnalyze = async (targetSymbol = symbol) => {
    let cleanSymbol = targetSymbol.trim().toUpperCase();
    if (!cleanSymbol) return;

    // Auto-formatting helpers (A-shares, Hong Kong, and ASX)
    // 1. ASX Auto-append .AX if it is a 3-letter word and doesn't contain a dot
    if (cleanSymbol.length === 3 && /^[A-Z]{3}$/.test(cleanSymbol)) {
      cleanSymbol = cleanSymbol + '.AX';
      setSymbol(cleanSymbol);
    }
    // 2. A-shares & Hong Kong Smart Auto-complete (if typing pure numbers)
    else if (/^\d+$/.test(cleanSymbol)) {
      if (cleanSymbol.length === 6) {
        if (cleanSymbol.startsWith('6')) {
          cleanSymbol = cleanSymbol + '.SS'; // Shanghai A-share
        } else if (cleanSymbol.startsWith('0') || cleanSymbol.startsWith('3')) {
          cleanSymbol = cleanSymbol + '.SZ'; // Shenzhen A-share
        }
      } else if (cleanSymbol.length <= 5) {
        // Hong Kong Stock: Yahoo Finance strictly uses a 4-digit code (e.g. 0700.HK, 0005.HK)
        // We trim/pad to exactly 4 digits
        const numPart = parseInt(cleanSymbol, 10).toString().padStart(4, '0');
        cleanSymbol = numPart + '.HK';
      }
      setSymbol(cleanSymbol);
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const fetchYahooChart = async (sym, per = '3mo', inter = '1d') => {
        // 1. Try local proxy first
        try {
          const response = await fetch(`/api/yahoo?symbol=${encodeURIComponent(sym)}&period=${per}&interval=${inter}`);
          if (response.ok) {
            const data = await response.json();
            if (data?.chart?.result?.[0]) return data.chart.result[0];
          }
        } catch (e) {
          console.warn(`Local proxy fetch failed for ${sym}, trying corsproxy.io...`, e);
        }

        // 2. Fallback to corsproxy.io directly in browser
        try {
          const targetUrl = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${per}&interval=${inter}`;
          const corsUrl = `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`;
          const response = await fetch(corsUrl);
          if (response.ok) {
            const data = await response.json();
            if (data?.chart?.result?.[0]) return data.chart.result[0];
          }
        } catch (e) {
          console.warn(`corsproxy.io fetch failed for ${sym}, trying allorigins...`, e);
        }

        // 3. Fallback to api.allorigins.win
        try {
          const targetUrl = `https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${per}&interval=${inter}`;
          const corsUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`;
          const response = await fetch(corsUrl);
          if (response.ok) {
            const wrapData = await response.json();
            const data = JSON.parse(wrapData.contents);
            if (data?.chart?.result?.[0]) return data.chart.result[0];
          }
        } catch (e) {
          console.error(`allorigins fetch failed for ${sym}:`, e);
        }

        throw new Error(lang === 'zh' ? '无法获取数据。本地代理与公网跨域通道均失效，请检查您的网络连接。' : 'Failed to fetch data. Both local proxy and public CORS proxies failed. Please check your network connection.');
      };

      // Step 1: Fetch stock chart data
      setLoadingStep(lang === 'zh' ? '正在连接 Yahoo Finance 实时数据源...' : 'Connecting to Yahoo Finance live data...');
      const chartResult = await fetchYahooChart(cleanSymbol, '1y', '1d');

      // Step 2: Fetch index ^AORD or ^AXJO for Relative Strength calculation
      setLoadingStep(lang === 'zh' ? '正在获取大盘对照基准 (^AORD)...' : 'Fetching market index benchmark (^AORD)...');
      let indexChartResult = null;
      try {
        indexChartResult = await fetchYahooChart('^AORD', '1y', '1d');
      } catch (idxErr) {
        console.warn("Failed fetching index data, falling back to local snapshot", idxErr);
      }

      // Update cached state to trigger useEffect calculation
      setCurrentCleanSymbol(cleanSymbol);
      setCachedIndexChart(indexChartResult);
      setCachedStockChart(chartResult);
      setLoading(false);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  // Color mappings
  const getZoneBadge = (zone, signal) => {
    if (zone === 'momentum') return { bg: 'var(--orange-bg, rgba(255,159,67,0.15))', color: 'var(--orange, #ff9f43)', text: signal };
    if (zone === 'accumulation') return { bg: 'var(--green-bg, rgba(46,204,113,0.15))', color: 'var(--green, #2ecc71)', text: signal };
    if (zone === 'watch') return { bg: 'var(--blue-bg, rgba(52,152,219,0.15))', color: 'var(--blue, #3498db)', text: signal };
    return { bg: 'var(--bg-hover)', color: 'var(--text-3)', text: signal || '观望' };
  };

  const getBearBadge = (bearSignal, bearZone) => {
    if (!bearSignal) return null;
    if (bearZone === 'distribution') return { bg: 'var(--red-bg, rgba(231,76,60,0.15))', color: 'var(--red, #e74c3c)', text: bearSignal };
    return { bg: 'var(--yellow-bg, rgba(241,196,15,0.15))', color: 'var(--yellow, #f1c40f)', text: bearSignal };
  };

  const renderWyckoffChart = (resultData) => {
    let chartData = resultData.chart_history;
    if (!chartData || chartData.length === 0) return null;

    // Dynamic zoom slicing
    if (chartZoomRange === '30d') {
      chartData = chartData.slice(-30);
    } else if (chartZoomRange === '90d') {
      chartData = chartData.slice(-90);
    } else if (chartZoomRange === '180d') {
      chartData = chartData.slice(-180);
    }
    
    const highs = chartData.map(d => d.high);
    const lows = chartData.map(d => d.low);
    const pricesToBound = [...highs, ...lows];

    const zoomCount = chartZoomRange === '30d' ? 30 : chartZoomRange === '90d' ? 90 : chartZoomRange === '180d' ? 180 : resultData.chart_history.length;
    const startIndex = Math.max(0, resultData.chart_history.length - zoomCount);

    if (resultData.all_detected_events && Array.isArray(resultData.all_detected_events)) {
      resultData.all_detected_events.forEach(evt => {
        if (evt.index >= startIndex && evt.price !== null && evt.price !== undefined) {
          pricesToBound.push(evt.price);
        }
      });
    }

    const minPrice = Math.min(...pricesToBound) * 0.97;
    const maxPrice = Math.max(...pricesToBound) * 1.03;
    const priceDiff = maxPrice - minPrice || 1;

    const showMacd = analysisMethod === 'wyckoff_macd';
    const width = 600;
    const height = showMacd ? 290 : 200;
    const paddingLeft = 35;
    const paddingRight = 10;
    const paddingTop = 25; // leave room for labels
    const paddingBottom = 20;

    const priceChartHeight = showMacd ? 180 : 200;

    const getX = (index) => paddingLeft + (index / (chartData.length - 1)) * (width - paddingLeft - paddingRight);
    const getY = (price) => {
      if (price === null || price === undefined) return null;
      return paddingTop + ((maxPrice - price) / priceDiff) * (priceChartHeight - paddingTop - paddingBottom);
    };

    const buildPath = (key) => {
      let dStr = '';
      let first = true;
      for (let i = 0; i < chartData.length; i++) {
        const yVal = getY(chartData[i][key]);
        if (yVal !== null) {
          const xVal = getX(i);
          dStr += `${first ? 'M' : 'L'} ${xVal} ${yVal} `;
          first = false;
        }
      }
      return dStr;
    };

    const closePath = buildPath('close');
    const ma20Path = buildPath('ma20');
    const ma60Path = buildPath('ma60');

    // Support / Resistance Y-coordinates
    const supportY = getY(resultData.support_level);
    const resistanceY = getY(resultData.resistance_level);

    const isSupportVisible = supportY !== null && supportY >= paddingTop && supportY <= (priceChartHeight - paddingBottom);
    const isResistanceVisible = resistanceY !== null && resistanceY >= paddingTop && resistanceY <= (priceChartHeight - paddingBottom);

    return (
      <div style={{ position: 'relative' }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', background: 'var(--chart-bg)', borderRadius: '6px' }}>
          {/* Grid Y lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
            const p = minPrice + ratio * (maxPrice - minPrice);
            const y = getY(p);
            return (
              <g key={idx}>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="var(--chart-grid)"
                  strokeDasharray="3,3"
                  strokeWidth="0.5"
                />
                <text
                  x={paddingLeft - 5}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--text-3)"
                  fontSize="7"
                >
                  ${p.toFixed(2)}
                </text>
              </g>
            );
          })}

          {/* Support and Resistance Horizontal lines */}
          {isSupportVisible && (
            <line
              x1={paddingLeft}
              y1={supportY}
              x2={width - paddingRight}
              y2={supportY}
              stroke="var(--green, #2ecc71)"
              strokeDasharray="5,3"
              strokeWidth="1.2"
              title="Support Line"
            />
          )}
          {isResistanceVisible && (
            <line
              x1={paddingLeft}
              y1={resistanceY}
              x2={width - paddingRight}
              y2={resistanceY}
              stroke="var(--red, #e74c3c)"
              strokeDasharray="5,3"
              strokeWidth="1.2"
              title="Resistance Line"
            />
          )}

          {/* Support / Resistance Labels */}
          {isSupportVisible && (
            <text x={width - paddingRight - 5} y={supportY - 4} textAnchor="end" fill="var(--green, #2ecc71)" fontSize="7" fontWeight="bold">
              Sup: ${resultData.support_level}
            </text>
          )}
          {isResistanceVisible && (
            <text x={width - paddingRight - 5} y={resistanceY + 10} textAnchor="end" fill="var(--red, #e74c3c)" fontSize="7" fontWeight="bold">
              Res: ${resultData.resistance_level}
            </text>
          )}

          {/* Volume Overlay (drawn in background) */}
          {(() => {
            const maxVol = Math.max(...chartData.map(d => d.volume)) || 1;
            const maxVolHeight = 25; // max volume height 25px
            const volScale = maxVolHeight / maxVol;
            const barWidth = Math.max(1, (width - paddingLeft - paddingRight) / chartData.length - 1.5);
            
            return chartData.map((d, i) => {
              const x = getX(i);
              const barHeight = d.volume * volScale;
              const yPos = priceChartHeight - paddingBottom - barHeight;
              const isBull = d.close >= d.open;
              const volColor = isBull ? 'rgba(46, 204, 113, 0.12)' : 'rgba(231, 76, 60, 0.12)';
              
              return (
                <rect
                  key={`vol-overlay-rect-${i}`}
                  x={x - barWidth / 2}
                  y={yPos}
                  width={barWidth}
                  height={barHeight}
                  fill={volColor}
                  pointerEvents="none"
                />
              );
            });
          })()}

          {/* Candlesticks (K-Line) */}
          {(() => {
            const candleWidth = Math.max(1.8, (width - paddingLeft - paddingRight) / chartData.length - 2);
            
            return chartData.map((d, i) => {
              const x = getX(i);
              const yOpen = getY(d.open);
              const yClose = getY(d.close);
              const yHigh = getY(d.high);
              const yLow = getY(d.low);
              
              const isBull = d.close >= d.open;
              const color = isBull ? 'var(--green, #2ecc71)' : 'var(--red, #e74c3c)';
              const topBody = Math.min(yOpen, yClose);
              const botBody = Math.max(yOpen, yClose);
              const bodyHeight = Math.max(1, botBody - topBody);
              
              return (
                <g key={`candle-g-${i}`}>
                  {/* Shadow Line (Wicks) */}
                  <line
                    x1={x}
                    y1={yHigh}
                    x2={x}
                    y2={yLow}
                    stroke={color}
                    strokeWidth="1.2"
                  />
                  {/* Candle Body */}
                  <rect
                    x={x - candleWidth / 2}
                    y={topBody}
                    width={candleWidth}
                    height={bodyHeight}
                    fill={color}
                    stroke={color}
                    strokeWidth="0.5"
                  />
                </g>
              );
            });
          })()}

          {/* Moving Averages overlaid on top of candlesticks */}
          {ma60Path && <path d={ma60Path} fill="none" stroke="#9b59b6" strokeWidth="1.2" strokeDasharray="2,2" />}
          {ma20Path && <path d={ma20Path} fill="none" stroke="#e74c3c" strokeWidth="1.2" />}

          {/* Event Annotations on Chart */}
          {chartData.map((d, i) => {
            if (!d.events || d.events.length === 0) return null;
            const x = getX(i);
            const y = getY(d.close);
            
            return d.events.map((evt, eIdx) => {
              const isBull = ['SC', 'AR', 'ST', 'Spring', 'SOS'].includes(evt);
              const labelY = isBull ? y + 14 : y - 14;
              const markerColor = isBull ? 'var(--green, #2ecc71)' : 'var(--red, #e74c3c)';
              
              return (
                <g key={`${i}-${eIdx}`}>
                  {/* Line connector */}
                  <line
                    x1={x}
                    y1={y}
                    x2={x}
                    y2={labelY}
                    stroke={markerColor}
                    strokeWidth="0.8"
                    strokeDasharray="1,1"
                  />
                  {/* Circle dot on path */}
                  <circle cx={x} cy={y} r="3" fill={markerColor} stroke="#fff" strokeWidth="0.5" />
                  {/* Text label */}
                  <rect
                    x={x - 14}
                    y={isBull ? labelY : labelY - 8}
                    width="28"
                    height="8"
                    rx="2"
                    fill={markerColor}
                  />
                  <text
                    x={x}
                    y={isBull ? labelY + 6 : labelY - 2}
                    textAnchor="middle"
                    fill="#fff"
                    fontSize="6"
                    fontWeight="bold"
                  >
                    {evt}
                  </text>
                </g>
              );
            });
          })}

          {/* Date X labels (first, middle, last) */}
          {[0, Math.floor(chartData.length / 2), chartData.length - 1].map((idx) => {
            const d = chartData[idx];
            if (!d) return null;
            return (
              <text
                key={idx}
                x={getX(idx)}
                y={height - 5}
                textAnchor="middle"
                fill="var(--text-3)"
                fontSize="7"
              >
                {d.date}
              </text>
            );
          })}

          {/* Hover Guide Line */}
          {hoveredIndex !== null && chartData[hoveredIndex] && (
            <line
              x1={getX(hoveredIndex)}
              y1={paddingTop}
              x2={getX(hoveredIndex)}
              y2={height - paddingBottom}
              stroke="rgba(255, 255, 255, 0.25)"
              strokeDasharray="3,3"
              strokeWidth="1"
              pointerEvents="none"
            />
          )}

          {/* Hover Node Circle */}
          {hoveredIndex !== null && chartData[hoveredIndex] && (
            <circle
              cx={getX(hoveredIndex)}
              cy={getY(chartData[hoveredIndex].close)}
              r="5"
              fill="var(--cyan, #63b3ed)"
              stroke="#fff"
              strokeWidth="1.5"
              pointerEvents="none"
            />
          )}

          {/* Invisible Hover Rectangles */}
          {chartData.map((d, i) => {
            const colWidth = (width - paddingLeft - paddingRight) / chartData.length;
            const xPos = getX(i) - colWidth / 2;
            return (
              <rect
                key={`hover-trigger-${i}`}
                x={xPos}
                y={paddingTop}
                width={colWidth}
                height={height - paddingTop - paddingBottom}
                fill="transparent"
                onMouseEnter={() => setHoveredIndex(i)}
                onMouseLeave={() => setHoveredIndex(null)}
                style={{ cursor: 'crosshair' }}
              />
            );
          })}

          {/* MACD Subplot */}
          {showMacd && (() => {
            const macdVals = chartData.map(d => d.macd).filter(v => v !== null && v !== undefined);
            const signalVals = chartData.map(d => d.signal).filter(v => v !== null && v !== undefined);
            const histVals = chartData.map(d => d.hist).filter(v => v !== null && v !== undefined);
            
            const allMacdVals = [...macdVals, ...signalVals, ...histVals];
            const maxMacdAbs = allMacdVals.length > 0 ? Math.max(...allMacdVals.map(Math.abs)) : 1;
            
            // MACD area: Y from 210 to 270, center zero line is Y = 240
            const macdCenterY = 240;
            const macdMaxHeight = 25; // max amplitude of 25px
            const macdScale = macdMaxHeight / (maxMacdAbs || 1);

            // Path generator for MACD Line / Signal Line
            const buildSubPath = (key) => {
              let dStr = '';
              let first = true;
              for (let i = 0; i < chartData.length; i++) {
                const val = chartData[i][key];
                if (val !== null && val !== undefined) {
                  const xVal = getX(i);
                  const yVal = macdCenterY - val * macdScale;
                  dStr += `${first ? 'M' : 'L'} ${xVal} ${yVal} `;
                  first = false;
                }
              }
              return dStr;
            };

            const macdPath = buildSubPath('macd');
            const signalPath = buildSubPath('signal');
            const barWidth = Math.max(1.2, (width - paddingLeft - paddingRight) / chartData.length - 1.5);

            return (
              <g>
                {/* Y Axis line / divider */}
                <line
                  x1={paddingLeft}
                  y1={195}
                  x2={width - paddingRight}
                  y2={195}
                  stroke="var(--chart-grid)"
                  strokeWidth="0.8"
                />

                {/* Sub-chart Title */}
                <text x={paddingLeft} y={206} fill="var(--text-2)" fontSize="7" fontWeight="bold">
                  MACD (12, 26, 9)
                </text>

                {/* Zero Center Line */}
                <line
                  x1={paddingLeft}
                  y1={macdCenterY}
                  x2={width - paddingRight}
                  y2={macdCenterY}
                  stroke="var(--chart-grid)"
                  strokeDasharray="2,2"
                  strokeWidth="0.6"
                />

                {/* Histogram Bars */}
                {chartData.map((d, i) => {
                  if (d.hist === null || d.hist === undefined) return null;
                  const x = getX(i);
                  const yVal = macdCenterY - d.hist * macdScale;
                  const isBullHist = d.hist >= 0;
                  
                  return (
                    <rect
                      key={`macd-hist-rect-${i}`}
                      x={x - barWidth / 2}
                      y={isBullHist ? yVal : macdCenterY}
                      width={barWidth}
                      height={Math.max(0.5, Math.abs(d.hist * macdScale))}
                      fill={isBullHist ? 'rgba(46, 204, 113, 0.7)' : 'rgba(231, 76, 60, 0.7)'}
                    />
                  );
                })}

                {/* MACD Line */}
                {macdPath && (
                  <path
                    d={macdPath}
                    fill="none"
                    stroke="var(--cyan, #63b3ed)"
                    strokeWidth="1.2"
                  />
                )}

                {/* Signal Line */}
                {signalPath && (
                  <path
                    d={signalPath}
                    fill="none"
                    stroke="var(--orange, #ff9f43)"
                    strokeWidth="1.2"
                  />
                )}

                {/* Label values at max and min and zero */}
                <text x={paddingLeft - 5} y={macdCenterY + 3} textAnchor="end" fill="var(--text-3)" fontSize="6">
                  0.00
                </text>
                <text x={paddingLeft - 5} y={macdCenterY - macdMaxHeight + 3} textAnchor="end" fill="var(--text-3)" fontSize="6">
                  +{maxMacdAbs.toFixed(2)}
                </text>
                <text x={paddingLeft - 5} y={macdCenterY + macdMaxHeight + 3} textAnchor="end" fill="var(--text-3)" fontSize="6">
                  -{maxMacdAbs.toFixed(2)}
                </text>
              </g>
            );
          })()}
        </svg>

        {/* Tooltip Overlay */}
        {hoveredIndex !== null && chartData[hoveredIndex] && (() => {
          const item = chartData[hoveredIndex];
          const leftPercent = (getX(hoveredIndex) / width) * 100;
          const isRightSide = leftPercent >= 60;
          return (
            <div style={{
              position: 'absolute',
              top: '30px',
              left: isRightSide ? `calc(${leftPercent}% - 160px)` : `calc(${leftPercent}% + 10px)`,
              background: theme === 'dark' ? 'rgba(30, 41, 59, 0.92)' : 'rgba(255, 255, 255, 0.94)',
              backdropFilter: 'blur(8px)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              padding: '0.6rem 0.8rem',
              fontSize: '0.75rem',
              color: 'var(--text-1)',
              pointerEvents: 'none',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
              zIndex: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: '0.25rem',
              minWidth: '140px',
              transition: 'left 0.05s ease-out, top 0.05s ease-out'
            }}>
              <div style={{ fontWeight: 700, borderBottom: '1px solid var(--border)', paddingBottom: '3px', color: 'var(--text-2)', fontSize: '0.72rem' }}>
                📅 {item.date}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
                <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '价格:' : 'Price:'}</span>
                <strong style={{ color: 'var(--cyan)' }}>${item.close.toFixed(2)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
                <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '成交量:' : 'Vol:'}</span>
                <strong>{(item.volume / 1e6).toFixed(2)}M</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem' }}>
                <span style={{ color: 'var(--text-3)' }}>MA20:</span>
                <span style={{ color: 'var(--red)' }}>${item.ma20?.toFixed(2)}</span>
              </div>
              
              {item.events && item.events.length > 0 && (
                <div style={{
                  marginTop: '3px',
                  paddingTop: '3px',
                  borderTop: '1px dashed var(--border)',
                  color: 'var(--orange, #ff9f43)',
                  fontWeight: 'bold',
                  fontSize: '0.7rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px'
                }}>
                  <span>🚨</span>
                  <span>{lang === 'zh' ? '量价事件:' : 'Event:'} {item.events.join(', ')}</span>
                </div>
              )}
            </div>
          );
        })()}

        {/* Legend */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'center',
          gap: '0.8rem',
          marginTop: '0.5rem',
          fontSize: '0.7rem'
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--text-1)' }}>
            <span style={{ display: 'inline-block', width: '8px', height: '2px', backgroundColor: 'var(--text-1)' }} />
            {lang === 'zh' ? '收盘价' : 'Close'}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#e74c3c' }}>
            <span style={{ display: 'inline-block', width: '8px', height: '2px', backgroundColor: '#e74c3c' }} />
            MA20
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#9b59b6' }}>
            <span style={{ display: 'inline-block', width: '8px', height: '2px', strokeDasharray: '2,2', backgroundColor: '#9b59b6' }} />
            MA60
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--green, #2ecc71)' }}>
            <span style={{ display: 'inline-block', width: '8px', height: '1px', borderTop: '1px dashed var(--green, #2ecc71)' }} />
            {lang === 'zh' ? '支撑位' : 'Support'}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--red, #e74c3c)' }}>
            <span style={{ display: 'inline-block', width: '8px', height: '1px', borderTop: '1px dashed var(--red, #e74c3c)' }} />
            {lang === 'zh' ? '阻力位' : 'Resistance'}
          </span>
          {showMacd && (
            <>
              <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--cyan, #63b3ed)' }}>
                <span style={{ display: 'inline-block', width: '8px', height: '2px', backgroundColor: 'var(--cyan, #63b3ed)' }} />
                MACD
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--orange, #ff9f43)' }}>
                <span style={{ display: 'inline-block', width: '8px', height: '2px', backgroundColor: 'var(--orange, #ff9f43)' }} />
                Signal
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--green, #2ecc71)' }}>
                <span style={{ display: 'inline-block', width: '8px', height: '4px', backgroundColor: 'rgba(46, 204, 113, 0.7)' }} />
                {lang === 'zh' ? '能量柱(多头)' : 'Hist (Bull)'}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--red, #e74c3c)' }}>
                <span style={{ display: 'inline-block', width: '8px', height: '4px', backgroundColor: 'rgba(231, 76, 60, 0.7)' }} />
                {lang === 'zh' ? '能量柱(空头)' : 'Hist (Bear)'}
              </span>
            </>
          )}
        </div>
      </div>
    );
  };

  const isWyckoffReady = (analysisMethod === 'wyckoff' || analysisMethod === 'wyckoff_macd') && result && result.phase !== undefined;
  const isClassicReady = analysisMethod === 'classic' && result && result.phase === undefined;

  return (
    <div className="live-analyzer-container" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <section className="module">
        <div className="section-header">
          <div className="section-icon">📡</div>
          <div>
            <div className="section-title">{t('liveAnalyzerTitle')}</div>
            <div className="section-desc">{t('liveAnalyzerDesc')}</div>
          </div>
        </div>

        {/* Disclaimer Banner */}
        <div style={{
          background: 'rgba(52, 152, 219, 0.08)',
          border: '1px solid rgba(52, 152, 219, 0.25)',
          borderRadius: 'var(--radius, 8px)',
          padding: '0.8rem 1rem',
          marginTop: '1rem',
          fontSize: '0.8rem',
          lineHeight: '1.5',
          color: 'var(--text-2)',
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem'
        }}>
          <span style={{ fontSize: '1.1rem' }}>ℹ️</span>
          <span>
            {lang === 'zh' ? (
              <>
                <strong>声明：</strong>本功能仅提供基于技术形态与简易量价因子的快速扫描 (Quick Scan)。如需对个股进行全方位深度基本面、资金筹码及机构评级量化分析，请前往我们的主力分析终端：
                <a href="https://quantbot.wendao51.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--cyan, #63b3ed)', marginLeft: '4px', textDecoration: 'underline', fontWeight: 600 }}>
                  quantbot.wendao51.com
                </a>
              </>
            ) : (
              <>
                <strong>Disclaimer:</strong> This feature only provides a quick scan based on technical patterns and simple price-volume factors. For comprehensive multi-dimensional stock analysis, please visit our main terminal:
                <a href="https://quantbot.wendao51.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--cyan, #63b3ed)', marginLeft: '4px', textDecoration: 'underline', fontWeight: 600 }}>
                  quantbot.wendao51.com
                </a>
              </>
            )}
          </span>
        </div>

        {/* Input Form Panel */}
        <div className="analyzer-form-card" style={{
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius, 8px)',
          padding: '1.2rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          marginTop: '1rem'
        }}>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1rem',
            alignItems: 'start'
          }}>
            {/* Symbol Input */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-2)', fontWeight: 500 }}>
                {lang === 'zh' ? '股票代码 (Ticker)' : 'Stock Symbol'}
              </label>
              <input
                type="text"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                placeholder="e.g. TLS.AX or AAPL"
                style={{
                  background: 'var(--bg-hover)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  padding: '0.55rem 0.8rem',
                  color: 'var(--text-1)',
                  fontSize: '0.9rem',
                  outline: 'none',
                  textTransform: 'uppercase',
                  height: '38px',
                  boxSizing: 'border-box'
                }}
              />
              <span style={{ fontSize: '0.68rem', color: 'var(--text-3)', marginTop: '0.2rem', lineHeight: '1.3' }}>
                {lang === 'zh' ? (
                  <>
                    💡 支持智能补全：输入纯数字可自动识别（60xxxx 补 <strong>.SS</strong>，00xxxx/30xxxx 补 <strong>.SZ</strong>，港股补 <strong>.HK</strong>）
                  </>
                ) : (
                  <>
                    💡 Smart Suffix: Pure numbers auto-complete (e.g. 60xxxx to <strong>.SS</strong>, 00xxxx to <strong>.SZ</strong>, HK stocks to <strong>.HK</strong>)
                  </>
                )}
              </span>
            </div>

            {/* Sector Choice */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-2)', fontWeight: 500 }}>
                {lang === 'zh' ? '关联板块 (Sector Constraint)' : 'Related Sector'}
              </label>
              <select
                value={sectorName}
                onChange={(e) => setSectorName(e.target.value)}
                style={{
                  background: 'var(--bg-hover)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  padding: '0.55rem 0.8rem',
                  color: 'var(--text-1)',
                  fontSize: '0.9rem',
                  outline: 'none',
                  height: '38px',
                  boxSizing: 'border-box'
                }}
              >
                <option value="Auto">{lang === 'zh' ? '自动匹配 / 通用' : 'Auto Detect / Generic'}</option>
                {sectorsList.map(sec => (
                  <option key={sec} value={sec}>{sec}</option>
                ))}
              </select>
            </div>

            {/* Sentiment Override Slider */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', height: '17px', alignItems: 'center' }}>
                <span style={{ color: 'var(--text-2)' }}>{lang === 'zh' ? '模拟舆情得分' : 'Simulated Sentiment'}</span>
                <span style={{
                  color: manualSentiment > 0.15 ? 'var(--green)' : manualSentiment < -0.15 ? 'var(--red)' : 'var(--text-3)',
                  fontWeight: 600
                }}>
                  {manualSentiment > 0 ? '+' : ''}{manualSentiment}
                </span>
              </div>
              <div style={{ height: '38px', display: 'flex', alignItems: 'center' }}>
                <input
                  type="range"
                  min="-1"
                  max="1"
                  step="0.05"
                  value={manualSentiment}
                  onChange={(e) => setManualSentiment(parseFloat(e.target.value))}
                  style={{
                    width: '100%',
                    accentColor: 'var(--cyan)',
                    cursor: 'pointer'
                  }}
                />
              </div>
            </div>
          </div>

          {/* Analysis Methodology Switcher */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1rem',
            alignItems: 'end',
            borderTop: '1px dashed var(--border)',
            paddingTop: '0.8rem',
            marginTop: '0.2rem'
          }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.78rem', color: 'var(--text-2)', fontWeight: 500 }}>
                {t('analysisMethodLabel')}
              </label>
              <div style={{
                display: 'flex',
                background: 'var(--bg-hover)',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                padding: '3px',
                width: 'fit-content'
              }}>
                <button
                  onClick={() => setAnalysisMethod('classic')}
                  style={{
                    background: analysisMethod === 'classic' ? 'var(--cyan)' : 'transparent',
                    color: analysisMethod === 'classic' ? '#fff' : 'var(--text-2)',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.45rem 1rem',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  {t('classicMethod')}
                </button>
                <button
                  onClick={() => setAnalysisMethod('wyckoff')}
                  style={{
                    background: analysisMethod === 'wyckoff' ? 'var(--cyan)' : 'transparent',
                    color: analysisMethod === 'wyckoff' ? '#fff' : 'var(--text-2)',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.45rem 1rem',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  {t('wyckoffMethod')}
                </button>
                <button
                  onClick={() => setAnalysisMethod('wyckoff_macd')}
                  style={{
                    background: analysisMethod === 'wyckoff_macd' ? 'var(--cyan)' : 'transparent',
                    color: analysisMethod === 'wyckoff_macd' ? '#fff' : 'var(--text-2)',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '0.45rem 1rem',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  {t('wyckoffMacdMethod')}
                </button>
              </div>
            </div>

            {(analysisMethod === 'wyckoff' || analysisMethod === 'wyckoff_macd') ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem' }}>
                  <span style={{ color: 'var(--text-2)' }}>
                    {t('wyckoffSensitivity')}: <strong style={{ color: 'var(--cyan)' }}>{Math.round(sensitivity * 100)}%</strong>
                  </span>
                  <span style={{ color: 'var(--text-3)', fontSize: '0.72rem' }}>
                    {sensitivity <= 0.35 ? (lang === 'zh' ? '保守策略 (默认)' : 'Conservative (Default)') :
                     sensitivity <= 0.7 ? (lang === 'zh' ? '中性策略' : 'Moderate') :
                     (lang === 'zh' ? '激进策略' : 'Aggressive')}
                  </span>
                </div>
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={sensitivity}
                  onChange={(e) => setSensitivity(parseFloat(e.target.value))}
                  style={{
                    width: '100%',
                    accentColor: 'var(--cyan)',
                    cursor: 'pointer'
                  }}
                />
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', height: '100%', fontSize: '0.75rem', color: 'var(--text-3)', fontStyle: 'italic', paddingBottom: '0.4rem' }}>
                {lang === 'zh' ? '经典量化扫描无需配置灵敏度' : 'Classic scan does not require sensitivity configuration'}
              </div>
            )}
          </div>

          {/* News Headline Simulation */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
            <label style={{ fontSize: '0.78rem', color: 'var(--text-2)', fontWeight: 500 }}>
              {lang === 'zh' ? '模拟新闻标题 (可选 - 自动根据标题极性计算得分)' : 'Simulated News Headline (Optional - auto calculates sentiment)'}
            </label>
            <input
              type="text"
              value={customHeadline}
              onChange={(e) => {
                const val = e.target.value;
                setCustomHeadline(val);
                if (val.trim() !== "") {
                  const score = calculateSentimentScore(val);
                  setManualSentiment(score);
                } else {
                  setManualSentiment(0.0);
                }
              }}
              placeholder="e.g. record high profit beats forecast, or downgrade warnings on weak demand"
              style={{
                background: 'var(--bg-hover)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                padding: '0.55rem 0.8rem',
                color: 'var(--text-1)',
                fontSize: '0.85rem',
                outline: 'none'
              }}
            />
          </div>

          {/* Quick recommendations chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center', marginTop: '0.2rem' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-3)' }}>{lang === 'zh' ? '热门搜索:' : 'Quick Picks:'}</span>
            {quickTickers.map(t => (
              <button
                key={t.code}
                onClick={() => handleQuickClick(t.code)}
                style={{
                  background: 'var(--bg-hover)',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  padding: '2px 8px',
                  fontSize: '0.75rem',
                  color: 'var(--text-2)',
                  cursor: 'pointer',
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => e.target.style.borderColor = 'var(--text-3)'}
                onMouseOut={(e) => e.target.style.borderColor = 'var(--border)'}
              >
                {t.code} ({t.name})
              </button>
            ))}
          </div>

          {/* Action Trigger */}
          <button
            onClick={() => handleAnalyze()}
            disabled={loading}
            style={{
              background: 'linear-gradient(135deg, var(--cyan) 0%, #2980b9 100%)',
              border: 'none',
              borderRadius: '6px',
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.92rem',
              padding: '0.7rem',
              cursor: 'pointer',
              boxShadow: '0 4px 10px rgba(52, 152, 219, 0.2)',
              transition: 'opacity 0.2s',
              marginTop: '0.5rem'
            }}
            onMouseOver={(e) => e.target.style.opacity = 0.9}
            onMouseOut={(e) => e.target.style.opacity = 1}
          >
            {loading ? (lang === 'zh' ? '正在执行量化扫描...' : 'Running Diagnostics...') : (lang === 'zh' ? '🚀 接入实时数据并诊断' : '🚀 Run Quant Diagnostics')}
          </button>
        </div>

        {/* Loading Spinner */}
        {loading && (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '3rem',
            gap: '1rem'
          }}>
            <div className="spinner" style={{
              width: '40px',
              height: '40px',
              border: '4px solid var(--border)',
              borderTopColor: 'var(--accent)',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite'
            }} />
            <div style={{ color: 'var(--text-2)', fontSize: '0.88rem', fontWeight: 500 }}>
              {loadingStep}
            </div>
          </div>
        )}

        {/* Error message */}
        {error && (
          <div style={{
            background: 'rgba(231, 76, 60, 0.1)',
            border: '1px solid var(--red)',
            borderRadius: '6px',
            color: 'var(--red)',
            padding: '1rem',
            marginTop: '1rem',
            fontSize: '0.85rem',
            lineHeight: 1.5
          }}>
            <strong>⚠️ {lang === 'zh' ? '诊断出错' : 'Diagnostic Error'}:</strong> {error}
          </div>
        )}

        {/* Data Quality Warning */}
        {result?.data_quality?.status === 'warning' && (
          <div style={{
            background: 'rgba(230, 126, 34, 0.1)',
            border: '1px solid var(--orange)',
            borderRadius: '6px',
            color: 'var(--orange)',
            padding: '0.8rem 1rem',
            marginTop: '1rem',
            fontSize: '0.82rem',
            lineHeight: 1.5,
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>⚠️ <strong>{lang === 'zh' ? '数据提示' : 'Data Alert'}:</strong> {lang === 'zh' ? result.data_quality.message_zh : result.data_quality.message_en}</span>
          </div>
        )}

        {/* Diagnostic Report Panel */}
        {result && (
          <div className="diagnostic-report" style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {isWyckoffReady ? (
              <>
                {/* Header Status Bar */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'var(--bg-hover)',
                  padding: '0.8rem 1.2rem',
                  borderRadius: '6px',
                  borderLeft: `4px solid ${
                    result.phase === 'accumulation' ? 'var(--green, #2ecc71)' :
                    result.phase === 'markup' ? 'var(--blue, #3498db)' :
                    result.phase === 'distribution' ? 'var(--red, #e74c3c)' :
                    result.phase === 'markdown' ? 'var(--yellow, #f1c40f)' :
                    'var(--text-3)'
                  }`
                }}>
                  <div>
                    <span style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-1)', marginRight: '0.5rem' }}>
                      {result.symbol}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>
                      Wyckoff Analysis
                    </span>
                  </div>
                  <div>
                    <span style={{
                      background: 
                        result.phase === 'accumulation' ? 'rgba(46,204,113,0.15)' :
                        result.phase === 'markup' ? 'rgba(52,152,219,0.15)' :
                        result.phase === 'distribution' ? 'rgba(231,76,60,0.15)' :
                        'rgba(241,196,15,0.15)',
                      color:
                        result.phase === 'accumulation' ? 'var(--green, #2ecc71)' :
                        result.phase === 'markup' ? 'var(--blue, #3498db)' :
                        result.phase === 'distribution' ? 'var(--red, #e74c3c)' :
                        'var(--yellow, #f1c40f)',
                      padding: '4px 10px',
                      borderRadius: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 700
                    }}>
                      {lang === 'zh' ? result.phase_label_zh : result.phase_label_en}
                    </span>
                  </div>
                </div>

                {/* Card 1: AI Wyckoff Insights */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(142, 68, 173, 0.08) 0%, rgba(52, 152, 219, 0.08) 100%)',
                  border: '1px solid rgba(142, 68, 173, 0.2)',
                  borderRadius: '8px',
                  padding: '1.2rem',
                }}>
                  <h4 style={{ margin: '0 0 0.6rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--purple, #a855f7)', fontSize: '0.92rem' }}>
                    <span>🔮</span> {lang === 'zh' ? 'AI Wyckoff 智能诊断点评' : 'AI Wyckoff Technical Analysis'}
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: '1.6', color: 'var(--text-1)' }}>
                    {lang === 'zh' ? result.wyckoff_insight_zh : result.wyckoff_insight_en}
                  </p>
                </div>

                {/* Two Column Grid */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                  gap: '1rem'
                }}>
                  {/* Card 2: Phase Visualizer */}
                  <div style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between'
                  }}>
                    <h4 style={{ margin: '0 0 0.8rem 0', fontSize: '0.85rem', color: 'var(--text-2)', borderBottom: '1px solid var(--border)', paddingBottom: '0.4rem' }}>
                      ⚙️ {lang === 'zh' ? 'Wyckoff 阶段状态指标' : 'Wyckoff Phase Metrics'}
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{t('wyckoffConfidence')}</span>
                        <strong style={{ color: 'var(--cyan)' }}>{Math.round(result.phase_confidence * 100)}%</strong>
                      </div>
                      
                      {/* Phase bar visualizer */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginTop: '0.2rem' }}>
                        <span style={{ color: 'var(--text-3)', fontSize: '0.75rem' }}>{lang === 'zh' ? '生命周期位置:' : 'Market Cycle Position:'}</span>
                        <div style={{
                          display: 'flex',
                          borderRadius: '4px',
                          overflow: 'hidden',
                          height: '10px',
                          background: 'var(--border)'
                        }}>
                          <div title="Accumulation" style={{ flex: 1, background: result.phase === 'accumulation' ? 'var(--green, #2ecc71)' : 'rgba(46,204,113,0.2)' }} />
                          <div title="Markup" style={{ flex: 1, background: result.phase === 'markup' ? 'var(--blue, #3498db)' : 'rgba(52,152,219,0.2)' }} />
                          <div title="Distribution" style={{ flex: 1, background: result.phase === 'distribution' ? 'var(--red, #e74c3c)' : 'rgba(231,76,60,0.2)' }} />
                          <div title="Markdown" style={{ flex: 1, background: result.phase === 'markdown' ? 'var(--yellow, #f1c40f)' : 'rgba(241,196,15,0.2)' }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.65rem', color: 'var(--text-3)', marginTop: '0.1rem' }}>
                          <span>{lang === 'zh' ? '吸筹' : 'Accum'}</span>
                          <span>{lang === 'zh' ? '拉升' : 'Markup'}</span>
                          <span>{lang === 'zh' ? '派发' : 'Dist'}</span>
                          <span>{lang === 'zh' ? '砸盘' : 'Markdown'}</span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '0.6rem', marginTop: '0.2rem' }}>
                        <span style={{ color: 'var(--text-3)' }}>{t('wyckoffSupport')}</span>
                        <strong style={{ color: 'var(--green)' }}>${result.support_level}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{t('wyckoffResistance')}</span>
                        <strong style={{ color: 'var(--red)' }}>${result.resistance_level}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Card 3: Effort vs Result Analyzer */}
                  <div style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '1rem'
                  }}>
                    <h4 style={{ margin: '0 0 0.8rem 0', fontSize: '0.85rem', color: 'var(--text-2)', borderBottom: '1px solid var(--border)', paddingBottom: '0.4rem' }}>
                      ⚖️ {t('effortVsResult')}
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '量价背离状态' : 'Divergence Status'}</span>
                        <span style={{
                          background: result.effort_vs_result.status.includes('bullish') ? 'rgba(46,204,113,0.15)' :
                                      result.effort_vs_result.status.includes('bearish') ? 'rgba(231,76,60,0.15)' :
                                      'var(--bg-hover)',
                          color: result.effort_vs_result.status.includes('bullish') ? 'var(--green)' :
                                 result.effort_vs_result.status.includes('bearish') ? 'var(--red)' :
                                 'var(--text-2)',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          fontWeight: 600,
                          fontSize: '0.75rem'
                        }}>
                          {lang === 'zh' ? result.effort_vs_result.label_zh : result.effort_vs_result.label_en}
                        </span>
                      </div>
                      <p style={{
                        margin: '0.4rem 0 0 0',
                        fontSize: '0.78rem',
                        lineHeight: '1.5',
                        color: 'var(--text-2)',
                        background: 'var(--bg-hover)',
                        padding: '0.6rem',
                        borderRadius: '6px',
                        borderLeft: `3px solid ${result.effort_vs_result.status.includes('bullish') ? 'var(--green)' : result.effort_vs_result.status.includes('bearish') ? 'var(--red)' : 'var(--border)'}`
                      }}>
                        {lang === 'zh' ? result.effort_vs_result.detail_zh : result.effort_vs_result.detail_en}
                      </p>
                      
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.4rem', fontSize: '0.75rem' }}>
                        <span style={{ color: 'var(--text-3)' }}>RSI(14)</span>
                        <strong style={{ color: result.rsi > 70 ? 'var(--orange)' : result.rsi < 30 ? 'var(--green)' : 'var(--text-1)' }}>{result.rsi}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '最新量比' : 'Volume Ratio'}</span>
                        <strong style={{ color: result.vol_ratio > 1.5 ? 'var(--orange)' : 'var(--text-1)' }}>{result.vol_ratio}x</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card 4: Timeline of Wyckoff Events */}
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '1rem'
                }}>
                  <h4 style={{ margin: '0 0 0.2rem 0', fontSize: '0.85rem', color: 'var(--text-2)', borderBottom: '1px solid var(--border)', paddingBottom: '0.4rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>📋 {t('wyckoffEvents')}</span>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', fontWeight: 'normal' }}>
                      {lang === 'zh' ? '百分比表示事件置信度' : 'Percentage shows Event Confidence'}
                    </span>
                  </h4>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-3)', fontStyle: 'italic', marginBottom: '0.8rem', lineHeight: '1.4' }}>
                    {lang === 'zh' 
                      ? '💡 置信度根据事件当天的成交量放大倍数 (Volume Ratio) 与影线回缩比例 (Tail Ratio) 综合计算得出，数值越高代表形态越典型。'
                      : '💡 Confidence score is calculated dynamically based on the day\'s Volume Ratio and price Tail Ratio. Higher values indicate more standard setups.'}
                  </div>
                  
                  {result.detected_events && result.detected_events.length > 0 ? (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.8rem',
                      position: 'relative',
                      paddingLeft: '1.2rem',
                      marginTop: '0.6rem'
                    }}>
                      {/* Vertical line connector */}
                      <div style={{
                        position: 'absolute',
                        left: '4px',
                        top: '5px',
                        bottom: '5px',
                        width: '2px',
                        background: 'var(--border)'
                      }} />

                      {(() => {
                        const zoomCount = chartZoomRange === '30d' ? 30 : chartZoomRange === '90d' ? 90 : chartZoomRange === '180d' ? 180 : result.chart_history.length;
                        const startIndex = Math.max(0, result.chart_history.length - zoomCount);

                        return result.detected_events.map((e, idx) => {
                          const isBullEvent = ['SC', 'AR', 'ST', 'Spring', 'SOS'].includes(e.event);
                          const isOffChart = e.index < startIndex;
                          return (
                            <div key={idx} style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              position: 'relative'
                            }}>
                              {/* Dot indicator */}
                              <div style={{
                                position: 'absolute',
                                left: '-1.2rem',
                                width: '10px',
                                height: '10px',
                                borderRadius: '50%',
                                background: isBullEvent ? 'var(--green, #2ecc71)' : 'var(--red, #e74c3c)',
                                border: '2px solid var(--bg-card)',
                                transform: 'translateX(-3px)'
                              }} />

                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-1)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  {lang === 'zh' ? e.label_zh : e.label_en}
                                  {isOffChart && (
                                    <span style={{
                                      fontSize: '0.62rem',
                                      background: 'rgba(230, 126, 34, 0.1)',
                                      border: '1px solid rgba(230, 126, 34, 0.3)',
                                      color: 'var(--orange)',
                                      padding: '1px 4px',
                                      borderRadius: '3px',
                                      fontWeight: 'normal'
                                    }}>
                                      {lang === 'zh' ? '图表外' : 'Off-chart'}
                                    </span>
                                  )}
                                </span>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-3)' }}>
                                {lang === 'zh' ? '价格:' : 'Price:'} ${e.price}
                                <span style={{ marginLeft: '8px', color: 'var(--orange)', fontSize: '0.68rem', opacity: 0.9 }}>
                                  {e.event === 'SC' && (lang === 'zh' ? '（卖出高潮：恐慌盘砸盘，探底标志）' : ' (Panic selling climax, potential bottom)')}
                                  {e.event === 'BC' && (lang === 'zh' ? '（买入高潮：追高狂热，见顶标志）' : ' (Buying climax, potential top)')}
                                  {e.event === 'AR' && (lang === 'zh' ? '（自动反弹：空头回补与自然反弹）' : ' (Automatic rally, short-covering bounce)')}
                                  {e.event === 'AR_Reaction' && (lang === 'zh' ? '（自动回落：自然回调整固）' : ' (Automatic reaction, consolidation)')}
                                  {e.event === 'ST' && (lang === 'zh' ? '（二次测试：测试底部支撑坚固度）' : ' (Secondary test of bottom support)')}
                                  {e.event === 'ST_Dist' && (lang === 'zh' ? '（二次测试：测试高位派发意愿）' : ' (Secondary test of top supply)')}
                                  {e.event === 'Spring' && (lang === 'zh' ? '（弹簧洗盘：假摔扫损吸筹，买入信号）' : ' (Shakeout/Spring below support, buy signal)')}
                                  {e.event === 'UTAD' && (lang === 'zh' ? '（上轨假突破：诱多砸回，出货信号）' : ' (Upthrust after distribution, sell signal)')}
                                  {e.event === 'SOS' && (lang === 'zh' ? '（强势信号：放量冲破阻力位）' : ' (Sign of strength, high-volume breakout)')}
                                  {e.event === 'SOW' && (lang === 'zh' ? '（弱势信号：放量砸破支撑位）' : ' (Sign of weakness, high-volume breakdown)')}
                                </span>
                              </span>
                            </div>
                            
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-3)', background: 'var(--bg-hover)', padding: '2px 6px', borderRadius: '4px' }}>
                                {e.date}
                              </span>
                              <span style={{ fontSize: '0.7rem', color: 'var(--cyan)' }}>
                                {Math.round(e.confidence * 100)}%
                              </span>
                            </div>
                          </div>
                        );
                      });
                    })()}
                  </div>
                  ) : (
                    <div style={{ color: 'var(--text-3)', fontSize: '0.78rem', textAlign: 'center', padding: '1rem', fontStyle: 'italic' }}>
                      {lang === 'zh' ? '在此周期内暂无检测到的关键量价事件，当前处于均衡期。' : 'No key volume-price events detected in this period.'}
                    </div>
                  )}
                </div>

                {/* Card 5: SVG Candlestick Chart with Support/Resistance */}
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '1.2rem 1.2rem 0.8rem 1.2rem'
                }}>
                  <h4 style={{ margin: '0 0 0.8rem 0', fontSize: '0.85rem', color: 'var(--text-2)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span>📊 {lang === 'zh' ? '个股走势与 Wyckoff 关键事件标注' : 'Stock Close & Wyckoff Event Annotations'}</span>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', fontWeight: 'normal' }}>
                      {lang === 'zh' ? '横向虚线代表支撑/阻力估算' : 'Horizontal lines represent Support/Resistance estimates'}
                    </span>
                  </h4>

                  {/* Zoom range buttons */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    marginBottom: '1rem',
                    flexWrap: 'wrap',
                    gap: '0.5rem'
                  }}>
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-3)', fontWeight: 500 }}>
                      {lang === 'zh' ? '图表缩放 (Zoom):' : 'Chart Zoom:'}
                    </span>
                    <div style={{
                      display: 'flex',
                      background: 'var(--bg-hover)',
                      border: '1px solid var(--border)',
                      borderRadius: '6px',
                      padding: '2px'
                    }}>
                      {[
                        { key: '30d', label: lang === 'zh' ? '30天' : '30D' },
                        { key: '90d', label: lang === 'zh' ? '90天' : '90D' },
                        { key: '180d', label: lang === 'zh' ? '180天' : '180D' },
                        { key: 'all', label: lang === 'zh' ? '全部 (1年)' : 'ALL (1Y)' }
                      ].map(range => (
                        <button
                          key={range.key}
                          onClick={() => setChartZoomRange(range.key)}
                          style={{
                            background: chartZoomRange === range.key ? 'var(--cyan)' : 'transparent',
                            color: chartZoomRange === range.key ? '#fff' : 'var(--text-2)',
                            border: 'none',
                            borderRadius: '4px',
                            padding: '3px 10px',
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            transition: 'all 0.2s'
                          }}
                        >
                          {range.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {renderWyckoffChart(result)}
                </div>

                {/* Explanation Card */}
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '1.2rem',
                  fontSize: '0.8rem',
                  lineHeight: '1.6',
                  color: 'var(--text-2)'
                }}>
                  <h4 style={{ margin: '0 0 0.8rem 0', fontSize: '0.88rem', color: 'var(--text-1)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    🧮 {t('wyckoffExplanation')}
                  </h4>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                    gap: '1.2rem'
                  }}>
                    <div>
                      <h5 style={{ margin: '0 0 0.4rem 0', color: 'var(--cyan)', fontSize: '0.82rem' }}>
                        📈 {lang === 'zh' ? 'Wyckoff 四阶段法则' : 'The Four Market Phases'}
                      </h5>
                      <ul style={{ paddingLeft: '1.1rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <li>
                          <strong>{lang === 'zh' ? '吸筹阶段 (Accumulation)' : 'Accumulation'}:</strong>{' '}
                          {lang === 'zh' ? '主力资金在价格底部区域悄然建仓，筹码被锁定，常伴随SC与Spring洗盘。' : 'Smart money buys and locks up float at structural price bottoms, marked by SC and Spring.'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '上涨阶段 (Markup)' : 'Markup'}:</strong>{' '}
                          {lang === 'zh' ? '突破阻力位后，供不应求，进入清晰的拉升趋势，均线系统呈现多头排列。' : 'Demand outstrips supply after resistance breakouts, driving a clean structural uptrend.'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '派发阶段 (Distribution)' : 'Distribution'}:</strong>{' '}
                          {lang === 'zh' ? '主力高位兑现利润，货源转手至大众散户，常伴随BC与UTAD假突破。' : 'Institutions sell and distribute shares to retail buyers at tops, marked by BC and UTAD.'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '下跌阶段 (Markdown)' : 'Markdown'}:</strong>{' '}
                          {lang === 'zh' ? '高位支撑破裂，供大于求，价格进入砸盘通道，反弹无力（无需求）。' : 'Support cracks, leading to supply-driven markdown trends with very weak buying demand.'}
                        </li>
                      </ul>
                    </div>
                    <div>
                      <h5 style={{ margin: '0 0 0.4rem 0', color: 'var(--cyan)', fontSize: '0.82rem' }}>
                        ⚖️ {lang === 'zh' ? '量价三法则与背离' : 'Three Laws & EVR'}
                      </h5>
                      <ul style={{ paddingLeft: '1.1rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <li>
                          <strong>{lang === 'zh' ? '供求法则 (Supply & Demand)' : 'Supply and Demand'}:</strong>{' '}
                          {lang === 'zh' ? '供小于求价格上涨，供大于求价格下跌。' : 'Demand exceeds supply, price rises; supply exceeds demand, price falls.'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '因果法则 (Cause & Effect)' : 'Cause and Effect'}:</strong>{' '}
                          {lang === 'zh' ? '吸筹期/派发期的宽幅与横盘震荡时间（因）决定了后市突破的波幅大小（果）。' : 'The size of consolidation causes determines the magnitude of subsequent trend effects.'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '努力与结果 (Effort vs Result)' : 'Effort vs Result'}:</strong>{' '}
                          {lang === 'zh' ? '成交量是“努力”，价格波幅是“结果”。成交量巨大但价格滞涨或止跌均属强烈的转折背离。' : 'Volume represents effort, price spread represents result. Divergence indicates imminent trend reversal.'}
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>
              </>
            ) : isClassicReady ? (
              <>
                {/* Header Status Bar */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: 'var(--bg-hover)',
                  padding: '0.8rem 1.2rem',
                  borderRadius: '6px',
                  borderLeft: `4px solid ${getZoneBadge(result.zone).color}`
                }}>
                  <div>
                    <span style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-1)', marginRight: '0.5rem' }}>
                      {result.symbol}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-3)' }}>
                      {result.sector && `[${result.sector}]`}
                    </span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {/* Bull signal */}
                    <span style={{
                      background: getZoneBadge(result.zone).bg,
                      color: getZoneBadge(result.zone).color,
                      padding: '3px 8px',
                      borderRadius: '4px',
                      fontSize: '0.75rem',
                      fontWeight: 600
                    }}>
                      {getZoneBadge(result.zone, result.signal).text}
                    </span>
                    {/* Bear signal if any */}
                    {result.bear_signal && (
                      <span style={{
                        background: getBearBadge(result.bear_signal, result.bear_zone).bg,
                        color: getBearBadge(result.bear_signal, result.bear_zone).color,
                        padding: '3px 8px',
                        borderRadius: '4px',
                        fontSize: '0.75rem',
                        fontWeight: 600
                      }}>
                        {result.bear_signal}
                      </span>
                    )}
                  </div>
                </div>

                {/* AI Insights Card */}
                <div style={{
                  background: 'linear-gradient(135deg, rgba(52, 152, 219, 0.08) 0%, rgba(142, 68, 173, 0.08) 100%)',
                  border: '1px solid rgba(52, 152, 219, 0.2)',
                  borderRadius: '8px',
                  padding: '1.2rem',
                }}>
                  <h4 style={{ margin: '0 0 0.6rem 0', display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--cyan)', fontSize: '0.92rem' }}>
                    <span>🤖</span> {lang === 'zh' ? 'AI 异动分析点评' : 'AI Technical Analysis Comment'}
                  </h4>
                  <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: '1.6', color: 'var(--text-1)' }}>
                    {translateInsight(result.ai_insight, lang)}
                  </p>
                </div>

                {/* Layout Grid */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                  gap: '1rem'
                }}>
                  {/* Technical Indicators */}
                  <div style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '1rem'
                  }}>
                    <h4 style={{ margin: '0 0 0.8rem 0', fontSize: '0.85rem', color: 'var(--text-2)', borderBottom: '1px solid var(--border)', paddingBottom: '0.4rem' }}>
                      📈 {lang === 'zh' ? '关键指标数据' : 'Key Technical Metrics'}
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '最新收盘价' : 'Latest Close'}</span>
                        <strong style={{ color: 'var(--text-1)' }}>${result.price}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '日涨跌幅' : 'Daily Change'}</span>
                        <strong style={{ color: result.chg_pct >= 0 ? 'var(--green)' : 'var(--red)' }}>
                          {result.chg_pct >= 0 ? '+' : ''}{result.chg_pct}%
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '5日涨幅' : '5-Day Return'}</span>
                        <strong style={{ color: result.chg_5d >= 0 ? 'var(--green)' : 'var(--red)' }}>
                          {result.chg_5d >= 0 ? '+' : ''}{result.chg_5d}%
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '量比 (Volume Ratio)' : 'Volume Ratio'}</span>
                        <strong style={{ color: result.vol_ratio > 1.5 ? 'var(--orange)' : 'var(--text-1)' }}>
                          {result.vol_ratio}x
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '相对强度 (RS Ratio 5d)' : 'RS Ratio (5d)'}</span>
                        <strong style={{ color: result.rs_ratio_5d > 1.0 ? 'var(--green)' : 'var(--text-3)' }}>
                          {result.rs_ratio_5d}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>RSI(14)</span>
                        <strong style={{ color: result.rsi > 70 ? 'var(--orange)' : result.rsi < 30 ? 'var(--green)' : 'var(--text-1)' }}>
                          {result.rsi}
                        </strong>
                      </div>
                      {result.liquidity_tag && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '流动性警告' : 'Liquidity Status'}</span>
                          <strong style={{ color: 'var(--red)' }}>{result.liquidity_tag}</strong>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Sector Synergy Card */}
                  <div style={{
                    background: 'var(--bg-card)',
                    border: '1px solid var(--border)',
                    borderRadius: '8px',
                    padding: '1rem'
                  }}>
                    <h4 style={{ margin: '0 0 0.8rem 0', fontSize: '0.85rem', color: 'var(--text-2)', borderBottom: '1px solid var(--border)', paddingBottom: '0.4rem' }}>
                      🛡️ {lang === 'zh' ? '板块与风控协同诊断' : 'Sector & Risk Constraints'}
                    </h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.8rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '匹配板块' : 'Matched Sector'}</span>
                        <strong style={{ color: 'var(--text-1)' }}>{result.sector}</strong>
                      </div>
                      
                      {result.sectorData ? (
                        <>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '板块今日均幅' : 'Sector Avg Change'}</span>
                            <strong style={{ color: result.sectorData.avg_chg_pct >= 0 ? 'var(--green)' : 'var(--red)' }}>
                              {result.sectorData.avg_chg_pct >= 0 ? '+' : ''}{result.sectorData.avg_chg_pct?.toFixed(2)}%
                            </strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '板块资金热度' : 'Sector Capital Heat'}</span>
                            <strong style={{ color: 'var(--orange)' }}>
                              {result.sectorData.heat_score?.toFixed(1)} / 100
                            </strong>
                          </div>
                        </>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontStyle: 'italic', margin: '0.2rem 0' }}>
                          {lang === 'zh' ? '暂未下载到此行业昨日的资金流数据' : 'Yesterday\'s fund flow stats for this sector are not cached'}
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '0.5rem', marginTop: '0.2rem' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '系统风控状态' : 'Global Threat Level'}</span>
                        <strong style={{
                          color: globalData?.macro?.trading_state === 'low_risk' ? 'var(--yellow)' :
                                 globalData?.macro?.trading_state?.includes('risk') ? 'var(--red)' : 'var(--green)'
                        }}>
                          {globalData?.macro?.trading_state?.toUpperCase() || 'ACTIVE'}
                        </strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: 'var(--text-3)' }}>{lang === 'zh' ? '信号过滤阀门' : 'Signal Valve Status'}</span>
                        <span style={{ color: 'var(--green)' }}>{lang === 'zh' ? '正常运行' : 'Running'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Score Calculation Logic Explanation */}
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '1.2rem',
                  fontSize: '0.8rem',
                  lineHeight: '1.6',
                  color: 'var(--text-2)'
                }}>
                  <h4 style={{ margin: '0 0 0.8rem 0', fontSize: '0.88rem', color: 'var(--text-1)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    🧮 {lang === 'zh' ? '量化计算与评分逻辑说明' : 'Quant Calculation & Score Methodology'}
                  </h4>
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                    gap: '1.2rem'
                  }}>
                    <div>
                      <h5 style={{ margin: '0 0 0.4rem 0', color: 'var(--cyan)', fontSize: '0.82rem' }}>
                        📈 {lang === 'zh' ? '技术指标与信号触发' : 'Technical Metrics & Signals'}
                      </h5>
                      <ul style={{ paddingLeft: '1.1rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <li>
                          <strong>{lang === 'zh' ? '量比 (Volume Ratio)' : 'Volume Ratio'}:</strong>{' '}
                          {lang === 'zh' 
                            ? '今日成交量 / 过去20日平均成交量(不含今天)。> 1.1-1.3 代表资金异动明显。'
                            : 'Today\'s Volume / 20-Day Avg Volume (excluding today). Ratios > 1.1-1.3 highlight abnormal capital flows.'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '相对强度 (RS Ratio)' : 'Relative Strength (RS)'}:</strong>{' '}
                          {lang === 'zh'
                            ? '(1 + 个股5日涨幅) / (1 + 大盘指数5日涨幅)。> 1.01 (风控期 1.03) 表示跑赢大盘。'
                            : '(1 + Stock 5d return) / (1 + Index 5d return). Ratios > 1.01 (1.03 in low-risk state) outperform the index (^AORD).'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '主升浪 (Momentum)' : 'Breakout Momentum'}:</strong>{' '}
                          {lang === 'zh'
                            ? '收盘价创21日新高，且均线多头排列 (MA5 > 10 > 20) 且有放量突破和强相对强度。'
                            : 'Close price breaks 21-day high, with bullish MA alignment (MA5 > 10 > 20) accompanied by volume spikes and strong RS.'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '潜伏区 (Accumulation)' : 'Accumulation Zone'}:</strong>{' '}
                          {lang === 'zh'
                            ? '价格近期低于MA20但高于60日底部支持线，且近5日有企稳抬高并伴随资金流入。'
                            : 'Price is recently below MA20 but stays above the 60-day floor, showing rising lows and volume inflows.'}
                        </li>
                      </ul>
                    </div>
                    <div>
                      <h5 style={{ margin: '0 0 0.4rem 0', color: 'var(--cyan)', fontSize: '0.82rem' }}>
                        🛡️ {lang === 'zh' ? '板块评分与风控系统' : 'Sector Scores & Risk Controls'}
                      </h5>
                      <ul style={{ paddingLeft: '1.1rem', margin: 0, display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                        <li>
                          <strong>{lang === 'zh' ? '板块热度分 (Sector Heat)' : 'Sector Heat Score'}:</strong>{' '}
                          {lang === 'zh'
                            ? '技术面基础分 + 相对大盘奖惩 + 宏观加成 + 新闻舆情分数 - 全球地缘政治及恐慌指数惩罚项。'
                            : 'Calculated as: Technical Base + RS Modifier + Macro Bonus + News Sentiment Bonus - Global Risk/Threat Penalties.'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '利空降级 (Signal Downgrade)' : 'Signal Downgrade'}:</strong>{' '}
                          {lang === 'zh'
                            ? '当个股或所属板块新闻舆情得分 < -0.15 且利空消息较新鲜时，强技术买入信号会自动降级为“观望”。'
                            : 'When stock or sector news sentiment drops below -0.15 with fresh negative alerts, buying signals are downgraded to "Watch".'}
                        </li>
                        <li>
                          <strong>{lang === 'zh' ? '风控轻仓 (Risk Light-position)' : 'Risk Light-position'}:</strong>{' '}
                          {lang === 'zh'
                            ? '系统根据全球恐慌得分 (Waneye Score < 30) 或地缘政治威胁，提高买入阈值并标记“轻仓”建议。'
                            : 'Depending on global panic indexes (Waneye Score < 30) or geopolitical threats, buy thresholds rise and trigger "Light-position" tags.'}
                        </li>
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Mini SVG K-Line and MAs Chart */}
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  padding: '1.2rem 1.2rem 0.8rem 1.2rem'
                }}>
                  <h4 style={{ margin: '0 0 1rem 0', fontSize: '0.85rem', color: 'var(--text-2)' }}>
                    📊 {lang === 'zh' ? '个股 30日 收盘走势与多周期均线系统' : 'Stock 30-Day Close & MA System'}
                  </h4>

                  {result.chart_history && result.chart_history.length > 0 ? (
                    (() => {
                      const chartData = result.chart_history;
                      const closes = chartData.map(d => d.close);
                      const minPrice = Math.min(...closes) * 0.98;
                      const maxPrice = Math.max(...closes) * 1.02;
                      const priceDiff = maxPrice - minPrice || 1;

                      const width = 600;
                      const height = 180;
                      const paddingLeft = 35;
                      const paddingRight = 10;
                      const paddingTop = 10;
                      const paddingBottom = 20;

                      const getX = (index) => paddingLeft + (index / (chartData.length - 1)) * (width - paddingLeft - paddingRight);
                      const getY = (price) => {
                        if (price === null || price === undefined) return null;
                        return paddingTop + ((maxPrice - price) / priceDiff) * (height - paddingTop - paddingBottom);
                      };

                      // Build SVG paths
                      const buildPath = (key, dataPoints) => {
                        let dStr = '';
                        let first = true;
                        for (let i = 0; i < dataPoints.length; i++) {
                          const yVal = getY(dataPoints[i][key]);
                          if (yVal !== null) {
                            const xVal = getX(i);
                            dStr += `${first ? 'M' : 'L'} ${xVal} ${yVal} `;
                            first = false;
                          }
                        }
                        return dStr;
                      };

                      const closePath = buildPath('close', chartData);
                      const ma5Path = buildPath('ma5', chartData);
                      const ma10Path = buildPath('ma10', chartData);
                      const ma20Path = buildPath('ma20', chartData);
                      const ma60Path = buildPath('ma60', chartData);

                      return (
                        <div>
                          <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', background: 'var(--chart-bg)', borderRadius: '6px' }}>
                            {/* Grid Y lines */}
                            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
                              const p = minPrice + ratio * (maxPrice - minPrice);
                              const y = getY(p);
                              return (
                                <g key={idx}>
                                  <line
                                    x1={paddingLeft}
                                    y1={y}
                                    x2={width - paddingRight}
                                    y2={y}
                                    stroke="var(--chart-grid)"
                                    strokeDasharray="3,3"
                                    strokeWidth="0.5"
                                  />
                                  <text
                                    x={paddingLeft - 5}
                                    y={y + 3}
                                    textAnchor="end"
                                    fill="var(--text-3)"
                                    fontSize="7"
                                  >
                                    ${p.toFixed(2)}
                                  </text>
                                </g>
                              );
                            })}

                            {/* Chart paths */}
                            {ma60Path && <path d={ma60Path} fill="none" stroke="#9b59b6" strokeWidth="1" strokeDasharray="2,2" title="MA60" />}
                            {ma20Path && <path d={ma20Path} fill="none" stroke="#e74c3c" strokeWidth="1" title="MA20" />}
                            {ma10Path && <path d={ma10Path} fill="none" stroke="#3498db" strokeWidth="1" title="MA10" />}
                            {ma5Path && <path d={ma5Path} fill="none" stroke="#f1c40f" strokeWidth="1" title="MA5" />}
                            {closePath && <path d={closePath} fill="none" stroke="var(--text-1, #fff)" strokeWidth="1.8" title="Close" />}

                            {/* Date X labels (first, middle, last) */}
                            {[0, Math.floor(chartData.length / 2), chartData.length - 1].map((idx) => {
                              const d = chartData[idx];
                              if (!d) return null;
                              return (
                                <text
                                  key={idx}
                                  x={getX(idx)}
                                  y={height - 5}
                                  textAnchor="middle"
                                  fill="var(--text-3)"
                                  fontSize="7"
                                >
                                  {d.date}
                                </text>
                              );
                            })}
                          </svg>

                          {/* Legend */}
                          <div style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'center',
                            gap: '0.8rem',
                            marginTop: '0.5rem',
                            fontSize: '0.7rem'
                          }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--text-1)' }}>
                              <span style={{ display: 'inline-block', width: '8px', height: '2px', backgroundColor: 'var(--text-1)' }} />
                              {lang === 'zh' ? '收盘价' : 'Close'}
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#f1c40f' }}>
                              <span style={{ display: 'inline-block', width: '8px', height: '2px', backgroundColor: '#f1c40f' }} />
                              MA5
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#3498db' }}>
                              <span style={{ display: 'inline-block', width: '8px', height: '2px', backgroundColor: '#3498db' }} />
                              MA10
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#e74c3c' }}>
                              <span style={{ display: 'inline-block', width: '8px', height: '2px', backgroundColor: '#e74c3c' }} />
                              MA20
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '3px', color: '#9b59b6' }}>
                              <span style={{ display: 'inline-block', width: '8px', height: '2px', strokeDasharray: '2,2', backgroundColor: '#9b59b6' }} />
                              MA60
                            </span>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <div style={{ color: 'var(--text-3)', fontSize: '0.78rem', textAlign: 'center', padding: '1rem' }}>
                      {lang === 'zh' ? '暂无走势图数据' : 'No chart trend data available'}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Loading spinner while switching */
              <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '3rem',
                gap: '1rem',
                width: '100%'
              }}>
                <div className="spinner" style={{
                  width: '40px',
                  height: '40px',
                  border: '4px solid var(--border)',
                  borderTopColor: 'var(--accent)',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite'
                }} />
                <div style={{ color: 'var(--text-2)', fontSize: '0.88rem', fontWeight: 500 }}>
                  {lang === 'zh' ? '正在切换量化分析模块...' : 'Switching analysis models...'}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
