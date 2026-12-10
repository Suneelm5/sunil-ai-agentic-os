import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { runAgent } from "./agents/orchestrator.js";
import { agents } from "./agents/registry.js";
import { config } from "./config.js";
import { discoverSkills } from "./skills/loader.js";
export const router = Router();

function requireAdmin(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) {
  const configured = config.AGENT_ADMIN_TOKEN;
  if (!configured) return res.status(503).json({ error: "Admin access is not configured. Set AGENT_ADMIN_TOKEN (minimum 32 characters) in the private environment." });
  const supplied = req.header("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const a = Buffer.from(supplied);
  const b = Buffer.from(configured);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return res.status(401).json({ error: "Admin authentication required." });
  next();
}

router.get("/agents", (_req, res) => res.json({ agents, permissionMode: "admin" }));
router.get("/skills", async (_req, res) => res.json({ skills: await discoverSkills(), execution: "disabled", note: "Skills are discovered as metadata only; their instructions and scripts are not automatically executed." }));
router.post("/agent/run", requireAdmin, async (req, res) => {
  const parsed = z.object({ task: z.string().min(3).max(12000), agent: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
  try { return res.json(await runAgent(parsed.data)); }
  catch (error) {
    const message = error instanceof Error ? error.message : "Agent request failed";
    return res.status(message.includes("not configured") ? 503 : 400).json({ error: message });
  }
});
