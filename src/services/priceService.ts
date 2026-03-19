import type { Trade, PriceMap, ExchangeRates, Currency } from '../types';

// ─── Exchange Rates ───────────────────────────────────────────────────────────

export async function fetchExchangeRates(): Promise<ExchangeRates> {
  try {
    const res = await fetch('/api/frankfurter/latest?from=USD&to=CZK,EUR');
    if (!res.ok) throw new Error('failed');
    const data = await res.json();
    return {
      USD_CZK: data.rates.CZK,
      EUR_CZK: data.rates.CZK / data.rates.EUR,
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return { USD_CZK: 23.5, EUR_CZK: 25.2, updatedAt: new Date().toISOString() };
  }
}

// ─── Symbol Resolution ─────────────────────────────────────────────────────────
// Yahoo Finance uses exchange suffixes: .L = London, .AS = Amsterdam, .DE = Frankfurt
// European ETFs (IE/LU ISIN) typically trade on LSE → need .L suffix

function getYahooSymbolCandidates(symbol: string, isin?: string): string[] {
  if (symbol.includes('.')) {
    // BRK.B style: single uppercase letter after dot = share class, not exchange suffix
    // → also try with dash (BRK-B) which Yahoo Finance uses
    const parts = symbol.split('.');
    const suffix = parts[parts.length - 1];
    if (suffix.length === 1) {
      return [symbol, symbol.replace(/\.([A-Z])$/, '-$1')];
    }
    // Otherwise it's a real exchange suffix (.L, .AS, .DE, etc.) — use as-is
    return [symbol];
  }

  // European ETF by ISIN → try LSE first, then other exchanges, bare ticker last
  if (isin?.startsWith('IE') || isin?.startsWith('LU') || isin?.startsWith('FR')) {
    return [
      symbol + '.L',   // London Stock Exchange (primary for iShares IE/LU)
      symbol + '.AS',  // Amsterdam
      symbol + '.DE',  // Frankfurt
      symbol + '.MI',  // Milan
      symbol,          // bare ticker fallback
    ];
  }

  return [symbol];
}

// ─── Yahoo Finance ─────────────────────────────────────────────────────────────

async function tryFetchYahoo(symbol: string): Promise<{ price: number; currency: Currency } | null> {
  const encoded = encodeURIComponent(symbol);
  for (const base of ['/api/yahoo', '/api/yahoo2']) {
    try {
      const res = await fetch(
        `${base}/v8/finance/chart/${encoded}?interval=1d&range=1d`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (!res.ok) continue;
      const data = await res.json();
      const result = data?.chart?.result?.[0];
      if (!result) continue;
      let price: number = result.meta?.regularMarketPrice ?? result.meta?.previousClose;
      if (!price || price <= 0) continue;
      const rawCurrency = result.meta?.currency ?? 'USD';
      const rawUpper = rawCurrency.toUpperCase();

      // GBp = pence (London Stock Exchange). Convert to USD-equivalent.
      // e.g. EMIM.L = 2600 GBp → £26 → ~$33 (× 1.27)
      if (rawCurrency === 'GBp' || rawUpper === 'GBP') {
        const priceInGBP = rawCurrency === 'GBp' ? price / 100 : price;
        price = priceInGBP * 1.27; // approximate GBP → USD
        return { price, currency: 'USD' };
      }

      const currency: Currency = rawUpper === 'CZK' ? 'CZK' : rawUpper === 'EUR' ? 'EUR' : 'USD';
      return { price, currency };
    } catch {
      continue;
    }
  }
  return null;
}

async function fetchYahooPrice(
  symbol: string,
  isin?: string
): Promise<{ price: number; currency: Currency; resolvedSymbol: string } | null> {
  const candidates = getYahooSymbolCandidates(symbol, isin);

  for (const sym of candidates) {
    const result = await tryFetchYahoo(sym);
    if (result) return { ...result, resolvedSymbol: sym };
  }
  return null;
}

// ─── CoinGecko ────────────────────────────────────────────────────────────────

const COINGECKO_SYMBOL_MAP: Record<string, string> = {
  'BTC-USD': 'bitcoin',  'BTC':  'bitcoin',
  'ETH-USD': 'ethereum', 'ETH':  'ethereum',
  'SOL-USD': 'solana',   'SOL':  'solana',
  'BNB-USD': 'binancecoin',
  'XRP-USD': 'ripple',   'XRP':  'ripple',
  'ADA-USD': 'cardano',  'ADA':  'cardano',
  'DOGE-USD':'dogecoin', 'DOGE': 'dogecoin',
  'DOT-USD': 'polkadot',
  'MATIC-USD':'matic-network',
  'AVAX-USD':'avalanche-2',
  'LINK-USD':'chainlink',
  'UNI-USD': 'uniswap',
  'SHIB-USD':'shiba-inu',
  'ATOM-USD':'cosmos',
  'LTC-USD': 'litecoin', 'LTC':  'litecoin',
};

async function fetchCoinGeckoPrices(
  coinIds: string[]
): Promise<Record<string, { usd: number; eur: number; czk: number }>> {
  if (!coinIds.length) return {};
  try {
    const res = await fetch(
      `/api/coingecko/api/v3/simple/price?ids=${coinIds.join(',')}&vs_currencies=usd,eur,czk`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {};
  }
}

// ─── Historical Exchange Rates ─────────────────────────────────────────────────

export async function fetchHistoricalEURCZK(): Promise<Record<string, number>> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const res = await fetch(
      `/api/frankfurter/2015-01-01..${today}?from=EUR&to=CZK`,
      { signal: AbortSignal.timeout(15000) }
    );
    if (!res.ok) return {};
    const data = await res.json();
    const result: Record<string, number> = {};
    for (const [date, rateObj] of Object.entries(data.rates as Record<string, { CZK: number }>)) {
      result[date] = rateObj.CZK;
    }
    return result;
  } catch {
    return {};
  }
}

// ─── Main Fetcher ─────────────────────────────────────────────────────────────

export async function fetchAllPrices(trades: Trade[]): Promise<{
  prices: PriceMap;
  exchangeRates: ExchangeRates;
}> {
  // Deduplicate by symbol, keep ISIN for resolution
  const symbolMap = new Map<string, Trade>();
  for (const t of trades.filter((t) => t.action === 'BUY')) {
    if (!symbolMap.has(t.symbol)) symbolMap.set(t.symbol, t);
  }

  const cryptoSymbols: string[] = [];
  const stockSymbols: string[] = [];

  for (const [sym, trade] of symbolMap) {
    if (trade.assetType === 'Crypto') cryptoSymbols.push(sym);
    else stockSymbols.push(sym);
  }

  const [exchangeRates] = await Promise.all([fetchExchangeRates()]);
  const prices: PriceMap = {};
  const now = new Date().toISOString();

  // Stocks & ETFs via Yahoo Finance (with ISIN-based suffix resolution)
  const yahooPromises = stockSymbols.map(async (symbol) => {
    const trade = symbolMap.get(symbol);
    const result = await fetchYahooPrice(symbol, trade?.isin);
    if (result) {
      prices[symbol] = {
        symbol,
        price: result.price,
        currency: result.currency,
        updatedAt: now,
      };
    }
  });

  // Crypto via CoinGecko
  const coinIds = cryptoSymbols.map((s) => {
    const trade = symbolMap.get(s);
    return trade?.coinGeckoId ?? COINGECKO_SYMBOL_MAP[s] ?? null;
  }).filter(Boolean) as string[];

  const geckoPromise = fetchCoinGeckoPrices(coinIds).then((geckoData) => {
    for (const sym of cryptoSymbols) {
      const trade = symbolMap.get(sym);
      const coinId = trade?.coinGeckoId ?? COINGECKO_SYMBOL_MAP[sym];
      if (coinId && geckoData[coinId]) {
        prices[sym] = { symbol: sym, price: geckoData[coinId].usd, currency: 'USD', updatedAt: now };
      }
    }
  });

  await Promise.all([...yahooPromises, geckoPromise]);
  return { prices, exchangeRates };
}

// ─── Historical Prices ────────────────────────────────────────────────────────

export async function fetchHistoricalPrices(
  symbol: string,
  range: '5d' | '1mo' | '3mo' | '6mo' | '1y' | '5y',
  isin?: string
): Promise<{ date: string; rawDate: string; price: number }[]> {
  const candidates = getYahooSymbolCandidates(symbol, isin);

  for (const sym of candidates) {
    for (const base of ['/api/yahoo', '/api/yahoo2']) {
      try {
        const interval = range === '5y' ? '1wk' : '1d';
        const res = await fetch(
          `${base}/v8/finance/chart/${encodeURIComponent(sym)}?interval=${interval}&range=${range}`,
          { signal: AbortSignal.timeout(10000) }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const result = data?.chart?.result?.[0];
        if (!result) continue;

        const timestamps: number[] = result.timestamp ?? [];
        const closes: number[] = result.indicators?.quote?.[0]?.close ?? [];
        if (!timestamps.length || !closes.length) continue;

        const chartData = timestamps
          .map((ts, i) => {
            const d = new Date(ts * 1000);
            return {
              date: d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'short' }),
              rawDate: d.toISOString().slice(0, 10),
              price: closes[i] ?? 0,
            };
          })
          .filter((d) => d.price > 0);

        if (chartData.length > 0) return chartData;
      } catch {
        continue;
      }
    }
  }
  return [];
}

// ─── Price at specific date ────────────────────────────────────────────────────

export async function fetchPriceAtDate(
  symbol: string,
  targetDate: Date,
  isin?: string
): Promise<{ price: number; currency: 'USD' | 'EUR' | 'CZK' } | null> {
  const candidates = getYahooSymbolCandidates(symbol, isin);
  // 7-day window before target to handle weekends/holidays
  const period1 = Math.floor((targetDate.getTime() - 7 * 86400000) / 1000);
  const period2 = Math.floor((targetDate.getTime() + 86400000) / 1000);

  for (const sym of candidates) {
    for (const base of ['/api/yahoo', '/api/yahoo2']) {
      try {
        const res = await fetch(
          `${base}/v8/finance/chart/${encodeURIComponent(sym)}?period1=${period1}&period2=${period2}&interval=1d`,
          { signal: AbortSignal.timeout(10000) }
        );
        if (!res.ok) continue;
        const data = await res.json();
        const result = data?.chart?.result?.[0];
        if (!result) continue;
        const closes: (number | null)[] = result.indicators?.quote?.[0]?.close ?? [];
        const valid = closes.filter((c): c is number => c != null && c > 0);
        if (!valid.length) continue;
        let price = valid[valid.length - 1];
        const rawCurrency = result.meta?.currency ?? 'USD';
        const rawUpper = rawCurrency.toUpperCase();
        if (rawCurrency === 'GBp' || rawUpper === 'GBP') {
          price = (rawCurrency === 'GBp' ? price / 100 : price) * 1.27;
          return { price, currency: 'USD' };
        }
        const currency = rawUpper === 'CZK' ? 'CZK' as const : rawUpper === 'EUR' ? 'EUR' as const : 'USD' as const;
        return { price, currency };
      } catch { continue; }
    }
  }
  return null;
}

// ─── Helper ───────────────────────────────────────────────────────────────────

export function getPriceCZK(
  symbol: string,
  prices: PriceMap,
  exchangeRates: ExchangeRates
): number | undefined {
  const p = prices[symbol];
  if (!p) return undefined;
  if (p.currency === 'CZK') return p.price;
  if (p.currency === 'EUR') return p.price * exchangeRates.EUR_CZK;
  return p.price * exchangeRates.USD_CZK;
}
