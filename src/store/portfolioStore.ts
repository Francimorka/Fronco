import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PortfolioState, Trade, Dividend, ExchangeRates } from '../types';
import { fetchAllPrices as fetchPrices } from '../services/priceService';

function generateId(): string {
  return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
}

const defaultExchangeRates: ExchangeRates = {
  USD_CZK: 23.5,
  EUR_CZK: 25.2,
  updatedAt: new Date().toISOString(),
};

// ─── Store ────────────────────────────────────────────────────────────────────

export const usePortfolioStore = create<PortfolioState>()(
  persist(
    (set, get) => ({
      trades: [],
      dividends: [],
      prices: {},
      exchangeRates: defaultExchangeRates,
      lastPriceUpdate: null,

      addTrade: (trade) => {
        const newTrade: Trade = { ...trade, id: generateId() };
        set((state) => ({ trades: [...state.trades, newTrade] }));
      },

      editTrade: (id, updates) => {
        set((state) => ({
          trades: state.trades.map((t) => (t.id === id ? { ...t, ...updates } : t)),
        }));
      },

      deleteTrade: (id) => {
        set((state) => ({ trades: state.trades.filter((t) => t.id !== id) }));
      },

      importTrades: (trades, dividends) => {
        const newTrades = trades.map((t) => ({ ...t, id: generateId() }));
        const newDividends = dividends.map((d) => ({ ...d, id: generateId() }));
        set((state) => ({
          trades: [...state.trades, ...newTrades],
          dividends: [...state.dividends, ...newDividends],
        }));
      },

      addDividend: (dividend) => {
        const newDiv: Dividend = { ...dividend, id: generateId() };
        set((state) => ({ dividends: [...state.dividends, newDiv] }));
      },

      deleteDividend: (id) => {
        set((state) => ({ dividends: state.dividends.filter((d) => d.id !== id) }));
      },

      updatePrices: (prices) => {
        set({ prices, lastPriceUpdate: new Date().toISOString() });
      },

      updateExchangeRates: (rates) => {
        set({ exchangeRates: rates });
      },

      fetchAllPrices: async () => {
        const { trades } = get();
        try {
          const { prices, exchangeRates } = await fetchPrices(trades);
          set({
            prices,
            exchangeRates,
            lastPriceUpdate: new Date().toISOString(),
          });
        } catch (err) {
          console.error('Failed to fetch prices:', err);
        }
      },
    }),
    {
      name: 'fronco_portfolio_v5',
      partialize: (state) => ({
        trades: state.trades,
        dividends: state.dividends,
        prices: state.prices,
        exchangeRates: state.exchangeRates,
        lastPriceUpdate: state.lastPriceUpdate,
      }),
    }
  )
);
