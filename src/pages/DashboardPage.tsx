import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  BarChart2,
  RefreshCw,
  ArrowUpRight,
  Activity,
  Wallet,
  Upload,
  ChevronDown,
  ChevronUp,
  Calendar,
} from 'lucide-react';
import { CsvImportModal } from '../components/CsvImportModal';
import { usePortfolioStore } from '../store/portfolioStore';
import { useAuthStore } from '../store/authStore';
import {
  calcPortfolioSummary,
  formatCZK,
  formatPct,
  formatNumber,
  calcAssetTypeAllocation,
  calcAnnualReturns,
} from '../utils/calculations';
import type { YearReturn } from '../utils/calculations';
import { useEffect } from 'react';
import { StatCard } from '../components/ui/Card';
import { DonutChart } from '../components/charts/DonutChart';
import type { Position } from '../types';

const ASSET_ICON_COLORS: Record<string, string> = {
  Stock:  'bg-blue-500',
  ETF:    'bg-violet-500',
  Crypto: 'bg-amber-500',
};

const PositionRow: React.FC<{ pos: Position; totalValue: number }> = ({ pos, totalValue }) => {
  const navigate = useNavigate();
  const pnl = pos.unrealizedPnLCZK ?? 0;
  const pct = pos.unrealizedPnLPct ?? 0;
  const isPositive = pnl >= 0;
  const allocation = totalValue > 0 ? ((pos.currentValueCZK ?? 0) / totalValue) * 100 : 0;
  const iconColor = ASSET_ICON_COLORS[pos.assetType] ?? 'bg-gray-500';

  const badgeClass: Record<string, string> = {
    Stock:  'badge badge-blue',
    ETF:    'badge badge-purple',
    Crypto: 'badge badge-yellow',
  };

  return (
    <div
      onClick={() => navigate(`/stock/${encodeURIComponent(pos.symbol)}`)}
      className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 cursor-pointer transition-colors border-b border-gray-100 last:border-0"
    >
      {/* Icon */}
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${iconColor}`}>
        <span className="text-white text-xs font-bold">{pos.symbol.slice(0, 2).toUpperCase()}</span>
      </div>

      {/* Name */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-bold text-gray-900 text-sm">{pos.symbol}</span>
          <span className={badgeClass[pos.assetType] ?? 'badge'}>{pos.assetType}</span>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <div className="h-1 bg-gray-100 rounded-full overflow-hidden w-16">
            <div className="h-1 bg-indigo-500 rounded-full" style={{ width: `${Math.min(allocation, 100)}%` }} />
          </div>
          <span className="text-xs text-gray-400">{allocation.toFixed(1)}% · {formatNumber(pos.shares, 4)} ks</span>
        </div>
      </div>

      {/* Value */}
      <div className="text-right">
        <p className="text-sm font-semibold text-gray-900">
          {pos.currentValueCZK ? formatCZK(pos.currentValueCZK) : '—'}
        </p>
        <p className={`text-xs font-medium ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
          {isPositive ? '+' : ''}{formatCZK(pnl)}
        </p>
        <p className={`text-xs ${isPositive ? 'text-emerald-500' : 'text-red-400'}`}>
          {isPositive ? '+' : ''}{formatPct(pct)}
        </p>
      </div>
    </div>
  );
};

const AnnualReturnsCard: React.FC<{ data: YearReturn[]; loading: boolean }> = ({ data, loading }) => {
  const [expanded, setExpanded] = useState(false);

  const sorted = [...data].sort((a, b) => b.year - a.year);
  const visible = expanded ? sorted : sorted.slice(0, 3);
  const hasMore = sorted.length > 3;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 p-5">
      <div className="flex items-center gap-2 mb-4">
        <Calendar size={18} className="text-indigo-500" />
        <h2 className="section-title">Roční výkonnost</h2>
        {loading && <RefreshCw size={13} className="animate-spin text-gray-400 ml-1" />}
      </div>

      {loading && data.length === 0 ? (
        <div className="h-20 flex items-center justify-center text-gray-400 text-sm gap-2">
          <RefreshCw size={16} className="animate-spin" />
          Načítám historické ceny…
        </div>
      ) : data.length === 0 ? (
        <p className="text-sm text-gray-400">Žádná data.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {visible.map((yr) => {
              const isPos = yr.gainCZK >= 0;
              return (
                <div
                  key={yr.year}
                  className={`rounded-xl p-4 border ${
                    isPos
                      ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-100 dark:border-emerald-800'
                      : 'bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                      {yr.year}
                      {yr.isCurrentYear && (
                        <span className="ml-1.5 text-indigo-400 font-normal normal-case">• YTD</span>
                      )}
                    </span>
                    <span
                      className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        isPos
                          ? 'bg-emerald-100 dark:bg-emerald-800 text-emerald-700 dark:text-emerald-300'
                          : 'bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {isPos ? '+' : ''}{yr.pct.toFixed(2)} %
                    </span>
                  </div>
                  <p className={`text-xl font-bold ${isPos ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                    {isPos ? '+' : ''}{formatCZK(yr.gainCZK)}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">
                    Základ: {formatCZK(yr.vStart)}
                  </p>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <button
              onClick={() => setExpanded((e) => !e)}
              className="mt-3 w-full flex items-center justify-center gap-1.5 text-xs text-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 font-medium py-2 transition-colors"
            >
              {expanded
                ? <><ChevronUp size={14} /> Skrýt starší roky</>
                : <><ChevronDown size={14} /> Zobrazit všechny roky ({sorted.length})</>}
            </button>
          )}
        </>
      )}
    </div>
  );
};

export const DashboardPage: React.FC = () => {
  const { trades, dividends, prices, exchangeRates, lastPriceUpdate } =
    usePortfolioStore();
  const { user } = useAuthStore();
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [annualReturns, setAnnualReturns] = useState<YearReturn[]>([]);
  const [loadingReturns, setLoadingReturns] = useState(false);

  useEffect(() => {
    if (trades.length === 0) { setAnnualReturns([]); return; }
    let cancelled = false;
    setLoadingReturns(true);
    calcAnnualReturns(trades, dividends, prices, exchangeRates).then((result) => {
      if (!cancelled) { setAnnualReturns(result); setLoadingReturns(false); }
    });
    return () => { cancelled = true; };
  }, [trades.length, dividends.length, lastPriceUpdate]);

  const summary = calcPortfolioSummary(trades, dividends, prices, exchangeRates);
  const allocationData = calcAssetTypeAllocation(summary.positions);
  const isPositive = summary.unrealizedPnLCZK >= 0;
  const isRealizedPositive = summary.realizedPnLCZK >= 0;

  const topPositions = [...summary.positions]
    .filter((p) => p.shares > 0)
    .sort((a, b) => (b.currentValueCZK ?? 0) - (a.currentValueCZK ?? 0))
    .slice(0, 5);

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Dobré ráno';
    if (hour < 18) return 'Dobré odpoledne';
    return 'Dobrý večer';
  };

  // Empty state
  if (trades.length === 0) {
    return (
      <div className="fade-in flex flex-col items-center justify-center min-h-[70vh] text-center px-4">
        <CsvImportModal isOpen={showCsvModal} onClose={() => setShowCsvModal(false)} />
        <div className="w-20 h-20 bg-indigo-100 rounded-2xl flex items-center justify-center mb-6">
          <BarChart2 size={36} className="text-indigo-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Vítej ve FRONCO!</h2>
        <p className="text-gray-500 max-w-md mb-8 leading-relaxed">
          Zatím nemáš žádné obchody. Nahraj CSV export z Trading 212 nebo XTB a tvoje
          portfolio se automaticky zobrazí.
        </p>
        <button
          onClick={() => setShowCsvModal(true)}
          className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3 rounded-xl shadow-md transition-all"
        >
          <Upload size={18} /> Importovat CSV
        </button>
        <p className="text-xs text-gray-400 mt-4">
          Nebo přidej obchod ručně přes sekci <strong>Obchody</strong> v menu.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">
            {greeting()}, {user?.name?.split(' ')[0] ?? 'investore'}!
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">
            {lastPriceUpdate
              ? `Ceny aktualizovány ${new Date(lastPriceUpdate).toLocaleTimeString('cs-CZ', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}`
              : 'Klikněte na "Aktualizovat ceny" pro načtení aktuálních dat'}
          </p>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Hodnota portfolia"
          value={formatCZK(summary.totalValueCZK)}
          subtitle={`Investováno: ${formatCZK(summary.totalCostCZK)}`}
          icon={<Wallet size={20} />}
          color="blue"
        />
        <StatCard
          title="Nerealizovaný zisk/ztráta"
          value={formatCZK(summary.unrealizedPnLCZK)}
          trend={summary.unrealizedPnLPct}
          icon={isPositive ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
          color={isPositive ? 'green' : 'red'}
        />
        <StatCard
          title="Realizovaný zisk/ztráta"
          value={formatCZK(summary.realizedPnLCZK)}
          icon={<Activity size={20} />}
          color={isRealizedPositive ? 'green' : 'red'}
        />
        <StatCard
          title="Dividendy (hrubé)"
          value={formatCZK(summary.totalDividendsCZK)}
          subtitle={`Poplatky: ${formatCZK(summary.totalFeesCZK)}`}
          icon={<DollarSign size={20} />}
          color="default"
        />
      </div>

      {/* Second row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Celkový výnos"
          value={formatCZK(
            summary.unrealizedPnLCZK + summary.realizedPnLCZK + summary.totalDividendsCZK
          )}
          subtitle="Nerealizovaný + Realizovaný + Dividendy"
          icon={<BarChart2 size={20} />}
          color={
            summary.unrealizedPnLCZK + summary.realizedPnLCZK + summary.totalDividendsCZK >= 0
              ? 'green'
              : 'red'
          }
        />
        <StatCard
          title="Dopad kurzu"
          value={formatCZK(summary.currencyImpactCZK)}
          subtitle="Vliv změny kurzu od nákupu"
          icon={<RefreshCw size={20} />}
          color={summary.currencyImpactCZK >= 0 ? 'green' : 'red'}
        />
        <StatCard
          title="Počet pozic"
          value={String(summary.positions.filter((p) => p.shares > 0).length)}
          subtitle={`${trades.filter((t) => t.action === 'BUY').length} nákupů celkem`}
          icon={<ArrowUpRight size={20} />}
        />
      </div>

      {/* Charts + Positions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Allocation donut */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="section-title">Alokace aktiv</h2>
          </div>
          <DonutChart
            data={allocationData}
            height={220}
            showLegend={false}
          />
        </div>

        {/* Top positions list */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
            <h2 className="section-title">Největší pozice</h2>
            <span className="text-xs text-gray-400">{topPositions.length} aktiv</span>
          </div>
          {topPositions.length > 0 ? (
            topPositions.map((pos) => (
              <PositionRow key={pos.symbol} pos={pos} totalValue={summary.totalValueCZK} />
            ))
          ) : (
            <p className="text-center text-gray-400 py-8 text-sm">
              Žádné otevřené pozice. Přidejte první obchod!
            </p>
          )}
        </div>
      </div>

      {/* Annual returns */}
      <AnnualReturnsCard data={annualReturns} loading={loadingReturns} />

      {/* Exchange rates */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
        <h2 className="section-title mb-4">Aktuální kurzy</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: 'USD / CZK', value: exchangeRates.USD_CZK.toFixed(2) },
            { label: 'EUR / CZK', value: exchangeRates.EUR_CZK.toFixed(2) },
            {
              label: 'EUR / USD',
              value: (exchangeRates.EUR_CZK / exchangeRates.USD_CZK).toFixed(4),
            },
            {
              label: 'Aktualizováno',
              value: new Date(exchangeRates.updatedAt).toLocaleTimeString('cs-CZ', {
                hour: '2-digit',
                minute: '2-digit',
              }),
            },
          ].map(({ label, value }) => (
            <div key={label} className="text-center p-3 bg-gray-50 rounded-lg">
              <p className="text-xs text-gray-500 mb-1">{label}</p>
              <p className="font-bold text-gray-900">{value}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
