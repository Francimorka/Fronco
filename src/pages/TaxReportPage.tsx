import React, { useState } from 'react';
import {
  FileText,
  CheckCircle,
  AlertTriangle,
  Info,
  Download,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { usePortfolioStore } from '../store/portfolioStore';
import { calcTaxReport, formatCZK, formatDate } from '../utils/calculations';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

const CZECH_TAX_RATE = 0.15; // 15% personal income tax on dividends
const CZECH_TAX_RATE_CAPITAL = 0.15; // 15% on capital gains

export const TaxReportPage: React.FC = () => {
  const { trades, dividends } = usePortfolioStore();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear - 1); // default: previous tax year
  const [expandedTrades, setExpandedTrades] = useState(false);

  const report = calcTaxReport(trades, dividends, year);

  const estimatedTax = Math.max(0, report.taxableProfit) * CZECH_TAX_RATE_CAPITAL;
  const estimatedDividendTax = Math.max(0, report.taxableDividends) * CZECH_TAX_RATE;

  const availableYears = Array.from(
    new Set(
      trades
        .filter((t) => t.action === 'SELL')
        .map((t) => new Date(t.date).getFullYear())
    )
  ).sort((a, b) => b - a);

  if (availableYears.length === 0) availableYears.push(currentYear - 1);

  const handleDownload = () => {
    const lines = [
      `DAŇOVÝ VÝKAZ ${report.year}`,
      `Generováno: ${new Date().toLocaleString('cs-CZ')}`,
      '',
      '=== PŘÍJMY Z PRODEJE CENNÝCH PAPÍRŮ ===',
      `Celkové příjmy z prodeje: ${formatCZK(report.totalSalesCZK)}`,
      `Pořizovací cena: ${formatCZK(report.totalCostCZK)}`,
      `Celkový zisk: ${formatCZK(report.totalProfitCZK)}`,
      `Osvobozený zisk: ${formatCZK(report.exemptProfit)}`,
      `Zdanitelný zisk: ${formatCZK(report.taxableProfit)}`,
      `Odhadovaná daň (15 %): ${formatCZK(estimatedTax)}`,
      '',
      '=== DIVIDENDY ===',
      `Přijaté dividendy (hrubě): ${formatCZK(report.dividendsCZK)}`,
      `Srážková daň u zdroje: ${formatCZK(report.withholdingTaxCZK)}`,
      `Zdanitelné dividendy: ${formatCZK(report.taxableDividends)}`,
      `Odhadovaná daň (15 %): ${formatCZK(estimatedDividendTax)}`,
      '',
      '=== POZNÁMKY ===',
      ...report.notes,
      '',
      '=== UPOZORNĚNÍ ===',
      'Tento výkaz je pouze orientační a nenahrazuje daňové poradenství.',
      'Konzultujte s daňovým poradcem před podáním daňového přiznání.',
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `danovy_vykaz_${report.year}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="page-title">Daňový výkaz</h1>
          <p className="text-gray-500 text-sm mt-1">
            Podklady pro daňové přiznání (česká legislativa)
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            className="input-field w-auto"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <Button
            variant="outline"
            icon={<Download size={16} />}
            onClick={handleDownload}
          >
            Exportovat
          </Button>
        </div>
      </div>

      {/* Legal disclaimer */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex gap-3">
        <AlertTriangle size={20} className="text-amber-500 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-amber-800">
          <p className="font-semibold mb-1">Upozornění</p>
          <p>
            Tento výkaz je pouze orientační a slouží jako podklad pro daňové přiznání.
            Vychází z dat, která jste zadali do aplikace. Před podáním daňového přiznání
            doporučujeme konzultaci s daňovým poradcem.
          </p>
        </div>
      </div>

      {/* Key legal info */}
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex gap-3">
        <Info size={20} className="text-blue-500 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-800 space-y-1">
          <p className="font-semibold">Klíčová pravidla (ČR, fyzické osoby)</p>
          <ul className="list-disc ml-4 space-y-0.5 text-blue-700">
            <li>
              <strong>Časový test:</strong> Příjmy z prodeje akcií/ETF držených déle než 3 roky
              jsou osvobozeny od daně. Na kryptoměny se časový test nevztahuje.
            </li>
            <li>
              <strong>Limit 100 000 Kč:</strong> Pokud celkové příjmy z prodeje cenných papírů
              za rok nepřekročí 100 000 Kč, jsou od daně osvobozeny.
            </li>
            <li>
              <strong>Dividendy:</strong> Zahraniční dividendy podléhají 15% dani. Srážková daň
              zaplacená v zahraničí se započítává (smlouvy o zamezení dvojího zdanění).
            </li>
            <li>
              <strong>Sazba daně:</strong> 15 % z základu daně do 48násobku průměrné mzdy,
              23 % nad tento limit.
            </li>
          </ul>
        </div>
      </div>

      {/* Capital Gains section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-indigo-100 rounded-xl flex items-center justify-center">
              <FileText size={20} className="text-indigo-600" />
            </div>
            <h2 className="section-title">Kapitálové zisky {year}</h2>
          </div>

          <div className="space-y-3">
            {[
              {
                label: 'Celkové příjmy z prodeje',
                value: formatCZK(report.totalSalesCZK),
                className: 'text-gray-900',
              },
              {
                label: 'Pořizovací cena (náklady)',
                value: `− ${formatCZK(report.totalCostCZK)}`,
                className: 'text-gray-700',
              },
              {
                label: 'Celkový zisk',
                value: formatCZK(report.totalProfitCZK),
                className:
                  report.totalProfitCZK >= 0 ? 'text-emerald-700' : 'text-red-600',
              },
              {
                label: 'Osvobozený zisk',
                value: `− ${formatCZK(report.exemptProfit)}`,
                className: 'text-emerald-600',
              },
            ].map(({ label, value, className }) => (
              <div key={label} className="flex justify-between items-center py-2 border-b border-gray-50">
                <span className="text-sm text-gray-600">{label}</span>
                <span className={`font-semibold text-sm ${className}`}>{value}</span>
              </div>
            ))}

            <div className="flex justify-between items-center py-3 bg-gray-50 rounded-lg px-3 mt-2">
              <span className="text-sm font-semibold text-gray-700">Zdanitelný zisk</span>
              <span
                className={`text-lg font-bold ${
                  report.taxableProfit >= 0 ? 'text-gray-900' : 'text-emerald-600'
                }`}
              >
                {formatCZK(report.taxableProfit)}
              </span>
            </div>

            <div className="flex justify-between items-center py-2 px-3">
              <span className="text-sm text-gray-500">Odhadovaná daň (15 %)</span>
              <span className="font-bold text-red-600">{formatCZK(estimatedTax)}</span>
            </div>
          </div>

          {report.limitExemption && (
            <div className="mt-4 flex items-start gap-2 p-3 bg-emerald-50 rounded-lg border border-emerald-100">
              <CheckCircle size={16} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-emerald-700">
                <strong>Limit 100 000 Kč:</strong> Vaše celkové příjmy z prodeje (
                {formatCZK(report.totalSalesCZK)}) nepřekročily zákonný limit — příjmy
                mohou být osvobozeny od daně. Ověřte s daňovým poradcem.
              </p>
            </div>
          )}
        </Card>

        {/* Dividends section */}
        <Card>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <FileText size={20} className="text-blue-600" />
            </div>
            <h2 className="section-title">Dividendy {year}</h2>
          </div>

          <div className="space-y-3">
            {[
              {
                label: 'Přijaté dividendy (hrubě)',
                value: formatCZK(report.dividendsCZK),
                className: 'text-gray-900',
              },
              {
                label: 'Srážková daň u zdroje',
                value: `− ${formatCZK(report.withholdingTaxCZK)}`,
                className: 'text-red-500',
              },
            ].map(({ label, value, className }) => (
              <div key={label} className="flex justify-between items-center py-2 border-b border-gray-50">
                <span className="text-sm text-gray-600">{label}</span>
                <span className={`font-semibold text-sm ${className}`}>{value}</span>
              </div>
            ))}

            <div className="flex justify-between items-center py-3 bg-gray-50 rounded-lg px-3 mt-2">
              <span className="text-sm font-semibold text-gray-700">
                Zdanitelné dividendy
              </span>
              <span className="text-lg font-bold text-gray-900">
                {formatCZK(report.taxableDividends)}
              </span>
            </div>

            <div className="flex justify-between items-center py-2 px-3">
              <span className="text-sm text-gray-500">Odhadovaná daň (15 %)</span>
              <span className="font-bold text-red-600">{formatCZK(estimatedDividendTax)}</span>
            </div>
          </div>

          <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-100">
            <p className="text-xs text-blue-700">
              <strong>Pozor:</strong> Pokud jste zaplatili srážkovou daň v zemi s vyšší
              sazbou než 15 %, přeplatek si nemůžete nárokovat. Pokud jste zaplatili méně,
              doplatek musíte uvést v daňovém přiznání.
            </p>
          </div>
        </Card>
      </div>

      {/* Summary */}
      <Card>
        <h2 className="section-title mb-4">Celkový odhadovaný základ daně</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="text-center p-4 bg-gray-50 rounded-xl">
            <p className="text-xs text-gray-500 mb-1">Základ daně (kapitál)</p>
            <p className="text-2xl font-bold text-gray-900">
              {formatCZK(Math.max(0, report.taxableProfit))}
            </p>
          </div>
          <div className="text-center p-4 bg-gray-50 rounded-xl">
            <p className="text-xs text-gray-500 mb-1">Základ daně (dividendy)</p>
            <p className="text-2xl font-bold text-gray-900">
              {formatCZK(report.taxableDividends)}
            </p>
          </div>
          <div className="text-center p-4 bg-red-50 rounded-xl border border-red-100">
            <p className="text-xs text-red-600 mb-1">Celková odhadovaná daň</p>
            <p className="text-2xl font-bold text-red-700">
              {formatCZK(estimatedTax + estimatedDividendTax)}
            </p>
          </div>
        </div>
      </Card>

      {/* Notes */}
      {report.notes.length > 0 && (
        <Card>
          <h2 className="section-title mb-3">Poznámky k výkazu</h2>
          <ul className="space-y-2">
            {report.notes.map((note, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                <Info size={14} className="text-indigo-400 flex-shrink-0 mt-0.5" />
                {note}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* Trade list */}
      {report.trades.length > 0 && (
        <Card padding={false}>
          <button
            className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors"
            onClick={() => setExpandedTrades((e) => !e)}
          >
            <h2 className="section-title">Obchody s dopadem na daň ({report.trades.length})</h2>
            {expandedTrades ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>

          {expandedTrades && (
            <div className="overflow-x-auto border-t border-gray-100">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="table-header">Datum prodeje</th>
                    <th className="table-header">Symbol</th>
                    <th className="table-header">Datum nákupu</th>
                    <th className="table-header text-right">Zisk/Ztráta</th>
                    <th className="table-header text-center">Osvobozeno</th>
                    <th className="table-header">Důvod</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {report.trades.map((tt, i) => (
                    <tr key={i} className={`hover:bg-gray-50 ${tt.isExempt ? 'opacity-60' : ''}`}>
                      <td className="table-cell text-gray-500 text-xs">
                        {formatDate(tt.trade.date)}
                      </td>
                      <td className="table-cell font-medium">{tt.trade.symbol}</td>
                      <td className="table-cell text-gray-500 text-xs">
                        {formatDate(tt.buyTrade.date)}
                      </td>
                      <td className="table-cell text-right">
                        <span
                          className={`font-semibold ${
                            tt.profitCZK >= 0 ? 'text-emerald-600' : 'text-red-500'
                          }`}
                        >
                          {formatCZK(tt.profitCZK)}
                        </span>
                      </td>
                      <td className="table-cell text-center">
                        {tt.isExempt ? (
                          <CheckCircle size={16} className="text-emerald-500 mx-auto" />
                        ) : (
                          <span className="text-gray-300">—</span>
                        )}
                      </td>
                      <td className="table-cell text-xs text-gray-500">
                        {tt.exemptionReason ?? '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {report.trades.length === 0 && (
        <div className="text-center py-16 text-gray-400">
          <FileText size={40} className="mx-auto mb-3 opacity-30" />
          <p>Žádné prodeje v roce {year}</p>
          <p className="text-xs mt-1">Vyberte jiný rok nebo přidejte prodejní obchody.</p>
        </div>
      )}
    </div>
  );
};
