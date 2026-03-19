import React, { useState } from 'react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { usePortfolioStore } from '../store/portfolioStore';
import type { Trade, AssetType, Currency, TradeAction, Region } from '../types';

interface AddTradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  editTrade?: Trade | null;
}

const ASSET_TYPES: AssetType[] = ['Stock', 'ETF', 'Crypto'];
const CURRENCIES: Currency[] = ['USD', 'EUR', 'CZK'];
const REGIONS: Region[] = ['US', 'EU', 'CZ', 'GLOBAL', 'OTHER'];

const COINGECKO_IDS: Record<string, string> = {
  'BTC-USD': 'bitcoin',
  'ETH-USD': 'ethereum',
  'SOL-USD': 'solana',
  'BNB-USD': 'binancecoin',
  'XRP-USD': 'ripple',
  'ADA-USD': 'cardano',
  'DOGE-USD': 'dogecoin',
};

interface FormState {
  symbol: string;
  name: string;
  assetType: AssetType;
  action: TradeAction;
  shares: string;
  pricePerShare: string;
  currency: Currency;
  exchangeRate: string;
  fee: string;
  date: string;
  isin: string;
  region: Region;
  notes: string;
}

function getDefaultDate(): string {
  return new Date().toISOString().slice(0, 16);
}

export const AddTradeModal: React.FC<AddTradeModalProps> = ({
  isOpen,
  onClose,
  editTrade,
}) => {
  const { addTrade, editTrade: updateTrade, exchangeRates } = usePortfolioStore();

  const [form, setForm] = useState<FormState>({
    symbol: editTrade?.symbol ?? '',
    name: editTrade?.name ?? '',
    assetType: editTrade?.assetType ?? 'Stock',
    action: editTrade?.action ?? 'BUY',
    shares: editTrade?.shares.toString() ?? '',
    pricePerShare: editTrade?.pricePerShare.toString() ?? '',
    currency: editTrade?.currency ?? 'USD',
    exchangeRate:
      editTrade?.exchangeRate.toString() ??
      exchangeRates.USD_CZK.toFixed(2),
    fee: editTrade?.fee.toString() ?? '0',
    date: editTrade?.date
      ? editTrade.date.slice(0, 16)
      : getDefaultDate(),
    isin: editTrade?.isin ?? '',
    region: editTrade?.region ?? 'US',
    notes: editTrade?.notes ?? '',
  });

  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));

    // Auto-set exchange rate when currency changes
    if (name === 'currency') {
      const rate =
        value === 'EUR'
          ? exchangeRates.EUR_CZK.toFixed(2)
          : value === 'USD'
          ? exchangeRates.USD_CZK.toFixed(2)
          : '1';
      setForm((prev) => ({ ...prev, currency: value as Currency, exchangeRate: rate }));
    }

    // Auto-fill CoinGecko ID for crypto
    if (name === 'symbol' && form.assetType === 'Crypto') {
      const coinId = COINGECKO_IDS[value.toUpperCase()] ?? '';
      if (coinId) setForm((prev) => ({ ...prev, coinGeckoId: coinId } as FormState));
    }
  };

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof FormState, string>> = {};
    if (!form.symbol.trim()) newErrors.symbol = 'Symbol je povinný';
    if (!form.name.trim()) newErrors.name = 'Název je povinný';
    if (!form.shares || isNaN(Number(form.shares)) || Number(form.shares) <= 0)
      newErrors.shares = 'Zadejte kladný počet';
    if (!form.pricePerShare || isNaN(Number(form.pricePerShare)) || Number(form.pricePerShare) <= 0)
      newErrors.pricePerShare = 'Zadejte kladnou cenu';
    if (!form.exchangeRate || isNaN(Number(form.exchangeRate)) || Number(form.exchangeRate) <= 0)
      newErrors.exchangeRate = 'Zadejte kladný kurz';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const shares = parseFloat(form.shares);
    const pricePerShare = parseFloat(form.pricePerShare);
    const exchangeRate = parseFloat(form.exchangeRate);
    const fee = parseFloat(form.fee) || 0;
    const totalCZK = shares * pricePerShare * exchangeRate;

    const tradeData: Omit<Trade, 'id'> = {
      symbol: form.symbol.trim().toUpperCase(),
      name: form.name.trim(),
      assetType: form.assetType,
      action: form.action,
      shares,
      pricePerShare,
      currency: form.currency,
      exchangeRate,
      totalCZK,
      fee,
      date: new Date(form.date).toISOString(),
      isin: form.isin.trim() || undefined,
      region: form.region,
      notes: form.notes.trim() || undefined,
      source: 'manual',
      coinGeckoId:
        form.assetType === 'Crypto'
          ? COINGECKO_IDS[form.symbol.trim().toUpperCase()]
          : undefined,
    };

    if (editTrade) {
      updateTrade(editTrade.id, tradeData);
    } else {
      addTrade(tradeData);
    }
    onClose();
  };

  const totalCZK =
    parseFloat(form.shares || '0') *
    parseFloat(form.pricePerShare || '0') *
    parseFloat(form.exchangeRate || '1');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editTrade ? 'Upravit obchod' : 'Přidat obchod'}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Zrušit
          </Button>
          <Button variant="primary" onClick={handleSubmit}>
            {editTrade ? 'Uložit změny' : 'Přidat obchod'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Action toggle */}
        <div>
          <label className="label">Typ obchodu</label>
          <div className="flex rounded-lg overflow-hidden border border-gray-300">
            {(['BUY', 'SELL'] as TradeAction[]).map((action) => (
              <button
                key={action}
                type="button"
                onClick={() => setForm((p) => ({ ...p, action }))}
                className={`flex-1 py-2 text-sm font-medium transition-colors ${
                  form.action === action
                    ? action === 'BUY'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-red-600 text-white'
                    : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                {action === 'BUY' ? 'Nákup' : 'Prodej'}
              </button>
            ))}
          </div>
        </div>

        {/* Symbol & Name */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Ticker symbol *</label>
            <input
              className={`input-field ${errors.symbol ? 'border-red-400' : ''}`}
              name="symbol"
              value={form.symbol}
              onChange={handleChange}
              placeholder="napr. AAPL"
            />
            {errors.symbol && (
              <p className="text-xs text-red-500 mt-1">{errors.symbol}</p>
            )}
          </div>
          <div>
            <label className="label">Název *</label>
            <input
              className={`input-field ${errors.name ? 'border-red-400' : ''}`}
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="napr. Apple Inc."
            />
            {errors.name && (
              <p className="text-xs text-red-500 mt-1">{errors.name}</p>
            )}
          </div>
        </div>

        {/* Asset type & Region */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Typ aktiva</label>
            <select
              className="input-field"
              name="assetType"
              value={form.assetType}
              onChange={handleChange}
            >
              {ASSET_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Region</label>
            <select
              className="input-field"
              name="region"
              value={form.region}
              onChange={handleChange}
            >
              {REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date */}
        <div>
          <label className="label">Datum a čas obchodu *</label>
          <input
            type="datetime-local"
            className="input-field"
            name="date"
            value={form.date}
            onChange={handleChange}
          />
        </div>

        {/* Shares & Price */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Počet kusů *</label>
            <input
              type="number"
              step="any"
              min="0"
              className={`input-field ${errors.shares ? 'border-red-400' : ''}`}
              name="shares"
              value={form.shares}
              onChange={handleChange}
              placeholder="0.00"
            />
            {errors.shares && (
              <p className="text-xs text-red-500 mt-1">{errors.shares}</p>
            )}
          </div>
          <div>
            <label className="label">Cena za kus *</label>
            <input
              type="number"
              step="any"
              min="0"
              className={`input-field ${errors.pricePerShare ? 'border-red-400' : ''}`}
              name="pricePerShare"
              value={form.pricePerShare}
              onChange={handleChange}
              placeholder="0.00"
            />
            {errors.pricePerShare && (
              <p className="text-xs text-red-500 mt-1">{errors.pricePerShare}</p>
            )}
          </div>
        </div>

        {/* Currency & Exchange rate */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Měna</label>
            <select
              className="input-field"
              name="currency"
              value={form.currency}
              onChange={handleChange}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Kurz k CZK *</label>
            <input
              type="number"
              step="any"
              min="0"
              className={`input-field ${errors.exchangeRate ? 'border-red-400' : ''}`}
              name="exchangeRate"
              value={form.exchangeRate}
              onChange={handleChange}
              placeholder="23.50"
            />
            {errors.exchangeRate && (
              <p className="text-xs text-red-500 mt-1">{errors.exchangeRate}</p>
            )}
          </div>
        </div>

        {/* Fee */}
        <div>
          <label className="label">Poplatek (CZK)</label>
          <input
            type="number"
            step="any"
            min="0"
            className="input-field"
            name="fee"
            value={form.fee}
            onChange={handleChange}
            placeholder="0"
          />
        </div>

        {/* ISIN */}
        <div>
          <label className="label">ISIN (volitelné)</label>
          <input
            className="input-field"
            name="isin"
            value={form.isin}
            onChange={handleChange}
            placeholder="napr. US0378331005"
          />
        </div>

        {/* Total preview */}
        {totalCZK > 0 && (
          <div className="bg-indigo-50 rounded-lg p-3 border border-indigo-100">
            <p className="text-sm text-indigo-700">
              <span className="font-medium">Celková hodnota: </span>
              {new Intl.NumberFormat('cs-CZ', {
                style: 'currency',
                currency: 'CZK',
                maximumFractionDigits: 0,
              }).format(totalCZK)}
            </p>
          </div>
        )}

        {/* Notes */}
        <div>
          <label className="label">Poznámky (volitelné)</label>
          <textarea
            className="input-field resize-none"
            name="notes"
            value={form.notes}
            onChange={handleChange}
            rows={2}
            placeholder="Poznámka k obchodu..."
          />
        </div>
      </form>
    </Modal>
  );
};
