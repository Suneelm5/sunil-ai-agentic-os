import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { runAgent } from "./agents/orchestrator.js";
import { agents } from "./agents/registry.js";
import { config } from "./config.js";
import { discoverSkills } from "./skills/loader.js";
import { askOpenAI } from "./providers/openai.js";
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
