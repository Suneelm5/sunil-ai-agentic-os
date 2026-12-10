import { agents, isAgentId, type AgentId } from "./registry.js";
import { askOpenAI } from "../providers/openai.js";
import { permissionPolicy } from "../security/permissions.js";
export async function runAgent(input: { task: string; agent?: string }) {
  const requestedAgent = input.agent ?? "manager";
  if (!isAgentId(requestedAgent)) throw new Error("Unknown agent. Choose a registered agent ID.");
  const selected = requestedAgent as AgentId;
  const prompt = "Selected agent: " + selected + ". Agent directory: " + JSON.stringify(agents) +
    ". Permission policy: " + JSON.stringify(permissionPolicy) + ". User task: " + input.task;
  const result = await askOpenAI(prompt);
  return { agent: selected, permissionMode: permissionPolicy.mode, result, execution: "reasoning_only",
    note: "No external action was executed. Sensitive actions require a separately implemented approval workflow." };
}
