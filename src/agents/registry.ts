export const agents = [
  { id: "manager", name: "AI Manager", purpose: "Routes tasks and coordinates the Season 1 production workflow." },
  { id: "openai", name: "OpenAI Agent", purpose: "Reasoning, drafting, extraction and summarization." },
  { id: "content", name: "Content & Script Agent", purpose: "Create Hindi episode concepts, scripts, hooks, dialogue, descriptions and metadata." },
  { id: "voice", name: "Hindi Voice Agent", purpose: "Prepare narration scripts, pronunciation notes, pacing and voice direction; does not synthesize audio." },
  { id: "video", name: "Video Production Agent", purpose: "Create shot lists, scene plans, visual prompts, editing notes and production briefs; does not render video." },
  { id: "thumbnail", name: "Thumbnail Agent", purpose: "Prepare thumbnail concepts, text hierarchy, image prompts and design briefs." },
  { id: "youtube", name: "YouTube Publishing Agent", purpose: "Prepare titles, descriptions, tags and upload checklists; publishing requires separately authorized YouTube integration." },
  { id: "social", name: "Social Media Agent", purpose: "Adapt episodes into platform-specific captions, short-form hooks and post calendars." },
  { id: "analytics", name: "Analytics Agent", purpose: "Define KPIs and analyze metrics supplied by the administrator." },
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
