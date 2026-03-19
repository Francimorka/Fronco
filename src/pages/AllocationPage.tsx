import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PieChart, ChevronRight } from 'lucide-react';
import { usePortfolioStore } from '../store/portfolioStore';
import {
  calcPortfolioSummary,
  calcAssetTypeAllocation,
  calcCurrencyAllocation,
  calcRegionAllocation,
  formatCZK,
} from '../utils/calculations';
import { DonutChart } from '../components/charts/DonutChart';
import { Card } from '../components/ui/Card';
import type { Position } from '../types';

// ─── Position list (Performance-style) ────────────────────────────────────────

const ASSET_ICON_COLORS: Record<string, string> = {
  Stock:  'bg-blue-500',
  ETF:    'bg-violet-500',
  Crypto: 'bg-amber-500',
};

const ASSET_BAR_COLORS: Record<string, string> = {
  Stock:  '#3b82f6',
  ETF:    '#8b5cf6',
  Crypto: '#f59e0b',
};

const BADGE_CLASS: Record<string, string> = {
  Stock:  'badge badge-blue',
  ETF:    'badge badge-purple',
  Crypto: 'badge badge-yellow',
};

const PositionBreakdown: React.FC<{ positions: Position[]; totalValue: number }> = ({
  positions,
  totalValue,
}) => {
  const navigate = useNavigate();
  const open = positions
    .filter((p) => p.shares > 0 && (p.currentValueCZK ?? 0) > 0)
    .sort((a, b) => (b.currentValueCZK ?? 0) - (a.currentValueCZK ?? 0));

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <h2 className="section-title">Detailní rozložení</h2>
        <span className="text-xs text-gray-400">{open.length} aktiv</span>
      </div>

      {open.map((pos) => {
        const val = pos.currentValueCZK ?? 0;
        const pct = totalValue > 0 ? (val / totalValue) * 100 : 0;
        const iconColor = ASSET_ICON_COLORS[pos.assetType] ?? 'bg-gray-500';
        const barColor = ASSET_BAR_COLORS[pos.assetType] ?? '#6b7280';

        return (
          <div
            key={pos.symbol}
            onClick={() => navigate(`/stock/${encodeURIComponent(pos.symbol)}`)}
            className="flex items-center gap-4 px-5 py-3.5 hover:bg-gray-50 cursor-pointer transition-colors border-b border-gray-100 last:border-0"
          >
            {/* Icon */}
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${iconColor}`}>
              <span className="text-white text-xs font-bold">
                {pos.symbol.slice(0, 1).toUpperCase()}
              </span>
            </div>

            {/* Name + bar */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-gray-900 text-sm">{pos.symbol}</span>
                <span className={BADGE_CLASS[pos.assetType] ?? 'badge'}>{pos.assetType}</span>
              </div>
              <div className="flex items-center gap-2 mt-1.5">
                <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden max-w-[120px]">
                  <div
                    className="h-1 rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(pct * 3, 100)}%`, backgroundColor: barColor }}
                  />
                </div>
                <span className="text-xs text-gray-400">{pct.toFixed(1)} %</span>
              </div>
            </div>

            {/* Value */}
            <div className="text-right">
              <p className="text-sm font-semibold text-gray-900">{formatCZK(val)}</p>
              <p className="text-xs text-gray-400">investováno {formatCZK(pos.totalCostCZK)}</p>
            </div>

            <ChevronRight size={14} className="text-gray-300 flex-shrink-0" />
          </div>
        );
      })}
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export const AllocationPage: React.FC = () => {
  const { trades, dividends, prices, exchangeRates } = usePortfolioStore();
  const summary = calcPortfolioSummary(trades, dividends, prices, exchangeRates);

  const assetAlloc    = calcAssetTypeAllocation(summary.positions);
  const currencyAlloc = calcCurrencyAllocation(summary.positions);
  const regionAlloc   = calcRegionAllocation(summary.positions);
  const totalValue    = summary.totalValueCZK;

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div>
        <h1 className="page-title">Alokace</h1>
        <p className="text-gray-500 text-sm mt-1">
          Rozložení portfolia podle typu, měny a regionu
        </p>
      </div>

      {/* Portfolio value */}
      <div className="bg-gradient-to-r from-indigo-600 to-blue-600 rounded-2xl p-6 text-white">
        <p className="text-indigo-200 text-sm font-medium">Celková hodnota portfolia</p>
        <p className="text-4xl font-bold mt-1">{formatCZK(totalValue)}</p>
        <p className="text-indigo-200 text-sm mt-2">
          {summary.positions.filter((p) => p.shares > 0).length} otevřených pozic
        </p>
      </div>

      {/* 3 donuts (each card has built-in legend) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <DonutChart data={assetAlloc}    title="Typ aktiva" height={200} showLegend={false} />
        </Card>
        <Card>
          <DonutChart data={currencyAlloc} title="Měna"       height={200} showLegend={false} />
        </Card>
        <Card>
          <DonutChart data={regionAlloc}   title="Region"     height={200} showLegend={false} />
        </Card>
      </div>

      {/* Position breakdown (Performance-style list) */}
      <PositionBreakdown positions={summary.positions} totalValue={totalValue} />

      {/* Empty state */}
      {summary.positions.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <PieChart size={40} className="mx-auto mb-3 opacity-30" />
          <p>Žádná aktiva k zobrazení</p>
        </div>
      )}
    </div>
  );
};
