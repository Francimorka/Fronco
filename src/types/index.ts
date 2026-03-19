// ─── Enums ───────────────────────────────────────────────────────────────────

export type AssetType = 'Stock' | 'ETF' | 'Crypto';
export type Currency = 'CZK' | 'EUR' | 'USD';
export type TradeAction = 'BUY' | 'SELL';
export type Region = 'US' | 'EU' | 'CZ' | 'GLOBAL' | 'OTHER';

// ─── User ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  createdAt: string;
  settings: UserSettings;
}

export interface UserSettings {
  baseCurrency: Currency;
  darkMode: boolean;
}

// ─── Trade ───────────────────────────────────────────────────────────────────

export interface Trade {
  id: string;
  symbol: string;
  name: string;
  assetType: AssetType;
  action: TradeAction;
  shares: number;
  pricePerShare: number;       // in trade currency
  currency: Currency;
  exchangeRate: number;        // to CZK at time of trade
  totalCZK: number;            // total value in CZK
  fee: number;                 // in CZK
  date: string;                // ISO string
  isin?: string;
  region?: Region;
  notes?: string;
  source?: 'manual' | 'trading212' | 'xtb' | 'csv';
  // For crypto mapping
  coinGeckoId?: string;
}

// ─── Dividend ─────────────────────────────────────────────────────────────────

export interface Dividend {
  id: string;
  symbol: string;
  name: string;
  amount: number;              // gross amount in dividend currency
  currency: Currency;
  exchangeRate: number;        // to CZK
  amountCZK: number;
  withholdingTax: number;      // amount withheld at source
  withholdingTaxCZK: number;
  date: string;                // ISO string
  isin?: string;
}

// ─── Position ────────────────────────────────────────────────────────────────

export interface Position {
  symbol: string;
  name: string;
  assetType: AssetType;
  region?: Region;
  currency: Currency;
  coinGeckoId?: string;
  isin?: string;

  // Holdings
  shares: number;
  avgBuyPriceCZK: number;
  totalCostCZK: number;

  // Current market data
  currentPrice?: number;       // in asset currency
  currentPriceCZK?: number;
  currentValueCZK?: number;

  // P&L
  unrealizedPnLCZK?: number;
  unrealizedPnLPct?: number;

  // Realized (from sold trades)
  realizedPnLCZK: number;

  // Dividends received
  dividendsCZK: number;

  // Fees paid
  feesCZK: number;

  // For tax calculation
  buyTrades: Trade[];
}

// ─── Portfolio Summary ────────────────────────────────────────────────────────

export interface PortfolioSummary {
  totalValueCZK: number;
  totalCostCZK: number;
  unrealizedPnLCZK: number;
  unrealizedPnLPct: number;
  realizedPnLCZK: number;
  totalDividendsCZK: number;
  totalFeesCZK: number;
  currencyImpactCZK: number;
  positions: Position[];
}

// ─── Exchange Rates ───────────────────────────────────────────────────────────

export interface ExchangeRates {
  USD_CZK: number;
  EUR_CZK: number;
  updatedAt: string;
}

// ─── Price Data ───────────────────────────────────────────────────────────────

export interface PriceData {
  symbol: string;
  price: number;
  currency: Currency;
  change?: number;
  changePct?: number;
  updatedAt: string;
}

export interface PriceMap {
  [symbol: string]: PriceData;
}

// ─── Tax Report ───────────────────────────────────────────────────────────────

export interface TaxableTrade {
  trade: Trade;
  buyTrade: Trade;
  profitCZK: number;
  isExempt: boolean;           // 3-year time test
  exemptionReason?: string;
}

export interface TaxReport {
  year: number;
  totalSalesCZK: number;       // total proceeds from sales
  totalCostCZK: number;        // cost basis of sold assets
  totalProfitCZK: number;      // gross profit
  taxableProfit: number;       // after exemptions
  exemptProfit: number;        // exempt due to time test or 100k limit
  dividendsCZK: number;
  withholdingTaxCZK: number;
  taxableDividends: number;
  trades: TaxableTrade[];
  limitExemption: boolean;     // true if total sales < 100k CZK
  notes: string[];
}

// ─── CSV Import ───────────────────────────────────────────────────────────────

export type CsvFormat = 'trading212' | 'xtb';

export interface CsvParseResult {
  trades: Omit<Trade, 'id'>[];
  dividends: Omit<Dividend, 'id'>[];
  errors: string[];
  warnings: string[];
}

// ─── Chart Data ───────────────────────────────────────────────────────────────

export interface PieSlice {
  name: string;
  value: number;
  color: string;
}

export interface BarDataPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  initialize?: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, name: string, password: string) => Promise<boolean>;
  logout: () => void;
  updateSettings: (settings: Partial<UserSettings>) => void;
}

// ─── Portfolio Store State ────────────────────────────────────────────────────

export interface PortfolioState {
  trades: Trade[];
  dividends: Dividend[];
  prices: PriceMap;
  exchangeRates: ExchangeRates;
  lastPriceUpdate: string | null;

  // Actions
  addTrade: (trade: Omit<Trade, 'id'>) => void;
  editTrade: (id: string, trade: Partial<Trade>) => void;
  deleteTrade: (id: string) => void;
  importTrades: (trades: Omit<Trade, 'id'>[], dividends: Omit<Dividend, 'id'>[]) => void;

  addDividend: (dividend: Omit<Dividend, 'id'>) => void;
  deleteDividend: (id: string) => void;

  updatePrices: (prices: PriceMap) => void;
  updateExchangeRates: (rates: ExchangeRates) => void;
  fetchAllPrices: () => Promise<void>;
}
