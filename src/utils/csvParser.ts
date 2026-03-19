import type {
  Trade,
  Dividend,
  CsvFormat,
  CsvParseResult,
  Currency,
  AssetType,
  Region,
  ExchangeRates,
} from '../types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseDate(raw: string): string {
  const cleaned = raw.trim().replace(' ', 'T');
  const d = new Date(cleaned);
  return isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function parseCurrency(raw: string): Currency {
  const upper = raw.trim().toUpperCase();
  if (upper === 'CZK') return 'CZK';
  if (upper === 'EUR') return 'EUR';
  return 'USD';
}

function toCZK(amount: number, currency: Currency, rates: ExchangeRates): number {
  if (currency === 'CZK') return amount;
  if (currency === 'EUR') return amount * rates.EUR_CZK;
  return amount * rates.USD_CZK; // USD
}

function detectAssetType(ticker: string, isin?: string): AssetType {
  const t = ticker.toUpperCase();
  const cryptoTickers = [
    'BTC','ETH','SOL','BNB','XRP','ADA','DOGE','DOT',
    'MATIC','AVAX','LINK','UNI','LTC','BCH','SHIB','ATOM',
  ];
  if (cryptoTickers.some((c) => t === c || t.startsWith(c + '-'))) return 'Crypto';

  // ETF detection by ISIN prefix
  if (isin) {
    if (isin.startsWith('IE') || isin.startsWith('LU') || isin.startsWith('FR')) return 'ETF';
  }
  // ETF detection by ticker patterns
  if (t.endsWith('.DE') || t.endsWith('.L') || t.endsWith('.PA') || t.endsWith('.AMS')) return 'ETF';
  // Common ETF tickers
  const etfTickers = [
    'SPY','QQQ','IVV','VTI','VWCE','CSPX','CNDX','VUSA','EQQQ',
    'IWDA','SWDA','VUAA','SXR8','XDWD','IS3N','VAGF','VWRL',
    'XMAW','IUSQ','MEUD','LCUW','DGRE','EMIM',
  ];
  if (etfTickers.includes(t)) return 'ETF';

  return 'Stock';
}

function detectRegion(isin?: string, currency?: Currency): Region {
  if (!isin) return currency === 'EUR' ? 'EU' : 'US';
  if (isin.startsWith('US')) return 'US';
  if (isin.startsWith('CZ')) return 'CZ';
  if (isin.startsWith('IE') || isin.startsWith('LU')) return 'GLOBAL';
  if (
    isin.startsWith('DE') || isin.startsWith('FR') || isin.startsWith('NL') ||
    isin.startsWith('GB') || isin.startsWith('IT') || isin.startsWith('ES')
  ) return 'EU';
  return 'OTHER';
}

function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  const lines = content.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const cells: string[] = [];
    let current = '';
    let inQuote = false;
    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i];
      if (ch === '"') {
        inQuote = !inQuote;
      } else if (ch === ',' && !inQuote) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    rows.push(cells);
  }
  return rows;
}

// ─── Trading 212 Parser ───────────────────────────────────────────────────────
//
// Key insight: Exchange rate in T212 = stock_currency → ACCOUNT currency (EUR/GBP/CZK)
// We read the "Total" column + "Currency (Total)" to get the actual account deduction,
// then convert it to CZK using current exchange rates.
//
// Columns: Action, Time, ISIN, Ticker, Name, No. of shares, Price / share,
//          Currency (Price / share), Exchange rate, Result, Currency (Result),
//          Total, Currency (Total), Withholding tax, Currency (Withholding tax)

function lookupHistoricalEURCZK(isoDate: string, historical: Record<string, number> | undefined, fallback: number): number {
  if (!historical || Object.keys(historical).length === 0) return fallback;
  const dateKey = isoDate.slice(0, 10);
  // Try exact date first, then search backwards up to 7 days (for weekends/holidays)
  for (let i = 0; i <= 7; i++) {
    const d = new Date(dateKey);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    if (historical[key] !== undefined) return historical[key];
  }
  return fallback;
}

function parseTrading212(content: string, rates: ExchangeRates, historicalEURCZK?: Record<string, number>): CsvParseResult {
  const rows = parseCsv(content);
  if (rows.length < 2) {
    return { trades: [], dividends: [], errors: ['Soubor je prázdný nebo má nesprávný formát.'], warnings: [] };
  }

  const header = rows[0].map((h) => h.toLowerCase().trim());
  const errors: string[] = [];
  const warnings: string[] = [];
  const trades: Omit<Trade, 'id'>[] = [];
  const dividends: Omit<Dividend, 'id'>[] = [];

  function col(row: string[], name: string): string {
    const idx = header.findIndex((h) => h.includes(name.toLowerCase()));
    return idx >= 0 ? (row[idx] ?? '').trim() : '';
  }

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (row.length < 5) continue;

    try {
      const action = col(row, 'action').toLowerCase();
      const time = col(row, 'time');
      const isin = col(row, 'isin');
      const ticker = col(row, 'ticker');
      const name = col(row, 'name');
      const sharesStr = col(row, 'no. of shares');
      const priceStr = col(row, 'price / share');
      const priceCurrency = parseCurrency(col(row, 'currency (price'));
      const totalStr = col(row, 'total');
      const totalCurrency = parseCurrency(col(row, 'currency (total'));
      const whTaxStr = col(row, 'withholding tax');
      const whTaxCurrencyStr = col(row, 'currency (withholding');
      const whTaxCurrency = whTaxCurrencyStr ? parseCurrency(whTaxCurrencyStr) : totalCurrency;

      const shares = parseFloat(sharesStr.replace(',', '.')) || 0;
      const rawPriceCurrencyStr = col(row, 'currency (price').trim();
      const isGBp = rawPriceCurrencyStr === 'GBp';
      const rawPrice = parseFloat(priceStr.replace(',', '.')) || 0;
      // GBp (pence) → convert to pounds so pricePerShare is reasonable
      const price = isGBp ? rawPrice / 100 : rawPrice;
      const totalInAccountCurrency = Math.abs(parseFloat(totalStr.replace(',', '.')) || 0);
      const whTax = parseFloat(whTaxStr.replace(',', '.')) || 0;

      if (shares === 0) continue;

      // Use historical EUR/CZK rate for the trade date for accurate invested amount
      const tradeDate = parseDate(time);
      const historicalRate = lookupHistoricalEURCZK(tradeDate, historicalEURCZK, rates.EUR_CZK);
      const ratesForTrade: ExchangeRates = { ...rates, EUR_CZK: historicalRate };

      // Convert the actual total to CZK using historical rate (accurate for EUR-account holders)
      const totalCZK = toCZK(totalInAccountCurrency, totalCurrency, ratesForTrade);

      // Derive effective exchangeRate (originalCurrency → CZK) for this trade
      // so that: shares * price * effectiveRate ≈ totalCZK
      const effectiveExchangeRate = (price > 0 && shares > 0)
        ? totalCZK / (shares * price)
        : toCZK(1, priceCurrency, ratesForTrade);

      const assetType = detectAssetType(ticker, isin);
      const region = detectRegion(isin, priceCurrency);

      const isBuy = action === 'market buy' || action === 'limit buy' || action === 'buy'
        || action === 'stop buy'
        || action.includes('autoinvest') || action.includes('pie invest')
        || action.includes('auto invest');
      const isSell = action === 'market sell' || action === 'limit sell' || action === 'sell'
        || action === 'stop sell';

      if (isBuy) {
        trades.push({
          symbol: ticker,
          name,
          assetType,
          action: 'BUY',
          shares,
          pricePerShare: price,
          currency: priceCurrency,
          exchangeRate: effectiveExchangeRate,
          totalCZK,
          fee: 0,
          date: parseDate(time),
          isin,
          region,
          source: 'trading212',
        });
      } else if (isSell) {
        trades.push({
          symbol: ticker,
          name,
          assetType,
          action: 'SELL',
          shares,
          pricePerShare: price,
          currency: priceCurrency,
          exchangeRate: effectiveExchangeRate,
          totalCZK,
          fee: 0,
          date: parseDate(time),
          isin,
          region,
          source: 'trading212',
        });
      } else if (action.includes('dividend')) {
        const amountCZK = toCZK(totalInAccountCurrency, totalCurrency, rates);
        const whTaxCZK = toCZK(Math.abs(whTax), whTaxCurrency, rates);
        dividends.push({
          symbol: ticker,
          name,
          amount: totalInAccountCurrency,
          currency: totalCurrency,
          exchangeRate: toCZK(1, totalCurrency, rates),
          amountCZK,
          withholdingTax: Math.abs(whTax),
          withholdingTaxCZK: whTaxCZK,
          date: parseDate(time),
          isin,
        });
      } else if (
        action.includes('deposit') || action.includes('withdrawal') ||
        action.includes('interest') || action.includes('currency conversion') ||
        action.includes('spending cashback') || action.includes('bonus')
      ) {
        // Skip non-trade rows silently
      } else {
        warnings.push(`Řádek ${i + 1}: Přeskočeno (akce: "${action}")`);
      }
    } catch (e) {
      errors.push(`Řádek ${i + 1}: Chyba – ${e}`);
    }
  }

  return { trades, dividends, errors, warnings };
}

// ─── XTB Parser ───────────────────────────────────────────────────────────────
//
// XTB "Cash operation history" CSV columns:
// ID, Type, Time, Symbol, Comment, Amount, Profit
//
// XTB "Closed positions" CSV columns (alternative):
// Position ID, Symbol, Open Time, Close Time, Volume, Open Price, Close Price, Profit

function parseXTB(content: string, rates: ExchangeRates): CsvParseResult {
  const rows = parseCsv(content);
  if (rows.length < 2) {
    return { trades: [], dividends: [], errors: ['Soubor je prázdný nebo má nesprávný formát.'], warnings: [] };
  }

  const header = rows[0].map((h) => h.toLowerCase().trim());
  const errors: string[] = [];
  const warnings: string[] = [];
  const trades: Omit<Trade, 'id'>[] = [];
  const dividends: Omit<Dividend, 'id'>[] = [];

  // Detect which XTB format
  const isClosedPositions = header.includes('open time') && header.includes('close time') && header.includes('open price');

  function col(row: string[], name: string): string {
    const idx = header.findIndex((h) => h === name.toLowerCase() || h.includes(name.toLowerCase()));
    return idx >= 0 ? (row[idx] ?? '').trim() : '';
  }

  if (isClosedPositions) {
    // XTB Closed Positions format
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.length < 6) continue;
      try {
        const symbol = col(row, 'symbol');
        const openTime = col(row, 'open time');
        const closeTime = col(row, 'close time');
        const volumeStr = col(row, 'volume');
        const openPriceStr = col(row, 'open price');
        const closePriceStr = col(row, 'close price');
        const profitStr = col(row, 'profit');

        const shares = parseFloat(volumeStr.replace(',', '.')) || 0;
        const openPrice = parseFloat(openPriceStr.replace(',', '.')) || 0;
        const closePrice = parseFloat(closePriceStr.replace(',', '.')) || 0;
        const profit = parseFloat(profitStr.replace(',', '.')) || 0;

        if (!symbol || shares === 0) continue;

        const assetType = detectAssetType(symbol);
        const buyTotalCZK = toCZK(shares * openPrice, 'USD', rates);
        const sellTotalCZK = toCZK(shares * closePrice, 'USD', rates);

        trades.push({
          symbol, name: symbol, assetType, action: 'BUY',
          shares, pricePerShare: openPrice, currency: 'USD',
          exchangeRate: rates.USD_CZK,
          totalCZK: buyTotalCZK, fee: 0,
          date: parseDate(openTime), source: 'xtb',
        });
        trades.push({
          symbol, name: symbol, assetType, action: 'SELL',
          shares, pricePerShare: closePrice, currency: 'USD',
          exchangeRate: rates.USD_CZK,
          totalCZK: sellTotalCZK, fee: 0,
          date: parseDate(closeTime), source: 'xtb',
          notes: `Zisk: ${profit}`,
        });
      } catch (e) {
        errors.push(`Řádek ${i + 1}: Chyba – ${e}`);
      }
    }
  } else {
    // XTB Cash operations format
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      if (row.length < 4) continue;

      try {
        const type = col(row, 'type').toLowerCase();
        const time = col(row, 'time');
        const symbol = col(row, 'symbol');
        const comment = col(row, 'comment');
        const amountStr = col(row, 'amount');

        const amount = parseFloat(amountStr.replace(',', '.')) || 0;

        // Parse from comment: "BUY 10 AAPL @ 150.00" or "SELL 5 TSLA @ 200.00"
        const commentMatch = comment.match(/(BUY|SELL)\s+([\d.]+)\s+(\S+)\s+@\s+([\d.]+)/i);
        const sym = commentMatch ? commentMatch[3] : symbol;
        const assetType = detectAssetType(sym);

        if (type === 'buy' || (commentMatch && commentMatch[1].toUpperCase() === 'BUY')) {
          const shares = commentMatch ? parseFloat(commentMatch[2]) : Math.abs(amount);
          const price = commentMatch ? parseFloat(commentMatch[4]) : 0;
          const totalCZK = toCZK(Math.abs(amount), 'USD', rates);

          trades.push({
            symbol: sym, name: sym, assetType, action: 'BUY',
            shares, pricePerShare: price, currency: 'USD',
            exchangeRate: price > 0 && shares > 0 ? totalCZK / (shares * price) : rates.USD_CZK,
            totalCZK, fee: 0,
            date: parseDate(time), source: 'xtb',
          });
        } else if (type === 'sell' || (commentMatch && commentMatch[1].toUpperCase() === 'SELL')) {
          const shares = commentMatch ? parseFloat(commentMatch[2]) : Math.abs(amount);
          const price = commentMatch ? parseFloat(commentMatch[4]) : 0;
          const totalCZK = toCZK(Math.abs(amount), 'USD', rates);

          trades.push({
            symbol: sym, name: sym, assetType, action: 'SELL',
            shares, pricePerShare: price, currency: 'USD',
            exchangeRate: price > 0 && shares > 0 ? totalCZK / (shares * price) : rates.USD_CZK,
            totalCZK, fee: 0,
            date: parseDate(time), source: 'xtb',
          });
        } else if (type.includes('dividend')) {
          dividends.push({
            symbol, name: symbol,
            amount: Math.abs(amount), currency: 'USD',
            exchangeRate: rates.USD_CZK,
            amountCZK: toCZK(Math.abs(amount), 'USD', rates),
            withholdingTax: 0, withholdingTaxCZK: 0,
            date: parseDate(time),
          });
        } else {
          warnings.push(`Řádek ${i + 1}: Typ "${type}" přeskočen.`);
        }
      } catch (e) {
        errors.push(`Řádek ${i + 1}: Chyba – ${e}`);
      }
    }
  }

  return { trades, dividends, errors, warnings };
}

// ─── Main Export ──────────────────────────────────────────────────────────────

const FALLBACK_RATES: ExchangeRates = {
  USD_CZK: 23.5,
  EUR_CZK: 25.2,
  updatedAt: new Date().toISOString(),
};

export function parseCsvFile(
  content: string,
  format: CsvFormat,
  rates?: ExchangeRates,
  historicalEURCZK?: Record<string, number>
): CsvParseResult {
  const r = rates ?? FALLBACK_RATES;
  if (format === 'trading212') return parseTrading212(content, r, historicalEURCZK);
  if (format === 'xtb') return parseXTB(content, r);
  return { trades: [], dividends: [], errors: [`Neznámý formát: ${format}`], warnings: [] };
}

export function detectCsvFormat(content: string): CsvFormat | null {
  const firstLine = content.split('\n')[0].toLowerCase();
  if (firstLine.includes('isin') && firstLine.includes('ticker') && firstLine.includes('action')) {
    return 'trading212';
  }
  if (firstLine.includes('type') && firstLine.includes('symbol') && firstLine.includes('profit')) {
    return 'xtb';
  }
  if (firstLine.includes('open time') && firstLine.includes('close time') && firstLine.includes('open price')) {
    return 'xtb';
  }
  return null;
}
