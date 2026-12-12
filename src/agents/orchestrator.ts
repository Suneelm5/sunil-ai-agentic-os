import { agents, isAgentId, type AgentId } from "./registry.js";
import { askOpenAI } from "../providers/openai.js";
import { permissionPolicy } from "../security/permissions.js";

const specialistInstructions: Partial<Record<AgentId, string>> = {
  content: "Create production-ready Hindi storytelling. Use a strong opening hook, clear scene headings, natural dialogue, factual humility, and a memorable ending. Return a complete episode script when asked.",
  voice: "Prepare a Hindi narration/voiceover package with exact spoken text, pronunciation guidance for English technical terms, emotion, pacing, and pause markers. Do not claim to generate audio.",
  video: "Prepare a practical video production brief: scene-by-scene shot list, approximate durations, visual prompts, transitions, B-roll, captions, and edit notes. Do not claim to render video.",
  thumbnail: "Prepare a high-CTR thumbnail brief: one clear visual idea, short readable Hindi/English text, subject placement, contrast, composition, and image-generation prompt. Do not claim to create or upload a thumbnail.",
  youtube: "Prepare YouTube metadata: 3 title options, description, tags, chapters when timings are supplied, pinned comment, and upload checklist. Do not claim to publish or access channel analytics.",
  social: "Adapt the episode into platform-specific short captions, vertical-video hooks, hashtags, and a practical posting calendar. Do not claim to publish.",
  analytics: "Analyze only metrics supplied in the request. State missing data and calculate views, watch-time, CTR, retention, and subscriber changes only when inputs permit."
};

export async function runAgent(input: { task: string; agent?: string }) {
  const requestedAgent = input.agent ?? "manager";
  if (!isAgentId(requestedAgent)) throw new Error("Unknown agent. Choose a registered agent ID.");
  const selected = requestedAgent as AgentId;
  const specialist = specialistInstructions[selected] ?? "Perform the selected specialist's task carefully and return actionable output.";
  const prompt = "Selected agent: " + selected + ". Specialist instructions: " + specialist +
    ". Agent directory: " + JSON.stringify(agents) +
    ". Permission policy: " + JSON.stringify(permissionPolicy) +
    ". User task: " + input.task;
  const result = await askOpenAI(prompt);
  return { agent: selected, permissionMode: permissionPolicy.mode, result, execution: "reasoning_only",
    note: "This endpoint generates plans and content only. It does not synthesize voice, render video, publish posts, upload to YouTube, or execute external actions. Those require separately connected services and explicit approval." };
}
