import React, { useState } from 'react';
import { DollarSign, Calendar, TrendingUp, Trash2, Plus } from 'lucide-react';
import { usePortfolioStore } from '../store/portfolioStore';
import {
  calcMonthlyDividends,
  formatCZK,
  formatDate,
  formatNumber,
} from '../utils/calculations';
import { BarChart } from '../components/charts/BarChart';
import { Card, StatCard } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import type { Currency } from '../types';

// ─── Add Dividend Modal ────────────────────────────────────────────────────────

interface AddDividendModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const AddDividendModal: React.FC<AddDividendModalProps> = ({ isOpen, onClose }) => {
  const { addDividend, exchangeRates } = usePortfolioStore();
  const [form, setForm] = useState({
    symbol: '',
    name: '',
    amount: '',
    currency: 'USD' as Currency,
    exchangeRate: exchangeRates.USD_CZK.toFixed(2),
    withholdingTax: '',
    date: new Date().toISOString().slice(0, 10),
    isin: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    if (name === 'currency') {
      const rate =
        value === 'EUR'
          ? exchangeRates.EUR_CZK.toFixed(2)
          : value === 'CZK'
          ? '1'
          : exchangeRates.USD_CZK.toFixed(2);
      setForm((p) => ({ ...p, currency: value as Currency, exchangeRate: rate }));
    } else {
      setForm((p) => ({ ...p, [name]: value }));
    }
  };

  const handleSubmit = () => {
    const amount = parseFloat(form.amount) || 0;
    const exchangeRate = parseFloat(form.exchangeRate) || 1;
    const wht = parseFloat(form.withholdingTax) || 0;

    addDividend({
      symbol: form.symbol.toUpperCase(),
      name: form.name || form.symbol.toUpperCase(),
      amount,
      currency: form.currency,
      exchangeRate,
      amountCZK: amount * exchangeRate,
      withholdingTax: wht,
      withholdingTaxCZK: wht * exchangeRate,
      date: new Date(form.date).toISOString(),
      isin: form.isin || undefined,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Přidat dividendu"
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Zrušit</Button>
          <Button variant="primary" onClick={handleSubmit}>Přidat</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Symbol *</label>
            <input className="input-field" name="symbol" value={form.symbol}
              onChange={handleChange} placeholder="AAPL" />
          </div>
          <div>
            <label className="label">Název</label>
            <input className="input-field" name="name" value={form.name}
              onChange={handleChange} placeholder="Apple Inc." />
          </div>
        </div>
        <div>
          <label className="label">Datum</label>
          <input type="date" className="input-field" name="date" value={form.date}
            onChange={handleChange} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Hrubá částka *</label>
            <input type="number" step="any" className="input-field" name="amount"
              value={form.amount} onChange={handleChange} placeholder="0.00" />
          </div>
          <div>
            <label className="label">Měna</label>
            <select className="input-field" name="currency" value={form.currency}
              onChange={handleChange}>
              {(['USD', 'EUR', 'CZK'] as Currency[]).map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Kurz k CZK</label>
            <input type="number" step="any" className="input-field" name="exchangeRate"
              value={form.exchangeRate} onChange={handleChange} />
          </div>
          <div>
            <label className="label">Srážková daň (v měně dividendy)</label>
            <input type="number" step="any" className="input-field" name="withholdingTax"
              value={form.withholdingTax} onChange={handleChange} placeholder="0.00" />
          </div>
        </div>
        <div>
          <label className="label">ISIN (volitelné)</label>
          <input className="input-field" name="isin" value={form.isin}
            onChange={handleChange} placeholder="US0378331005" />
        </div>
      </div>
    </Modal>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

export const DividendsPage: React.FC = () => {
  const { dividends, deleteDividend } = usePortfolioStore();
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const monthly = calcMonthlyDividends(dividends);

  const totalGross = dividends.reduce((s, d) => s + d.amountCZK, 0);
  const totalWht = dividends.reduce((s, d) => s + d.withholdingTaxCZK, 0);
  const totalNet = totalGross - totalWht;

  const thisYear = new Date().getFullYear();
  const thisYearDivs = dividends.filter(
    (d) => new Date(d.date).getFullYear() === thisYear
  );
  const thisYearNet = thisYearDivs.reduce(
    (s, d) => s + d.amountCZK - d.withholdingTaxCZK, 0
  );

  const barData = monthly.slice(-12).map((m) => ({
    label: m.label,
    value: m.amountCZK,
  }));

  // Predicted annual dividend based on last 12 months
  const last12Net = monthly
    .slice(-12)
    .reduce((s, m) => s + m.amountCZK, 0);

  const sortedDividends = [...dividends].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Dividendy</h1>
          <p className="text-gray-500 text-sm mt-1">
            Přehled přijatých a předpokládaných dividend
          </p>
        </div>
        <Button
          variant="primary"
          size="md"
          icon={<Plus size={16} />}
          onClick={() => setShowAdd(true)}
        >
          Přidat dividendu
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          title="Celkem (čistě)"
          value={formatCZK(totalNet)}
          icon={<DollarSign size={20} />}
          color="green"
        />
        <StatCard
          title="Celkem (hrubě)"
          value={formatCZK(totalGross)}
          subtitle={`Srážková daň: ${formatCZK(totalWht)}`}
          icon={<DollarSign size={20} />}
        />
        <StatCard
          title={`Tento rok (${thisYear})`}
          value={formatCZK(thisYearNet)}
          subtitle={`${thisYearDivs.length} plateb`}
          icon={<Calendar size={20} />}
          color="blue"
        />
        <StatCard
          title="Předpověď (roční)"
          value={formatCZK(last12Net)}
          subtitle="Dle posledních 12 měsíců"
          icon={<TrendingUp size={20} />}
          color="yellow"
        />
      </div>

      {/* Monthly chart */}
      <Card>
        <h2 className="section-title mb-4">Měsíční příjem z dividend</h2>
        {barData.length > 0 ? (
          <BarChart
            data={barData}
            height={220}
            color="#4338ca"
          />
        ) : (
          <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
            Žádná data
          </div>
        )}
      </Card>

      {/* Dividends per symbol */}
      {dividends.length > 0 && (
        <Card>
          <h2 className="section-title mb-4">Souhrn podle symbolu</h2>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="table-header">Symbol</th>
                  <th className="table-header text-right">Plateb</th>
                  <th className="table-header text-right">Hrubě (CZK)</th>
                  <th className="table-header text-right">Srážky (CZK)</th>
                  <th className="table-header text-right">Čistě (CZK)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {Object.entries(
                  dividends.reduce<Record<string, { name: string; count: number; gross: number; wht: number }>>(
                    (acc, d) => {
                      if (!acc[d.symbol]) {
                        acc[d.symbol] = { name: d.name, count: 0, gross: 0, wht: 0 };
                      }
                      acc[d.symbol].count++;
                      acc[d.symbol].gross += d.amountCZK;
                      acc[d.symbol].wht += d.withholdingTaxCZK;
                      return acc;
                    },
                    {}
                  )
                )
                  .sort(([, a], [, b]) => b.gross - a.gross)
                  .map(([symbol, data]) => (
                    <tr key={symbol} className="hover:bg-gray-50">
                      <td className="table-cell">
                        <p className="font-medium text-gray-900">{symbol}</p>
                        <p className="text-xs text-gray-400">{data.name}</p>
                      </td>
                      <td className="table-cell text-right text-gray-700">{data.count}×</td>
                      <td className="table-cell text-right font-medium">{formatCZK(data.gross)}</td>
                      <td className="table-cell text-right text-red-500">{formatCZK(data.wht)}</td>
                      <td className="table-cell text-right font-bold text-emerald-700">
                        {formatCZK(data.gross - data.wht)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* History table */}
      <Card padding={false}>
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h2 className="section-title">Historie dividend</h2>
          <span className="text-xs text-gray-400">{dividends.length} záznamů</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="table-header">Datum</th>
                <th className="table-header">Symbol</th>
                <th className="table-header text-right">Hrubě</th>
                <th className="table-header text-right">Srážka</th>
                <th className="table-header text-right">Čistě (CZK)</th>
                <th className="table-header"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {sortedDividends.length > 0 ? (
                sortedDividends.map((div) => (
                  <tr key={div.id} className="hover:bg-gray-50">
                    <td className="table-cell text-gray-500">{formatDate(div.date)}</td>
                    <td className="table-cell">
                      <p className="font-medium text-gray-900">{div.symbol}</p>
                    </td>
                    <td className="table-cell text-right">
                      {formatNumber(div.amount, 2)} {div.currency}
                    </td>
                    <td className="table-cell text-right text-red-500">
                      {div.withholdingTax > 0
                        ? `${formatNumber(div.withholdingTax, 2)} ${div.currency}`
                        : '—'}
                    </td>
                    <td className="table-cell text-right font-bold text-emerald-700">
                      {formatCZK(div.amountCZK - div.withholdingTaxCZK)}
                    </td>
                    <td className="table-cell">
                      <button
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        onClick={() => setConfirmDelete(div.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="table-cell text-center text-gray-400 py-8">
                    Žádné dividendy. Přidejte první záznam!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modals */}
      <AddDividendModal isOpen={showAdd} onClose={() => setShowAdd(false)} />

      <Modal
        isOpen={!!confirmDelete}
        onClose={() => setConfirmDelete(null)}
        title="Smazat dividendu"
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>Zrušit</Button>
            <Button
              variant="danger"
              onClick={() => { deleteDividend(confirmDelete!); setConfirmDelete(null); }}
            >
              Smazat
            </Button>
          </>
        }
      >
        <p className="text-gray-600">Opravdu chcete smazat tento záznam dividendy?</p>
      </Modal>
    </div>
  );
};
