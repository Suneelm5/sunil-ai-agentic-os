import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { runAgent } from "./agents/orchestrator.js";
import { agents } from "./agents/registry.js";
import { config } from "./config.js";
import { discoverSkills } from "./skills/loader.js";
import { askOpenAI } from "./providers/openai.js";
import { getFirebaseDb } from "./providers/firebase.js";
import { getBinanceTicker, getBinanceKlines } from "./providers/binance-market-data.js";
import { getBinanceAccountBalances } from "./providers/binance-account.js";
import { getFirebaseDb } from "./providers/firebase.js";
export const router = Router();

function requireAdmin(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) {
  const configured = config.AGENT_ADMIN_TOKEN;
  if (!configured) return res.status(503).json({ error: "Admin access is not configured. Set AGENT_ADMIN_TOKEN (minimum 32 characters) in Cloud Run Secret Manager." });
  const supplied = req.header("authorization")?.replace(/^Bearer\\s+/i, "") ?? "";
  const a = Buffer.from(supplied);
  const b = Buffer.from(configured);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return res.status(401).json({ error: "Admin authentication required." });
  next();
}

router.get("/agents", (_req, res) => res.json({ agents, permissionMode: "admin" }));
router.get("/skills", async (_req, res) => res.json({ skills: await discoverSkills(), execution: "disabled", note: "Skills are discovered as metadata only; their instructions and scripts are not automatically executed." }));

router.get("/integrations/status", requireAdmin, (_req, res) => res.json({
  openai: { configured: Boolean(config.OPENAI_API_KEY), model: config.OPENAI_MODEL },
  firebase: { configured: Boolean(config.FIREBASE_PROJECT_ID), projectId: config.FIREBASE_PROJECT_ID ?? null, credentialSource: "Cloud Run service identity / Application Default Credentials" },
  googleCloud: { configured: Boolean(config.GOOGLE_CLOUD_PROJECT), projectId: config.GOOGLE_CLOUD_PROJECT ?? null, credentialSource: "Cloud Run service identity / Application Default Credentials" },
  adminToken: { configured: Boolean(config.AGENT_ADMIN_TOKEN) },
  note: "Configured means environment values exist; use POST /integrations/check to test live provider access."
}));

router.post("/integrations/check", requireAdmin, async (_req, res) => {
  const result: Record<string, { ok: boolean; detail: string }> = {};
  try {
    await askOpenAI("Reply with exactly: OK");
    result.openai = { ok: true, detail: "OpenAI API request succeeded." };
  } catch (error) {
    result.openai = { ok: false, detail: error instanceof Error ? error.message : "OpenAI check failed." };
  }
  try {
    const db = getFirebaseDb();
    if (!db) throw new Error("FIREBASE_PROJECT_ID is not configured.");
    await db.listCollections();
    result.firebase = { ok: true, detail: "Firebase Admin authenticated and Firestore list operation succeeded." };
  } catch (error) {
    result.firebase = { ok: false, detail: error instanceof Error ? error.message : "Firebase check failed." };
  }
  const allOk = Object.values(result).every((item) => item.ok);
  return res.status(allOk ? 200 : 503).json({ integrations: result });
});

router.post("/agent/run", requireAdmin, async (req, res) => {
  const parsed = z.object({ task: z.string().min(3).max(12000), agent: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
  try { return res.json(await runAgent(parsed.data)); }
  catch (error) {
    const message = error instanceof Error ? error.message : "Agent request failed";
    return res.status(message.includes("not configured") ? 503 : 400).json({ error: message });
  }
});


const binanceTickerQuery = z.object({ symbol: z.string().default("BTCUSDT") });
const binanceKlinesQuery = z.object({
  symbol: z.string().default("BTCUSDT"),
  interval: z.string().default("1h"),
  limit: z.coerce.number().int().min(1).max(500).default(100)
});

router.get("/trade/binance/ticker", requireAdmin, async (req, res) => {
  const parsed = binanceTickerQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Invalid query", details: parsed.error.flatten() });
  try { return res.json(await getBinanceTicker(parsed.data.symbol)); }
  catch (error) { return res.status(502).json({ error: error instanceof Error ? error.message : "Binance market data unavailable" }); }
});

router.get("/trade/binance/klines", requireAdmin, async (req, res) => {
  const parsed = binanceKlinesQuery.safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ error: "Invalid query", details: parsed.error.flatten() });
  try { return res.json(await getBinanceKlines(parsed.data.symbol, parsed.data.interval, parsed.data.limit)); }
  catch (error) { return res.status(502).json({ error: error instanceof Error ? error.message : "Binance market data unavailable" }); }
});


router.get("/trade/binance/account/balances", requireAdmin, async (_req, res) => {
  try { return res.json(await getBinanceAccountBalances()); }
  catch (error) {
    const message = error instanceof Error ? error.message : "Binance account data unavailable";
    return res.status(message.includes("not configured") ? 503 : 502).json({ error: message });
  }
});


// Free AI video job intake. This queues prompts only; it does not call a paid model.
const videoJobSchema = z.object({
  prompt: z.string().min(10).max(8000),
  durationSeconds: z.literal(30).default(30),
  aspectRatio: z.enum(["9:16"]).default("9:16"),
  voice: z.enum(["hi-IN-female", "hi-IN-male", "none"]).default("none"),
  project: z.enum(["sunil-ai-agentic-os", "ai-krishna-app"]).default("sunil-ai-agentic-os")
});

router.post("/video/jobs", requireAdmin, async (req, res) => {
  const parsed = videoJobSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid video job", details: parsed.error.flatten() });
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured. Set FIREBASE_PROJECT_ID and Cloud Run service identity first." });
  try {
    const now = new Date().toISOString();
    const doc = await db.collection("videoJobs").add({
      ...parsed.data,
      status: "queued_for_free_provider",
      provider: "open-source-free-tier",
      paidApiAllowed: false,
      billingEnabled: false,
      createdAt: now,
      updatedAt: now
    });
    return res.status(202).json({
      jobId: doc.id,
      status: "queued_for_free_provider",
      project: parsed.data.project,
      durationSeconds: parsed.data.durationSeconds,
      aspectRatio: parsed.data.aspectRatio,
      paidApiCalled: false,
      note: "Request saved. A compatible free GPU worker/Space must be connected before a video can be rendered."
    });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : "Unable to queue video job." });
  }
});

router.get("/video/jobs/:jobId", requireAdmin, async (req, res) => {
  if (!/^[A-Za-z0-9_-]{10,128}$/.test(req.params.jobId)) return res.status(400).json({ error: "Invalid job ID." });
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured." });
  try {
    const snapshot = await db.collection("videoJobs").doc(req.params.jobId).get();
    if (!snapshot.exists) return res.status(404).json({ error: "Video job not found." });
    const data = snapshot.data() ?? {};
    return res.json({ jobId: snapshot.id, ...data, paidApiCalled: false });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : "Unable to read video job." });
  }
});
