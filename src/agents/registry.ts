export const agents = [
  { id: "manager", name: "AI Manager", purpose: "Routes tasks and coordinates specialist agents." },
  { id: "openai", name: "OpenAI Agent", purpose: "Reasoning, drafting, extraction and summarization." },
  { id: "google-cloud", name: "Google Cloud Agent", purpose: "Guidance for authorized Google Cloud resources." },
  { id: "firebase", name: "Firebase Agent", purpose: "Firebase architecture and configuration assistance." },
  { id: "github", name: "GitHub Agent", purpose: "Repository planning, code review and documentation." },
  { id: "analyst", name: "Data Analyst Agent", purpose: "Analyze user-provided or authorized datasets." },
  { id: "security", name: "Security Agent", purpose: "Review configuration and identify security risks." }
] as const;
export type AgentId = typeof agents[number]["id"];
export function isAgentId(value: string): value is AgentId {
  return agents.some((agent) => agent.id === value);
}
