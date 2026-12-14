import "dotenv/config";
import { z } from "zod";
const schema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
  GOOGLE_CLOUD_PROJECT: z.string().optional(),
  FIREBASE_PROJECT_ID: z.string().optional(),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  AGENT_PERMISSION_MODE: z.literal("admin").default("admin"),
  AGENT_ADMIN_TOKEN: z.string().min(32).optional(),
  BINANCE_API_KEY: z.string().optional(),
  BINANCE_API_SECRET: z.string().optional(),
  VIDEO_GENERATION_MODE: z.enum(["disabled", "free-queue"]).default("free-queue")
});
export const config = schema.parse(process.env);
