const BASE_URL = "https://data-api.binance.vision";

const intervals = new Set(["1s","1m","3m","5m","15m","30m","1h","2h","4h","6h","8h","12h","1d","3d","1w","1M"]);

async function request<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE_URL}${path}`, {
    headers: { "accept": "application/json", "user-agent": "Sunil-AI-Trade-Analyst/1.0" },
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error(`Binance market-data request failed: HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

export async function getBinanceTicker(symbolInput: string) {
  const symbol = symbolInput.toUpperCase();
  if (!/^[A-Z0-9]{5,20}$/.test(symbol)) throw new Error("Invalid symbol. Example: BTCUSDT");
  const data = await request<{ symbol: string; price: string }>(`/api/v3/ticker/price?symbol=${encodeURIComponent(symbol)}`);
  return { provider: "Binance Public Spot Market Data", symbol: data.symbol, price: Number(data.price), quoteCurrency: symbol.replace(/^[A-Z0-9]+?(USDT|USDC|BTC|ETH|BNB|FDUSD|TRY|EUR|BRL|JPY|GBP|AUD|TUSD|DAI)$/, "$1"), asOf: new Date().toISOString(), execution: "read-only" as const };
}

export async function getBinanceKlines(symbolInput: string, intervalInput: string, limitInput: number) {
  const symbol = symbolInput.toUpperCase();
  const interval = intervalInput;
  const limit = Math.max(1, Math.min(500, Math.trunc(limitInput)));
  if (!/^[A-Z0-9]{5,20}$/.test(symbol)) throw new Error("Invalid symbol. Example: BTCUSDT");
  if (!intervals.has(interval)) throw new Error("Unsupported interval.");
  const rows = await request<Array<Array<string | number>>>(`/api/v3/klines?symbol=${encodeURIComponent(symbol)}&interval=${encodeURIComponent(interval)}&limit=${limit}`);
  return {
    provider: "Binance Public Spot Market Data",
    symbol,
    interval,
    asOf: new Date().toISOString(),
    execution: "read-only" as const,
    candles: rows.map((row) => ({
      openTime: new Date(Number(row[0])).toISOString(),
      open: Number(row[1]), high: Number(row[2]), low: Number(row[3]), close: Number(row[4]),
      volume: Number(row[5]), closeTime: new Date(Number(row[6])).toISOString(),
      quoteVolume: Number(row[7]), trades: Number(row[8])
    }))
  };
}
