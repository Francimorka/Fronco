import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, RefreshCw, TrendingUp, TrendingDown } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  ReferenceLine,
  ReferenceDot,
} from 'recharts';
import { usePortfolioStore } from '../store/portfolioStore';
import {
  calcPortfolioSummary,
  formatCZK,
  formatPct,
  formatNumber,
  formatDate,
} from '../utils/calculations';
import { fetchHistoricalPrices } from '../services/priceService';

type Range = '5d' | '1mo' | '3mo' | '6mo' | '1y' | '5y';

const RANGES: { label: string; value: Range }[] = [
  { label: '1T', value: '5d' },
  { label: '1M', value: '1mo' },
  { label: '3M', value: '3mo' },
  { label: '6M', value: '6mo' },
  { label: '1R', value: '1y' },
  { label: '5R', value: '5y' },
];

export const StockDetailPage: React.FC = () => {
  const { symbol } = useParams<{ symbol: string }>();
  const navigate = useNavigate();
  const { trades, dividends, prices, exchangeRates } = usePortfolioStore();

  const [range, setRange] = useState<Range>('1y');
  const [chartData, setChartData] = useState<{ date: string; rawDate: string; price: number }[]>([]);
  const [loadingChart, setLoadingChart] = useState(true);
  const [hoveredDot, setHoveredDot] = useState<{ index: number; cx: number; cy: number } | null>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  const summary = calcPortfolioSummary(trades, dividends, prices, exchangeRates);
  const position = summary.positions.find((p) => p.symbol === symbol);
  const currentPrice = symbol ? prices[symbol] : undefined;
  const sampleTrade = trades.find((t) => t.symbol === symbol);

  useEffect(() => {
    if (!symbol) return;
    setLoadingChart(true);
    fetchHistoricalPrices(symbol, range, sampleTrade?.isin)
      .then((data) => {
        setChartData(data);
        setLoadingChart(false);
      })
      .catch(() => setLoadingChart(false));
  }, [symbol, range]);

  if (!position && !currentPrice) {
    return (
      <div className="text-center py-16 text-gray-400 fade-in">
        <p className="text-lg">Aktivum nenalezeno</p>
        <button
          onClick={() => navigate(-1)}
          className="mt-4 text-indigo-600 hover:underline text-sm"
        >
          ← Zpět
        </button>
      </div>
    );
  }

  const price = currentPrice?.price;
  const pnl = position?.unrealizedPnLCZK ?? 0;
  const pct = position?.unrealizedPnLPct ?? 0;
  const isPositive = pnl >= 0;

  const priceValues = chartData.map((d) => d.price);
  const minPrice = priceValues.length ? Math.min(...priceValues) * 0.98 : 0;
  const maxPrice = priceValues.length ? Math.max(...priceValues) * 1.02 : 100;

  const assetColors: Record<string, string> = {
    Stock: 'badge-blue',
    ETF: 'badge-purple',
    Crypto: 'badge-yellow',
  };

  const symbolTrades = trades
    .filter((t) => t.symbol === symbol)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Buy trade dots: find closest chart point, filter to chart date range using string comparison
  const chartStartDate = chartData.length > 0 ? chartData[0].rawDate : '';
  const chartEndDate = chartData.length > 0 ? chartData[chartData.length - 1].rawDate : '';

  const buyDots = symbolTrades
    .filter((t) => t.action === 'BUY')
    .map((t) => {
      if (!chartStartDate) return null;
      const tradeDate = t.date.slice(0, 10); // YYYY-MM-DD
      // String comparison works for ISO dates
      if (tradeDate < chartStartDate || tradeDate > chartEndDate) return null;
      // Find closest chart point by timestamp
      const tradeMs = new Date(tradeDate).getTime();
      let closest: { date: string; rawDate: string; price: number } | null = null;
      let minDiff = Infinity;
      for (const point of chartData) {
        const diff = Math.abs(new Date(point.rawDate).getTime() - tradeMs);
        if (diff < minDiff) { minDiff = diff; closest = point; }
      }
      return closest ? { ...closest, trade: t } : null;
    })
    .filter(Boolean) as { date: string; rawDate: string; price: number; trade: (typeof symbolTrades)[0] }[];

  // Convert avg buy price from CZK to the stock's native currency for the reference line
  const avgBuyPriceNative = (() => {
    if (!position) return null;
    const cur = currentPrice?.currency ?? 'USD';
    if (cur === 'CZK') return position.avgBuyPriceCZK;
    if (cur === 'EUR') return position.avgBuyPriceCZK / exchangeRates.EUR_CZK;
    return position.avgBuyPriceCZK / exchangeRates.USD_CZK;
  })();

  return (
    <div className="space-y-6 fade-in">
      {/* Back */}
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
      >
        <ArrowLeft size={16} />
        <span className="text-sm font-medium">Zpět</span>
      </button>

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-md">
            <span className="text-white text-lg font-bold">
              {symbol?.slice(0, 2).toUpperCase()}
            </span>
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                {position?.name ?? symbol}
              </h1>
              {position && (
                <span className={`badge ${assetColors[position.assetType] ?? 'badge-blue'}`}>
                  {position.assetType}
                </span>
              )}
            </div>
            <p className="text-gray-500 text-sm">
              {symbol} · {currentPrice?.currency ?? position?.currency ?? 'USD'}
            </p>
          </div>
        </div>

        <div className="text-right">
          {price != null && (
            <p className="text-3xl font-bold text-gray-900 dark:text-gray-100">
              {price.toFixed(2)}{' '}
              <span className="text-lg font-medium text-gray-400">
                {currentPrice?.currency}
              </span>
            </p>
          )}
          {position && (
            <p
              className={`text-sm font-medium flex items-center gap-1 justify-end mt-1 ${
                isPositive ? 'text-emerald-600' : 'text-red-500'
              }`}
            >
              {isPositive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {formatPct(Math.abs(pct))} ({formatCZK(pnl)})
            </p>
          )}
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-800 dark:text-gray-200">Vývoj ceny</h2>
          <div className="flex rounded-lg overflow-hidden border border-gray-200 text-sm">
            {RANGES.map((r) => (
              <button
                key={r.value}
                onClick={() => setRange(r.value)}
                className={`px-3 py-1.5 font-medium transition-colors ${
                  range === r.value
                    ? 'bg-indigo-600 text-white'
                    : 'text-gray-500 hover:bg-gray-50'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        {loadingChart ? (
          <div className="h-52 flex items-center justify-center text-gray-400 gap-2">
            <RefreshCw size={18} className="animate-spin" />
            <span className="text-sm">Načítání grafu…</span>
          </div>
        ) : chartData.length > 0 ? (
          <div ref={chartContainerRef} style={{ position: 'relative' }}>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={chartData} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
              <defs>
                <linearGradient id="priceGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(156,163,175,0.2)" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10, fill: '#9ca3af' }}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                domain={[minPrice, maxPrice]}
                tick={{ fontSize: 10, fill: '#9ca3af' }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => v.toFixed(0)}
                width={48}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: 8,
                  border: '1px solid #e5e7eb',
                  fontSize: 12,
                  boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                }}
                formatter={(value: number) => [
                  `${value.toFixed(2)} ${currentPrice?.currency ?? 'USD'}`,
                  'Cena',
                ]}
              />
              <Area
                type="monotone"
                dataKey="price"
                stroke="#4f46e5"
                strokeWidth={2}
                fill="url(#priceGrad)"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: '#4f46e5' }}
              />
              {avgBuyPriceNative != null && (
                <ReferenceLine
                  y={avgBuyPriceNative}
                  stroke="#f59e0b"
                  strokeDasharray="5 3"
                  strokeWidth={1.5}
                  label={{
                    value: `Prům. ${avgBuyPriceNative.toFixed(2)}`,
                    position: 'insideTopRight',
                    fontSize: 10,
                    fill: '#f59e0b',
                  }}
                />
              )}
              {buyDots.map((dot, i) => (
                <ReferenceDot
                  key={i}
                  x={dot.date}
                  y={dot.price}
                  r={hoveredDot?.index === i ? 7 : 5}
                  fill="#10b981"
                  stroke="#fff"
                  strokeWidth={2}
                  shape={(props: any) => {
                    const { cx, cy } = props;
                    return (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={hoveredDot?.index === i ? 7 : 5}
                        fill="#10b981"
                        stroke="#fff"
                        strokeWidth={2}
                        style={{ cursor: 'pointer' }}
                        onMouseEnter={() => setHoveredDot({ index: i, cx, cy })}
                        onMouseLeave={() => setHoveredDot(null)}
                      />
                    );
                  }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
          {hoveredDot && buyDots[hoveredDot.index] && (() => {
            const dot = buyDots[hoveredDot.index];
            const containerW = chartContainerRef.current?.offsetWidth ?? 600;
            const tipW = 180;
            const left = hoveredDot.cx + tipW + 20 > containerW
              ? hoveredDot.cx - tipW - 10
              : hoveredDot.cx + 12;
            return (
              <div
                style={{
                  position: 'absolute',
                  left,
                  top: hoveredDot.cy - 28,
                  pointerEvents: 'none',
                  zIndex: 50,
                }}
              >
                <div className="bg-gray-900 text-white rounded-lg px-3 py-2 shadow-xl text-xs whitespace-nowrap border border-gray-700">
                  <p className="text-emerald-400 font-semibold mb-0.5">
                    Nákup: {dot.trade.pricePerShare.toFixed(2)} {dot.trade.currency}
                  </p>
                  <p className="text-gray-300">
                    Množství: {formatNumber(dot.trade.shares, 4)} ks
                  </p>
                  <p className="text-gray-500">
                    {dot.trade.date.slice(0, 10)}
                  </p>
                </div>
              </div>
            );
          })()}
          </div>
        ) : (
          <div className="h-52 flex items-center justify-center text-gray-400 text-sm">
            Data grafu nejsou dostupná pro tento symbol
          </div>
        )}
      </div>

      {/* Metrics */}
      {position && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Kusů', value: formatNumber(position.shares, 4) },
              {
                label: 'Prům. nákupní cena',
                value: `${formatCZK(position.avgBuyPriceCZK)} CZK`,
              },
              { label: 'Investováno', value: formatCZK(position.totalCostCZK) },
              {
                label: 'Aktuální hodnota',
                value: position.currentValueCZK
                  ? formatCZK(position.currentValueCZK)
                  : '—',
              },
            ].map(({ label, value }) => (
              <div
                key={label}
                className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm p-4"
              >
                <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wide">{label}</p>
                <p className="font-bold text-gray-900 dark:text-gray-100 mt-1 text-sm">{value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              className={`rounded-xl border p-4 ${
                pnl >= 0 ? 'bg-emerald-50 border-emerald-100' : 'bg-red-50 border-red-100'
              }`}
            >
              <p className="text-xs text-gray-500 uppercase tracking-wide">
                Nerealizovaný P&L
              </p>
              <p
                className={`text-xl font-bold mt-1 ${
                  pnl >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {formatCZK(pnl)}
              </p>
              <p className={`text-sm mt-0.5 ${pnl >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                {formatPct(pct)}
              </p>
            </div>

            <div
              className={`rounded-xl border p-4 ${
                position.realizedPnLCZK >= 0
                  ? 'bg-blue-50 border-blue-100'
                  : 'bg-red-50 border-red-100'
              }`}
            >
              <p className="text-xs text-gray-500 uppercase tracking-wide">Realizovaný P&L</p>
              <p
                className={`text-xl font-bold mt-1 ${
                  position.realizedPnLCZK >= 0 ? 'text-blue-700' : 'text-red-600'
                }`}
              >
                {formatCZK(position.realizedPnLCZK)}
              </p>
            </div>

            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wide">Dividendy</p>
              <p className="text-xl font-bold mt-1 text-indigo-700">
                {formatCZK(position.dividendsCZK)}
              </p>
            </div>
          </div>
        </>
      )}

      {/* Trade history */}
      {symbolTrades.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 dark:border-gray-700">
            <h2 className="font-semibold text-gray-800 dark:text-gray-200">Historie obchodů</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
                <tr>
                  <th className="table-header">Datum</th>
                  <th className="table-header">Akce</th>
                  <th className="table-header">Kusů</th>
                  <th className="table-header">Cena</th>
                  <th className="table-header">Celkem CZK</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {symbolTrades.map((trade) => (
                  <tr key={trade.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="table-cell text-gray-600">{formatDate(trade.date)}</td>
                    <td className="table-cell">
                      <span
                        className={`badge ${
                          trade.action === 'BUY' ? 'badge-green' : 'badge-red'
                        }`}
                      >
                        {trade.action === 'BUY' ? 'Nákup' : 'Prodej'}
                      </span>
                    </td>
                    <td className="table-cell">{formatNumber(trade.shares, 4)}</td>
                    <td className="table-cell">
                      {trade.pricePerShare.toFixed(2)} {trade.currency}
                    </td>
                    <td className="table-cell font-medium">{formatCZK(trade.totalCZK)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
