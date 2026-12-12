# Season 1 — Sunil AI Journey

## Production workflow
1. Content & Script Agent: episode outline, Hindi script, hook and call-to-action.
2. Hindi Voice Agent: narration-ready text, pronunciation and pacing notes. Audio generation is not connected.
3. Video Production Agent: shot list, scene durations, visual prompts and edit plan. Video rendering is not connected.
4. Thumbnail Agent: thumbnail concept, short text and image prompt. Design export is not connected.
5. YouTube Publishing Agent: title, description, tags and upload checklist. YouTube OAuth/API publishing is not connected.
6. Social Media Agent: platform-specific captions and short-form adaptations. Social publishing is not connected.
7. Analytics Agent: analyzes metrics supplied by the admin. YouTube Analytics API is not connected.
8. Admin review: approve every asset before any external publication.

## Season 1 episode slate
1. The Dream Begins
2. My AI Revolution
3. Building Sunil AI Agentic OS
4. Krishna: My Inspiration
5. Building My Digital Empire
6. The Online Earning Mission
7. From Tilhar to the World
8. The Grand Finale — Never Give Up

## API usage
All agent runs require the admin bearer token:
POST /api/agent/run
Authorization: Bearer <AGENT_ADMIN_TOKEN>
Content-Type: application/json

{
  "agent": "content",
  "task": "Write episode 1 in Hindi, with a 30-second opening hook and a 5-minute main script."
}

Valid production agent IDs: content, voice, video, thumbnail, youtube, social, analytics.
GET /api/agents lists all agents.

## Required integrations before full automation
- OpenAI API key stored in Google Secret Manager.
- Cloud Run service identity with only required Firestore access.
- Firebase project ID and Firestore enabled.
- YouTube OAuth consent + channel authorization for uploads and analytics.
- Separate licensed voice and video generation providers for audio/video rendering.
- Human approval gate before publishing or other consequential actions.

Never put API keys, Firebase service-account JSON, OAuth refresh tokens, or admin tokens in Git.
