import { createHmac } from "node:crypto";
import { config } from "../config.js";

const BASE_URL = "https://api.binance.com";

export async function getBinanceAccountBalances() {
  const apiKey = config.BINANCE_API_KEY;
  const apiSecret = config.BINANCE_API_SECRET;
  if (!apiKey || !apiSecret) {
    throw new Error("Binance account access is not configured. Add BINANCE_API_KEY and BINANCE_API_SECRET to Cloud Run Secret Manager using a read-only API key.");
  }

  const params = new URLSearchParams({
    timestamp: String(Date.now()),
    recvWindow: "5000"
  });
  const signature = createHmac("sha256", apiSecret).update(params.toString()).digest("hex");
  params.set("signature", signature);

  const response = await fetch(`${BASE_URL}/api/v3/account?${params.toString()}`, {
    headers: {
      "X-MBX-APIKEY": apiKey,
      "accept": "application/json",
      "user-agent": "Sunil-AI-Trade-Analyst/1.0"
    },
    signal: AbortSignal.timeout(10_000)
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Binance account read failed: HTTP ${response.status} ${detail.slice(0, 300)}`);
  }

  const data = await response.json() as {
    canTrade?: boolean;
    canWithdraw?: boolean;
    balances: Array<{ asset: string; free: string; locked: string }>;
  };

  return {
    provider: "Binance Spot Account (read-only request)",
    permissions: { trading: false, withdrawals: false },
    accountFlags: { exchangeReportsCanTrade: Boolean(data.canTrade), exchangeReportsCanWithdraw: Boolean(data.canWithdraw) },
    balances: data.balances
      .filter((item) => Number(item.free) > 0 || Number(item.locked) > 0)
      .map((item) => ({ asset: item.asset, free: Number(item.free), locked: Number(item.locked) })),
    asOf: new Date().toISOString(),
    note: "This endpoint only reads balances. No order placement or withdrawal endpoint is implemented."
  };
}
