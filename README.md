# Sunil AI Agentic OS

Secure limited-autonomy multi-agent developer workspace using Node.js, TypeScript, OpenAI, Google Cloud and Firebase.

## Included
- AI Manager plus specialist agent registry.
- OpenAI Responses API reasoning adapter.
- Google Cloud Storage read-only bucket-list adapter using Application Default Credentials (ADC).
- Firebase Admin initialization using ADC.
- Limited autonomy: reasoning and drafting only by default; no shell execution, deployment, IAM changes, payments, publishing, or data mutation.
- Express API, health check, CI workflow and environment template.

## Quick start
Requires Node.js 20+.

    npm install
    cp .env.example .env
    npm run dev

Set OPENAI_API_KEY in your private .env file. Never commit .env or credentials.

- Health: GET /health
- Agents: GET /api/agents
- Run: POST /api/agent/run with JSON {"task":"Explain a secure Firebase architecture","agent":"manager"}

## Google Cloud
Run `gcloud auth application-default login` and set GOOGLE_CLOUD_PROJECT. Grant only minimum read-only IAM roles. Never download or commit service-account keys.

## Firebase
Set FIREBASE_PROJECT_ID. On Cloud Run, prefer an attached service identity and ADC with narrowly scoped permissions.

## Safety
The initial agent is reasoning-only. It does not execute external actions. Sensitive actions require a separately implemented, audited human-approval workflow.


## Free AI video generation (initial integration)
- Admin-only video job intake: POST /api/video/jobs
- Admin-only job status: GET /api/video/jobs/:jobId
- Requests are saved to Firestore collection `videoJobs`.
- Defaults target 30-second, vertical 9:16 output.
- This initial commit queues prompts only. It does not render video until a free/open-source GPU worker is connected.
- No paid video API is called, no billing is enabled, and no API key is required for the queue.
- See `docs/AI-VIDEO-FREE-IMPLEMENTATION.md` for the worker plan and free-tier constraints.
