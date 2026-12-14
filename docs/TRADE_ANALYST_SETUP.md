# Sunil AI Trade Analyst — implementation blueprint

## Selected scope
- Markets: Indian equities (NSE/BSE), crypto, forex, and derivatives (futures/options).
- Product: AI analysis, alerts, dashboard, and a future automated-execution integration.
- Default operating mode: read-only market analysis and paper trading. Live order placement is disabled.

## Architecture
1. Market-data adapters: one adapter per asset class/provider. Normalize timestamps, symbols, OHLCV, bid/ask, currency, exchange, and source metadata.
2. Analytics engine: configurable EMA/SMA, RSI, MACD, ATR, VWAP, volatility, trend and support/resistance calculations. Every output must include timeframe, data timestamp, source, and indicator inputs.
3. Signal service: produce WATCH / BULLISH / BEARISH / NO-TRADE observations, confidence as a calibrated score (not a probability unless validated), rationale, invalidation level, and risk notes. Never label a signal as guaranteed.
4. Alert service: threshold and signal-change alerts with deduplication, rate limits, and user-configured quiet hours.
5. Dashboard API: market overview, watchlists, charts, signal history, paper positions, and audit log.
6. Firebase: persist user watchlists, preferences, alert subscriptions, paper-trade ledger, and immutable signal/audit records. Enforce per-user authorization in Firestore rules.
7. OpenAI: explain structured analytics and summarize news/context. The model must not invent prices or indicators; numeric facts must come from the market-data/analytics services.

## Risk controls
- Paper trading is the only enabled execution mode in the initial release.
- Live brokerage execution must remain disabled until a broker is selected, API credentials are stored in Secret Manager, exchange/broker permissions are verified, and explicit per-order human approval plus a kill switch are implemented.
- Enforce position sizing, max daily loss, max exposure, stop-loss validation, stale-data rejection, market-hours checks, idempotency keys, and a complete audit trail.
- Do not store broker secrets, exchange API secrets, or private keys in GitHub, Firebase client config, or application logs.
- Do not use leverage or derivatives in paper trading without clearly displaying contract multiplier, expiry, margin, and maximum-loss assumptions.

## Crypto provider selection and current implementation
- Primary exchange feed: Binance public Spot market-data endpoint at `https://data-api.binance.vision`.
- Implemented read-only routes: `GET /api/trade/binance/ticker?symbol=BTCUSDT` and `GET /api/trade/binance/klines?symbol=BTCUSDT&interval=1h&limit=100`. Both are protected by the existing admin bearer-token middleware.
- Public Spot market data does not require an API key. No Binance account, API secret, trading permission, order placement, or withdrawal permission is connected.
- Recommended fallback/independent cross-check: CoinGecko. Its Demo API requires an account key and has usage limits; confirm current terms and attribution before commercial use.
- Binance Spot feed is exchange-specific, not a consolidated market-wide price. Futures/perpetual data needs a separate Futures API adapter and must not be inferred from Spot.

## Provider prerequisites
A production live-data feed requires a selected vendor and valid credentials/licensing. Do not scrape exchange websites or claim live prices without a provider response. Select separate compliant providers as needed for equities, crypto, and FX; confirm derivatives coverage and redistribution rights.

## API contract proposal
- GET /api/trade/markets
- GET /api/trade/quotes?market=...&symbols=...
- POST /api/trade/analyze
- GET /api/trade/signals
- POST /api/trade/alerts
- GET /api/trade/paper-portfolio
- POST /api/trade/paper-orders

All endpoints require authenticated users, schema validation, rate limiting, and server-side authorization. Quote responses must include source and asOf timestamp. Reject stale or missing data.

## Rollout
1. Confirm providers and credentials; implement adapters and quote freshness checks.
2. Implement deterministic indicators and unit tests using fixture data.
3. Add AI explanations over validated structured outputs.
4. Add Firebase persistence, per-user rules, dashboard, and alerts.
5. Run paper-trading backtests and forward tests; publish performance with fees/slippage and drawdown.
6. Only consider live execution after a separate security and compliance review and explicit user approval.

This document is a build specification, not a live trading connection. No market feed, brokerage account, or deployment is configured by this commit.


## Binance account balances (read-only)

The optional `GET /api/trade/binance/account/balances` endpoint reads Spot wallet balances using signed Binance API requests. Configure `BINANCE_API_KEY` and `BINANCE_API_SECRET` only as Cloud Run secrets. Create a dedicated Binance API key with read-only permissions; do not enable Spot Trading, Futures, Margin, or Withdrawals, and restrict the key by IP where practical. Never put credentials in source control, chat, client-side code, or logs.

This endpoint is protected by the existing admin bearer-token middleware. It returns non-zero free/locked asset balances and an as-of timestamp. It does not place orders or initiate withdrawals. Binance account permissions are controlled at the exchange; the response includes exchange-reported account flags for visibility but the integration itself exposes no trading or withdrawal action.

## Deployment and verification status

The Binance public Spot market-data adapter and optional read-only account-balance adapter are committed. This repository work does not by itself deploy Cloud Run, configure Secret Manager, or prove a live connection. Before production use, run the TypeScript build/tests, configure Cloud Run service identity and secrets, deploy, then test the admin-protected ticker, klines, and account-balance endpoints. Live order execution remains out of scope until separately designed with explicit per-order user approval, risk limits, and audit logging.
