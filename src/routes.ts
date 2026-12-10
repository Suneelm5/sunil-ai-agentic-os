import { Router } from "express";
import { z } from "zod";
import { runAgent } from "./agents/orchestrator.js";
import { agents } from "./agents/registry.js";
export const router = Router();
router.get("/agents", (_req, res) => res.json({ agents }));
router.post("/agent/run", async (req, res) => {
  const parsed = z.object({ task: z.string().min(3).max(12000), agent: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid request", details: parsed.error.flatten() });
  try { return res.json(await runAgent(parsed.data)); }
  catch (error) {
    const message = error instanceof Error ? error.message : "Agent request failed";
    return res.status(message.includes("not configured") ? 503 : 400).json({ error: message });
  }
});
