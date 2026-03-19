import React, { useState } from 'react';
import {
  Plus,
  Upload,
  Trash2,
  Edit2,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { usePortfolioStore } from '../store/portfolioStore';
import { formatCZK, formatDate, formatNumber } from '../utils/calculations';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { AddTradeModal } from '../components/AddTradeModal';
import { CsvImportModal } from '../components/CsvImportModal';
import type { Trade, AssetType, TradeAction } from '../types';

const SOURCE_LABELS: Record<string, string> = {
  manual: 'Ručně',
  trading212: 'T212',
  xtb: 'XTB',
  csv: 'CSV',
};

export const TradesPage: React.FC = () => {
  const { trades, deleteTrade } = usePortfolioStore();

  const [showAddModal, setShowAddModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [editTrade, setEditTrade] = useState<Trade | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<TradeAction | 'ALL'>('ALL');
  const [assetFilter, setAssetFilter] = useState<AssetType | 'ALL'>('ALL');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const filtered = trades
    .filter((t) => {
      const matchSearch =
        t.symbol.toLowerCase().includes(search.toLowerCase()) ||
        t.name.toLowerCase().includes(search.toLowerCase());
      const matchAction = actionFilter === 'ALL' || t.action === actionFilter;
      const matchAsset = assetFilter === 'ALL' || t.assetType === assetFilter;
      return matchSearch && matchAction && matchAsset;
    })
    .sort((a, b) => {
      const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
      return sortDir === 'desc' ? -diff : diff;
    });

  const totalBought = trades
    .filter((t) => t.action === 'BUY')
    .reduce((s, t) => s + t.totalCZK, 0);
  const totalSold = trades
    .filter((t) => t.action === 'SELL')
    .reduce((s, t) => s + t.totalCZK, 0);
  const totalFees = trades.reduce((s, t) => s + t.fee, 0);

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Obchody</h1>
          <p className="text-gray-500 text-sm mt-1">
            {trades.length} obchodů celkem
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="md"
            icon={<Upload size={16} />}
            onClick={() => setShowCsvModal(true)}
          >
            Import CSV
          </Button>
          <Button
            variant="primary"
            size="md"
            icon={<Plus size={16} />}
            onClick={() => { setEditTrade(null); setShowAddModal(true); }}
          >
            Přidat obchod
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wider">Celkem nakoupeno</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{formatCZK(totalBought)}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {trades.filter((t) => t.action === 'BUY').length} obchodů
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wider">Celkem prodáno</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{formatCZK(totalSold)}</p>
          <p className="text-xs text-gray-400 mt-0.5">
            {trades.filter((t) => t.action === 'SELL').length} obchodů
          </p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-xs text-gray-500 uppercase tracking-wider">Celkem poplatků</p>
          <p className="text-xl font-bold text-red-500 mt-1">{formatCZK(totalFees)}</p>
          <p className="text-xs text-gray-400 mt-0.5">všechny obchody</p>
        </div>
      </div>

      {/* Filters */}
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
          {(['ALL', 'BUY', 'SELL'] as const).map((a) => (
            <button
              key={a}
              onClick={() => setActionFilter(a)}
              className={`px-3 py-2 font-medium transition-colors ${
                actionFilter === a
                  ? 'bg-indigo-600 text-white'
                  : 'text-gray-500 hover:bg-gray-50'
              }`}
            >
              {a === 'ALL' ? 'Vše' : a === 'BUY' ? 'Nákupy' : 'Prodeje'}
            </button>
          ))}
        </div>

        <select
          className="input-field w-auto"
          value={assetFilter}
          onChange={(e) => setAssetFilter(e.target.value as AssetType | 'ALL')}
        >
          <option value="ALL">Všechny typy</option>
          <option value="Stock">Stock</option>
          <option value="ETF">ETF</option>
          <option value="Crypto">Crypto</option>
        </select>

        <button
          onClick={() => setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))}
          className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-500 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
        >
          <Filter size={14} />
          {sortDir === 'desc' ? 'Nejnovější' : 'Nejstarší'}
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                <th className="table-header">Typ</th>
                <th className="table-header">Datum</th>
                <th className="table-header">Symbol</th>
                <th className="table-header text-right">Kusů</th>
                <th className="table-header text-right">Cena / ks</th>
                <th className="table-header text-right">Celkem (CZK)</th>
                <th className="table-header text-right hidden md:table-cell">Kurz</th>
                <th className="table-header hidden lg:table-cell">Typ aktiva</th>
                <th className="table-header hidden lg:table-cell">Zdroj</th>
                <th className="table-header"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.length > 0 ? (
                filtered.map((trade) => (
                  <tr key={trade.id} className="hover:bg-gray-50 transition-colors">
                    <td className="table-cell">
                      <div className="flex items-center gap-1.5">
                        {trade.action === 'BUY' ? (
                          <ArrowUpRight size={16} className="text-emerald-600" />
                        ) : (
                          <ArrowDownRight size={16} className="text-red-500" />
                        )}
                        <span
                          className={`text-xs font-semibold ${
                            trade.action === 'BUY' ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {trade.action === 'BUY' ? 'Nákup' : 'Prodej'}
                        </span>
                      </div>
                    </td>
                    <td className="table-cell text-gray-500 text-xs whitespace-nowrap">
                      {formatDate(trade.date)}
                    </td>
                    <td className="table-cell">
                      <p className="font-semibold text-gray-900">{trade.symbol}</p>
                      <p className="text-xs text-gray-400 truncate max-w-[120px]">
                        {trade.name}
                      </p>
                    </td>
                    <td className="table-cell text-right font-medium">
                      {formatNumber(trade.shares, 4)}
                    </td>
                    <td className="table-cell text-right">
                      {formatNumber(trade.pricePerShare, 2)} {trade.currency}
                    </td>
                    <td className="table-cell text-right font-semibold">
                      {formatCZK(trade.totalCZK)}
                    </td>
                    <td className="table-cell text-right text-gray-500 hidden md:table-cell">
                      {trade.exchangeRate.toFixed(2)}
                    </td>
                    <td className="table-cell hidden lg:table-cell">
                      <span
                        className={`badge ${
                          trade.assetType === 'Stock'
                            ? 'badge-blue'
                            : trade.assetType === 'ETF'
                            ? 'badge-purple'
                            : 'badge-yellow'
                        }`}
                      >
                        {trade.assetType}
                      </span>
                    </td>
                    <td className="table-cell hidden lg:table-cell">
                      <span className="text-xs text-gray-400">
                        {SOURCE_LABELS[trade.source ?? 'manual'] ?? trade.source}
                      </span>
                    </td>
                    <td className="table-cell">
                      <div className="flex items-center gap-1">
                        <button
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          onClick={() => {
                            setEditTrade(trade);
                            setShowAddModal(true);
                          }}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                          onClick={() => setConfirmDelete(trade.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={10}
                    className="table-cell text-center text-gray-400 py-12"
                  >
                    <ArrowUpRight size={36} className="mx-auto mb-3 opacity-30" />
                    <p>Žádné obchody</p>
                    <p className="text-xs mt-1">
                      Přidejte první obchod ručně nebo importujte CSV.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <div className="px-4 py-3 border-t border-gray-50 text-xs text-gray-400">
            Zobrazeno {filtered.length} z {trades.length} obchodů
          </div>
        )}
      </div>

      {/* Modals */}
      <AddTradeModal
        isOpen={showAddModal}
        onClose={() => { setShowAddModal(false); setEditTrade(null); }}
        editTrade={editTrade}
      />

      <CsvImportModal isOpen={showCsvModal} onClose={() => setShowCsvModal(false)} />

      <Modal
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Smazat obchod"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Zrušit
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                deleteTrade(confirmDelete!);
                setConfirmDelete(null);
              }}
            >
              Smazat
            </Button>
          </>
        }
      >
        <p className="text-gray-600">
          Opravdu chcete smazat tento obchod? Tato akce je nevratná.
        </p>
      </Modal>
    </div>
  );
};
