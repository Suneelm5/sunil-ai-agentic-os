import OpenAI from "openai";
import { config } from "../config.js";
let client: OpenAI | undefined;
export async function askOpenAI(task: string): Promise<string> {
  if (!config.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured. Add it to Cloud Run Secret Manager.");
  client ??= new OpenAI({ apiKey: config.OPENAI_API_KEY });
  const response = await client.responses.create({
    model: config.OPENAI_MODEL,
    instructions: "You are the reasoning engine for Sunil AI Agentic OS. Operate in administrator-controlled mode. The administrator must explicitly approve consequential external actions. Do not claim external access unless a connected tool returned data. Never request or reveal secrets or customer data. Never invent execution results.",
    input: task
  });
  return response.output_text;
}
