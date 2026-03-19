import type {
  Trade,
  Dividend,
  Position,
  PortfolioSummary,
  ExchangeRates,
  PriceMap,
  TaxReport,
  TaxableTrade,
  PieSlice,
} from '../types';
import { getPriceCZK, fetchPriceAtDate } from '../services/priceService';

// ─── Formatting Helpers ───────────────────────────────────────────────────────

export function formatCZK(value: number, compact = false): string {
  if (compact && Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)} M Kč`;
  }
  if (compact && Math.abs(value) >= 1_000) {
    return `${(value / 1_000).toFixed(1)} k Kč`;
  }
  return new Intl.NumberFormat('cs-CZ', {
    style: 'currency',
    currency: 'CZK',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPct(value: number): string {
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)} %`;
}

export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat('cs-CZ', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('cs-CZ', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function formatDateShort(iso: string): string {
  return new Date(iso).toLocaleDateString('cs-CZ', {
    month: 'short',
    year: 'numeric',
  });
}

// ─── Position Builder ─────────────────────────────────────────────────────────

export function buildPositions(
  trades: Trade[],
  dividends: Dividend[],
  prices: PriceMap,
  exchangeRates: ExchangeRates
): Position[] {
  const posMap: Map<string, Position> = new Map();

  // Sort trades by date
  const sorted = [...trades].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  for (const trade of sorted) {
    if (!posMap.has(trade.symbol)) {
      posMap.set(trade.symbol, {
        symbol: trade.symbol,
        name: trade.name,
        assetType: trade.assetType,
        region: trade.region,
        currency: trade.currency,
        coinGeckoId: trade.coinGeckoId,
        isin: trade.isin,
        shares: 0,
        avgBuyPriceCZK: 0,
        totalCostCZK: 0,
        realizedPnLCZK: 0,
        dividendsCZK: 0,
        feesCZK: 0,
        buyTrades: [],
      });
    }

    const pos = posMap.get(trade.symbol)!;
    pos.feesCZK += trade.fee;

    if (trade.action === 'BUY') {
      // Use totalCZK directly — avoids errors when pricePerShare is 0 (AutoInvest/Pie)
      pos.totalCostCZK += trade.totalCZK;
      pos.shares += trade.shares;
      pos.avgBuyPriceCZK = pos.shares > 0 ? pos.totalCostCZK / pos.shares : 0;
      pos.buyTrades.push(trade);
    } else {
      // SELL – use totalCZK as proceeds, proportional cost basis
      const soldProceedsCZK = trade.totalCZK;
      const costBasisCZK = pos.avgBuyPriceCZK * trade.shares;
      pos.realizedPnLCZK += soldProceedsCZK - costBasisCZK - trade.fee;
      pos.totalCostCZK -= costBasisCZK;
      pos.shares -= trade.shares;
      pos.shares = Math.max(0, pos.shares);
      // Treat dust amounts (< 0.0001 shares) as fully closed — avoids float rounding leftovers
      if (pos.shares < 0.0001) pos.shares = 0;
      if (pos.shares === 0) {
        pos.totalCostCZK = 0;
        pos.avgBuyPriceCZK = 0;
      } else {
        pos.avgBuyPriceCZK = pos.totalCostCZK / pos.shares;
      }
    }
  }

  // Add dividends (gross – withholding tax is tracked separately via withholdingTaxCZK on the dividend)
  for (const div of dividends) {
    const pos = posMap.get(div.symbol);
    if (pos) {
      pos.dividendsCZK += div.amountCZK;
    }
  }

  // Add current prices
  for (const [symbol, pos] of posMap.entries()) {
    if (pos.shares <= 0) {
      pos.currentValueCZK = 0;
      pos.unrealizedPnLCZK = 0;
      pos.unrealizedPnLPct = 0;
      continue;
    }

    const priceCZK = getPriceCZK(symbol, prices, exchangeRates);
    if (priceCZK !== undefined) {
      pos.currentPriceCZK = priceCZK;
      pos.currentPrice = prices[symbol]?.price;
      pos.currentValueCZK = pos.shares * priceCZK;
      pos.unrealizedPnLCZK = pos.currentValueCZK - pos.totalCostCZK;
      pos.unrealizedPnLPct =
        pos.totalCostCZK > 0
          ? (pos.unrealizedPnLCZK / pos.totalCostCZK) * 100
          : 0;
    }
  }

  return Array.from(posMap.values()).filter((p) => p.shares > 0 || p.realizedPnLCZK !== 0);
}

// ─── Portfolio Summary ────────────────────────────────────────────────────────

export function calcPortfolioSummary(
  trades: Trade[],
  dividends: Dividend[],
  prices: PriceMap,
  exchangeRates: ExchangeRates
): PortfolioSummary {
  const positions = buildPositions(trades, dividends, prices, exchangeRates);

  let totalValueCZK = 0;
  let totalCostCZK = 0;
  let realizedPnLCZK = 0;
  let totalDividendsCZK = 0;
  let totalFeesCZK = 0;

  for (const pos of positions) {
    if (pos.shares > 0) {
      totalValueCZK += pos.currentValueCZK ?? pos.totalCostCZK;
      totalCostCZK += pos.totalCostCZK;
    }
    realizedPnLCZK += pos.realizedPnLCZK;
    totalDividendsCZK += pos.dividendsCZK;
    totalFeesCZK += pos.feesCZK;
  }

  const unrealizedPnLCZK = totalValueCZK - totalCostCZK;
  const unrealizedPnLPct =
    totalCostCZK > 0 ? (unrealizedPnLCZK / totalCostCZK) * 100 : 0;

  // Currency impact: difference between current exchange rate value and original
  const currencyImpactCZK = calcCurrencyImpact(trades, prices, exchangeRates);

  return {
    totalValueCZK,
    totalCostCZK,
    unrealizedPnLCZK,
    unrealizedPnLPct,
    realizedPnLCZK,
    totalDividendsCZK,
    totalFeesCZK,
    currencyImpactCZK,
    positions,
  };
}

function calcCurrencyImpact(
  trades: Trade[],
  _prices: PriceMap,
  exchangeRates: ExchangeRates
): number {
  // Computes currency impact for EUR-denominated trades only.
  // For USD trades via EUR account (T212), we skip since we can't reliably separate
  // currency effect from price effect without the original EUR/CZK rate per trade.
  let impact = 0;
  for (const trade of trades) {
    if (trade.action !== 'BUY') continue;
    if (trade.currency !== 'EUR') continue;  // only EUR-priced assets
    if (trade.pricePerShare <= 0 || trade.shares <= 0) continue;
    if (trade.totalCZK <= 0) continue;

    // For EUR-priced assets, effectiveExchangeRate ≈ EUR/CZK at trade time
    const tradeEURCZK = trade.exchangeRate; // was set as totalCZK / (shares * priceEUR)
    if (tradeEURCZK <= 0) continue;

    const eurAmount = trade.shares * trade.pricePerShare;
    const atTradeRate = eurAmount * tradeEURCZK;
    const atCurrentRate = eurAmount * exchangeRates.EUR_CZK;
    impact += atCurrentRate - atTradeRate;
  }
  return impact;
}

// ─── Allocation Charts ────────────────────────────────────────────────────────

const ASSET_TYPE_COLORS: Record<string, string> = {
  Stock: '#4338ca',
  ETF: '#3b82f6',
  Crypto: '#f59e0b',
};

const CURRENCY_COLORS: Record<string, string> = {
  USD: '#10b981',
  EUR: '#3b82f6',
  CZK: '#8b5cf6',
  OTHER: '#6b7280',
};

const REGION_COLORS: Record<string, string> = {
  US: '#4338ca',
  EU: '#3b82f6',
  CZ: '#8b5cf6',
  GLOBAL: '#10b981',
  OTHER: '#6b7280',
};

export function calcAssetTypeAllocation(positions: Position[]): PieSlice[] {
  const map: Record<string, number> = {};
  for (const pos of positions) {
    if (!pos.currentValueCZK || pos.currentValueCZK <= 0) continue;
    map[pos.assetType] = (map[pos.assetType] ?? 0) + pos.currentValueCZK;
  }
  return Object.entries(map).map(([name, value]) => ({
    name,
    value,
    color: ASSET_TYPE_COLORS[name] ?? '#6b7280',
  }));
}

export function calcCurrencyAllocation(positions: Position[]): PieSlice[] {
  const map: Record<string, number> = {};
  for (const pos of positions) {
    if (!pos.currentValueCZK || pos.currentValueCZK <= 0) continue;
    map[pos.currency] = (map[pos.currency] ?? 0) + pos.currentValueCZK;
  }
  return Object.entries(map).map(([name, value]) => ({
    name,
    value,
    color: CURRENCY_COLORS[name] ?? '#6b7280',
  }));
}

export function calcRegionAllocation(positions: Position[]): PieSlice[] {
  const map: Record<string, number> = {};
  for (const pos of positions) {
    if (!pos.currentValueCZK || pos.currentValueCZK <= 0) continue;
    const region = pos.region ?? 'OTHER';
    map[region] = (map[region] ?? 0) + pos.currentValueCZK;
  }
  return Object.entries(map).map(([name, value]) => ({
    name,
    value,
    color: REGION_COLORS[name] ?? '#6b7280',
  }));
}

// ─── Dividends ─────────────────────────────────────────────────────────────────

export interface MonthlyDividend {
  month: string;   // YYYY-MM
  label: string;   // e.g. "Led 2024"
  amountCZK: number;
}

export function calcMonthlyDividends(dividends: Dividend[]): MonthlyDividend[] {
  const map: Record<string, number> = {};
  for (const div of dividends) {
    const d = new Date(div.date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    map[key] = (map[key] ?? 0) + div.amountCZK;
  }
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, amountCZK]) => {
      const [year, mo] = month.split('-');
      const d = new Date(Number(year), Number(mo) - 1);
      return {
        month,
        label: d.toLocaleDateString('cs-CZ', { month: 'short', year: 'numeric' }),
        amountCZK,
      };
    });
}

// ─── Annual Returns ───────────────────────────────────────────────────────────

export interface YearReturn {
  year: number;
  gainCZK: number;
  pct: number;
  vStart: number;
  isCurrentYear: boolean;
}

type Holdings = Map<string, { shares: number; costCZK: number }>;

function buildHoldingsAt(sorted: Trade[], beforeDate: Date): Holdings {
  const h: Holdings = new Map();
  for (const t of sorted) {
    if (new Date(t.date) >= beforeDate) break;
    const pos = h.get(t.symbol) ?? { shares: 0, costCZK: 0 };
    if (t.action === 'BUY') {
      pos.shares += t.shares;
      pos.costCZK += t.totalCZK;
    } else if (t.action === 'SELL' && pos.shares > 0) {
      const avg = pos.costCZK / pos.shares;
      pos.costCZK = Math.max(0, pos.costCZK - avg * t.shares);
      pos.shares = Math.max(0, pos.shares - t.shares);
    }
    h.set(t.symbol, pos);
  }
  return h;
}

function holdingsValue(holdings: Holdings, priceMap: Map<string, number>): number {
  let total = 0;
  for (const [sym, pos] of holdings) {
    if (pos.shares <= 0) continue;
    const p = priceMap.get(sym);
    total += p != null ? p * pos.shares : pos.costCZK; // fallback to cost basis
  }
  return total;
}

// Fetch historical EUR_CZK and USD_CZK for a specific date from Frankfurter API.
// Returns null on failure — caller falls back to current rates.
async function fetchHistoricalRates(date: Date): Promise<{ EUR_CZK: number; USD_CZK: number } | null> {
  const d = date;
  const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  try {
    const res = await fetch(
      `https://api.frankfurter.app/${dateStr}?from=EUR&to=CZK,USD`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const EUR_CZK = data.rates?.CZK as number | undefined;
    const EUR_USD = data.rates?.USD as number | undefined;
    if (!EUR_CZK || !EUR_USD) return null;
    return { EUR_CZK, USD_CZK: EUR_CZK / EUR_USD };
  } catch {
    return null;
  }
}

export async function calcAnnualReturns(
  trades: Trade[],
  dividends: Dividend[],
  currentPrices: PriceMap,
  exchangeRates: ExchangeRates
): Promise<YearReturn[]> {
  if (trades.length === 0) return [];
  const currentYear = new Date().getFullYear();
  const sorted = [...trades].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  const firstYear = new Date(sorted[0].date).getFullYear();
  const years = Array.from({ length: currentYear - firstYear + 1 }, (_, i) => firstYear + i);

  // Collect all symbols + their ISINs
  const symbolInfo = new Map<string, string | undefined>();
  for (const t of trades) if (!symbolInfo.has(t.symbol)) symbolInfo.set(t.symbol, t.isin);

  // Current prices in CZK (current exchange rates)
  const currentPriceMapCZK = new Map<string, number>();
  for (const [sym] of symbolInfo) {
    const p = getPriceCZK(sym, currentPrices, exchangeRates);
    if (p) currentPriceMapCZK.set(sym, p);
  }

  // Fetch year-end prices AND historical exchange rates for each completed year.
  // Using Dec 31 exchange rates (not current) gives accurate vStart matching broker values.
  const yearEndPriceMaps = new Map<number, Map<string, number>>();

  for (const year of years.slice(0, -1)) {
    const holdingsAtYearEnd = buildHoldingsAt(sorted, new Date(year + 1, 0, 1));
    const symbolsHeld = [...holdingsAtYearEnd.entries()]
      .filter(([, h]) => h.shares > 0)
      .map(([sym]) => sym);

    const dec31 = new Date(year, 11, 31);

    // Fetch historical exchange rates and prices in parallel
    const [histRates, ...priceResults] = await Promise.all([
      fetchHistoricalRates(dec31),
      ...symbolsHeld.map(async (sym) => {
        const isin = symbolInfo.get(sym);
        const result = await fetchPriceAtDate(sym, dec31, isin);
        return { sym, result };
      }),
    ]);

    // Fall back to current rates if historical fetch failed
    const rates = histRates ?? exchangeRates;

    const priceMap = new Map<string, number>();
    for (const { sym, result } of priceResults as { sym: string; result: Awaited<ReturnType<typeof fetchPriceAtDate>> }[]) {
      if (result) {
        let czk: number;
        if (result.currency === 'CZK') czk = result.price;
        else if (result.currency === 'EUR') czk = result.price * rates.EUR_CZK;
        else czk = result.price * rates.USD_CZK; // USD (incl. GBp pre-converted to USD)
        priceMap.set(sym, czk);
      }
    }

    yearEndPriceMaps.set(year, priceMap);
  }

  // Compute returns for each year
  const results: YearReturn[] = [];

  for (const year of years) {
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);

    // Portfolio value at START of year (CZK at current exchange rates)
    const holdingsStart = buildHoldingsAt(sorted, yearStart);
    const startPriceMap = yearEndPriceMaps.get(year - 1);
    const vStart = startPriceMap
      ? holdingsValue(holdingsStart, startPriceMap)
      : [...holdingsStart.values()].reduce((s, h) => s + h.costCZK, 0);

    // Portfolio value at END of year (CZK at current exchange rates)
    const holdingsEnd = buildHoldingsAt(sorted, new Date(year + 1, 0, 1));
    const endPriceMap = year === currentYear ? currentPriceMapCZK : yearEndPriceMaps.get(year);
    const vEnd = endPriceMap
      ? holdingsValue(holdingsEnd, endPriceMap)
      : [...holdingsEnd.values()].reduce((s, h) => s + h.costCZK, 0);

    // Cash flows: use t.totalCZK (actual CZK paid at trade time — always correct,
    // handles GBp/USD/EUR assets uniformly without unit confusion).
    let grossBought = 0;
    let grossSold = 0;
    for (const t of sorted) {
      const d = new Date(t.date);
      if (d < yearStart) continue;
      if (d > yearEnd) break;
      if (t.action === 'BUY') grossBought += t.totalCZK;
      else if (t.action === 'SELL') grossSold += t.totalCZK;
    }
    const netCashIn = grossBought - grossSold;

    const dividendsInYear = dividends
      .filter((d) => { const dt = new Date(d.date); return dt >= yearStart && dt <= yearEnd; })
      .reduce((s, d) => s + d.amountCZK, 0);

    // Modified Dietz return
    const gainCZK = vEnd - vStart - netCashIn + dividendsInYear;
    const denom = vStart > 0
      ? vStart + grossBought * 0.5
      : grossBought > 0 ? grossBought : 1;
    const pct = denom > 0 ? (gainCZK / denom) * 100 : 0;

    results.push({ year, gainCZK, pct, vStart: denom, isCurrentYear: year === currentYear });
  }

  return results;
}

// ─── Tax Report ───────────────────────────────────────────────────────────────

const THREE_YEARS_MS = 3 * 365.25 * 24 * 60 * 60 * 1000;
const TAX_LIMIT_CZK = 100_000;

export function calcTaxReport(trades: Trade[], dividends: Dividend[], year: number): TaxReport {
  const sellTrades = trades.filter(
    (t) => t.action === 'SELL' && new Date(t.date).getFullYear() === year
  );
  const buyTrades = trades.filter((t) => t.action === 'BUY');

  // Build FIFO lots per symbol
  const lots: Map<string, Trade[]> = new Map();
  for (const buy of [...buyTrades].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  )) {
    if (!lots.has(buy.symbol)) lots.set(buy.symbol, []);
    lots.get(buy.symbol)!.push({ ...buy });
  }

  let totalSalesCZK = 0;
  let totalCostCZK = 0;
  let taxableProfit = 0;
  let exemptProfit = 0;
  const taxableTrades: TaxableTrade[] = [];
  const notes: string[] = [];

  for (const sell of sellTrades) {
    const symbolLots = lots.get(sell.symbol) ?? [];
    let remainingShares = sell.shares;
    const sellDate = new Date(sell.date);
    const sellValueCZK = sell.totalCZK;
    totalSalesCZK += sellValueCZK;

    while (remainingShares > 0 && symbolLots.length > 0) {
      const lot = symbolLots[0];
      const lotShares = Math.min(lot.shares, remainingShares);
      const lotCostCZK = (lotShares / lot.shares) * lot.totalCZK;
      const lotSellValueCZK = (lotShares / sell.shares) * sellValueCZK;
      const profitCZK = lotSellValueCZK - lotCostCZK;

      totalCostCZK += lotCostCZK;

      const buyDate = new Date(lot.date);
      const holdingMs = sellDate.getTime() - buyDate.getTime();
      const isTimeExempt =
        sell.assetType !== 'Crypto' && holdingMs >= THREE_YEARS_MS;

      if (isTimeExempt) {
        exemptProfit += profitCZK;
        notes.push(
          `${sell.symbol}: Prodej osvobozen od daně (časový test 3 roky) – zisk ${formatCZK(profitCZK)}`
        );
      } else {
        taxableProfit += profitCZK;
      }

      taxableTrades.push({
        trade: sell,
        buyTrade: lot,
        profitCZK,
        isExempt: isTimeExempt,
        exemptionReason: isTimeExempt ? 'Časový test (3 roky)' : undefined,
      });

      lot.shares -= lotShares;
      remainingShares -= lotShares;
      if (lot.shares <= 0) symbolLots.shift();
    }
  }

  // Check 100k limit (applies only if ALL non-exempt sales < 100k CZK)
  const limitExemption = totalSalesCZK < TAX_LIMIT_CZK;
  if (limitExemption) {
    notes.push(
      `Celkové příjmy z prodeje cenných papírů (${formatCZK(totalSalesCZK)}) nepřekročily limit ${formatCZK(TAX_LIMIT_CZK)} – možné osvobození od daně.`
    );
  }

  // Dividends for the year
  const yearDividends = dividends.filter(
    (d) => new Date(d.date).getFullYear() === year
  );
  const dividendsCZK = yearDividends.reduce((sum, d) => sum + d.amountCZK, 0);
  const withholdingTaxCZK = yearDividends.reduce(
    (sum, d) => sum + d.withholdingTaxCZK,
    0
  );
  const taxableDividends = Math.max(0, dividendsCZK - withholdingTaxCZK);

  const totalProfitCZK = taxableProfit + exemptProfit;

  return {
    year,
    totalSalesCZK,
    totalCostCZK,
    totalProfitCZK,
    taxableProfit: limitExemption ? 0 : taxableProfit,
    exemptProfit: limitExemption ? totalProfitCZK : exemptProfit,
    dividendsCZK,
    withholdingTaxCZK,
    taxableDividends,
    trades: taxableTrades,
    limitExemption,
    notes,
  };
}

// ─── Performance helpers ───────────────────────────────────────────────────────

export function getTopPositions(positions: Position[], n = 5): Position[] {
  return [...positions]
    .filter((p) => p.currentValueCZK !== undefined)
    .sort((a, b) => (b.currentValueCZK ?? 0) - (a.currentValueCZK ?? 0))
    .slice(0, n);
}
