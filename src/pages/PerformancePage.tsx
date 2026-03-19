import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TrendingUp, Search, ChevronRight } from 'lucide-react';
import { usePortfolioStore } from '../store/portfolioStore';
import {
  calcPortfolioSummary,
  formatCZK,
  formatPct,
  formatNumber,
} from '../utils/calculations';
import { Card } from '../components/ui/Card';
import type { Position } from '../types';

type SortKey = 'name' | 'value' | 'pnl' | 'pct' | 'cost';
type SortDir = 'asc' | 'desc';

const ASSET_COLORS: Record<string, { bg: string; text: string }> = {
  Stock: { bg: 'bg-blue-500', text: 'text-white' },
  ETF:   { bg: 'bg-violet-500', text: 'text-white' },
  Crypto:{ bg: 'bg-amber-500', text: 'text-white' },
};

const AssetBadge: React.FC<{ type: string }> = ({ type }) => {
  const badgeClass: Record<string, string> = {
    Stock:  'badge badge-blue',
    ETF:    'badge badge-purple',
    Crypto: 'badge badge-yellow',
  };
  return <span className={badgeClass[type] ?? 'badge'}>{type}</span>;
};

// ─── Position Row (new clean list design) ────────────────────────────────────

const PositionRow: React.FC<{ pos: Position; totalValue: number }> = ({ pos, totalValue }) => {
  const navigate = useNavigate();
  const pnl = pos.unrealizedPnLCZK ?? 0;
  const pct = pos.unrealizedPnLPct ?? 0;
  const isPositive = pnl >= 0;
  const allocation = totalValue > 0 ? ((pos.currentValueCZK ?? 0) / totalValue) * 100 : 0;
  const color = ASSET_COLORS[pos.assetType] ?? { bg: 'bg-gray-500', text: 'text-white' };

  return (
    <div
      onClick={() => navigate(`/stock/${encodeURIComponent(pos.symbol)}`)}
      className="flex items-center gap-4 px-5 py-4 hover:bg-gray-50 cursor-pointer transition-colors border-b border-gray-100 last:border-0"
    >
      {/* Icon */}
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${color.bg} ${color.text}`}
      >
        <span className="text-sm font-bold">{pos.symbol.slice(0, 2).toUpperCase()}</span>
      </div>

      {/* Name + allocation bar */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-bold text-gray-900 text-sm">{pos.symbol}</span>
          <AssetBadge type={pos.assetType} />
        </div>
        <p className="text-xs text-gray-500 truncate mt-0.5">{pos.name}</p>
        <div className="flex items-center gap-2 mt-1.5">
          <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden max-w-[80px]">
            <div
              className="h-1 bg-indigo-500 rounded-full"
              style={{ width: `${Math.min(allocation, 100)}%` }}
            />
          </div>
          <span className="text-xs text-gray-400">{allocation.toFixed(1)}%</span>
          <span className="text-xs text-gray-400">· {formatNumber(pos.shares, 4)} ks</span>
        </div>
      </div>

      {/* Invested (hidden on small screens) */}
      <div className="hidden md:block text-right min-w-[90px]">
        <p className="text-xs text-gray-400 mb-0.5">Investováno</p>
        <p className="text-sm font-medium text-gray-700">{formatCZK(pos.totalCostCZK)}</p>
        <p className="text-xs text-gray-400">{formatCZK(pos.avgBuyPriceCZK)} / ks</p>
      </div>

      {/* Current value */}
      <div className="text-right min-w-[90px]">
        <p className="text-xs text-gray-400 mb-0.5">Hodnota</p>
        <p className="text-sm font-semibold text-gray-900">
          {pos.currentValueCZK ? formatCZK(pos.currentValueCZK) : '—'}
        </p>
        <p className={`text-xs font-medium ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
          {isPositive ? '+' : ''}{formatPct(pct)}
        </p>
      </div>

      {/* P&L */}
      <div className="text-right min-w-[80px] hidden sm:block">
        <p className="text-xs text-gray-400 mb-0.5">P&L</p>
        <p className={`text-sm font-bold ${isPositive ? 'text-emerald-600' : 'text-red-500'}`}>
          {isPositive ? '+' : ''}{formatCZK(pnl)}
        </p>
        {pos.realizedPnLCZK !== 0 && (
          <p className="text-xs text-gray-400">
            R: {formatCZK(pos.realizedPnLCZK)}
          </p>
        )}
      </div>

      <ChevronRight size={14} className="text-gray-300 flex-shrink-0" />
    </div>
  );
};

// ─── Table row (sortable table view) ─────────────────────────────────────────

const TableRow: React.FC<{ pos: Position }> = ({ pos }) => {
  const navigate = useNavigate();
  const pnl = pos.unrealizedPnLCZK ?? 0;
  const pct = pos.unrealizedPnLPct ?? 0;
  const color = ASSET_COLORS[pos.assetType] ?? { bg: 'bg-gray-500', text: 'text-white' };

  return (
    <tr
      className="hover:bg-gray-50 cursor-pointer border-b border-gray-50 last:border-0"
      onClick={() => navigate(`/stock/${encodeURIComponent(pos.symbol)}`)}
    >
      <td className="table-cell">
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${color.bg} ${color.text}`}>
            <span className="text-xs font-bold">{pos.symbol.slice(0, 2)}</span>
          </div>
          <div>
            <p className="font-semibold text-gray-900 text-sm">{pos.symbol}</p>
            <p className="text-xs text-gray-400 truncate max-w-[120px]">{pos.name}</p>
          </div>
        </div>
      </td>
      <td className="table-cell hidden sm:table-cell">
        <AssetBadge type={pos.assetType} />
      </td>
      <td className="table-cell text-right font-medium">
        {formatCZK(pos.totalCostCZK)}
      </td>
      <td className="table-cell text-right font-medium">
        {pos.currentValueCZK ? formatCZK(pos.currentValueCZK) : '—'}
      </td>
      <td className="table-cell text-right">
        <span className={`font-bold ${pnl >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
          {pnl >= 0 ? '+' : ''}{formatCZK(pnl)}
        </span>
      </td>
      <td className="table-cell text-right">
        <span className={`font-medium ${pct >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
          {pct >= 0 ? '+' : ''}{formatPct(pct)}
        </span>
      </td>
    </tr>
  );
};

// ─── Main page ────────────────────────────────────────────────────────────────

export const PerformancePage: React.FC = () => {
  const navigate = useNavigate();
  void navigate; // used inside child components
  const { trades, dividends, prices, exchangeRates } = usePortfolioStore();
  const summary = calcPortfolioSummary(trades, dividends, prices, exchangeRates);

  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('value');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [view, setView] = useState<'list' | 'table'>('list');

  const displayed = summary.positions.filter((p) => p.shares > 0);

  const filtered = displayed.filter(
    (p) =>
      p.symbol.toLowerCase().includes(search.toLowerCase()) ||
      p.name.toLowerCase().includes(search.toLowerCase())
  );

  const sorted = [...filtered].sort((a, b) => {
    let aVal = 0;
    let bVal = 0;
    switch (sortKey) {
      case 'name':
        return sortDir === 'asc'
          ? a.symbol.localeCompare(b.symbol)
          : b.symbol.localeCompare(a.symbol);
      case 'value':
        aVal = a.currentValueCZK ?? 0;
        bVal = b.currentValueCZK ?? 0;
        break;
      case 'pnl':
        aVal = a.unrealizedPnLCZK ?? 0;
        bVal = b.unrealizedPnLCZK ?? 0;
        break;
      case 'pct':
        aVal = a.unrealizedPnLPct ?? 0;
        bVal = b.unrealizedPnLPct ?? 0;
        break;
      case 'cost':
        aVal = a.totalCostCZK;
        bVal = b.totalCostCZK;
        break;
    }
    return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
  });

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
  };

  const totalValue = summary.totalValueCZK;
  const totalPnL =
    summary.unrealizedPnLCZK + summary.realizedPnLCZK + summary.totalDividendsCZK;

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title">Výkonnost</h1>
        <p className="text-gray-500 text-sm mt-1">Přehled výkonnosti všech vašich aktiv</p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Nerealizovaný P&L', value: formatCZK(summary.unrealizedPnLCZK), positive: summary.unrealizedPnLCZK >= 0 },
          { label: 'Realizovaný P&L',   value: formatCZK(summary.realizedPnLCZK),   positive: summary.realizedPnLCZK >= 0 },
          { label: 'Dividendy',          value: formatCZK(summary.totalDividendsCZK), positive: true },
          { label: 'Celkem',             value: formatCZK(totalPnL),                  positive: totalPnL >= 0 },
        ].map(({ label, value, positive }) => (
          <Card key={label}>
            <p className="text-xs text-gray-500 uppercase tracking-wider">{label}</p>
            <p className={`text-xl font-bold mt-1 ${positive ? 'text-emerald-600' : 'text-red-500'}`}>
              {value}
            </p>
          </Card>
        ))}
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className="input-field pl-9"
            placeholder="Hledat symbol nebo název..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex rounded-lg overflow-hidden border border-gray-200 text-sm">
          {(['list', 'table'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`px-3 py-2 font-medium transition-colors ${
                view === v ? 'bg-indigo-600 text-white' : 'text-gray-500 hover:bg-gray-50'
              }`}
            >
              {v === 'list' ? 'Seznam' : 'Tabulka'}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {sorted.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <TrendingUp size={40} className="mx-auto mb-3 opacity-30" />
          <p>Žádné pozice</p>
        </div>
      ) : view === 'list' ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {/* List header */}
          <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-600">
              {sorted.length} {sorted.length === 1 ? 'pozice' : sorted.length < 5 ? 'pozice' : 'pozic'}
            </p>
            <div className="flex gap-2">
              {(['value', 'pnl', 'pct', 'cost'] as SortKey[]).map((key) => {
                const labels: Record<string, string> = { value: 'Hodnota', pnl: 'P&L', pct: '%', cost: 'Invest.' };
                return (
                  <button
                    key={key}
                    onClick={() => handleSort(key)}
                    className={`text-xs px-2 py-1 rounded-md font-medium transition-colors ${
                      sortKey === key
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {labels[key]}{sortKey === key ? (sortDir === 'desc' ? ' ↓' : ' ↑') : ''}
                  </button>
                );
              })}
            </div>
          </div>
          {sorted.map((pos) => (
            <PositionRow key={pos.symbol} pos={pos} totalValue={totalValue} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th
                    className="table-header cursor-pointer hover:text-gray-700 select-none"
                    onClick={() => handleSort('name')}
                  >
                    Aktivum {sortKey === 'name' ? (sortDir === 'desc' ? '↓' : '↑') : ''}
                  </th>
                  <th className="table-header hidden sm:table-cell">Typ</th>
                  {(['cost', 'value', 'pnl', 'pct'] as SortKey[]).map((key) => {
                    const labels: Record<string, string> = {
                      cost: 'Investováno', value: 'Aktuální hodnota',
                      pnl: 'Nerealizovaný P&L', pct: '% změna',
                    };
                    return (
                      <th
                        key={key}
                        className="table-header text-right cursor-pointer hover:text-gray-700 select-none"
                        onClick={() => handleSort(key)}
                      >
                        {labels[key]}{sortKey === key ? (sortDir === 'desc' ? ' ↓' : ' ↑') : ''}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {sorted.map((pos) => (
                  <TableRow key={pos.symbol} pos={pos} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
