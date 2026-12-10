# Admin setup

The API now uses an administrator bearer token for POST /api/agent/run.

1. Generate a random secret with at least 32 characters.
2. Set it as AGENT_ADMIN_TOKEN in the hosting provider's secret/environment manager.
3. Keep it out of Git, client-side code, screenshots, and logs.
4. Send requests with Authorization: Bearer <token>.
5. Rotate the token if it is exposed.

The token protects this API route; it is not a user login system or a substitute for Firebase Authentication and authorization in a future dashboard.

## Agent Skills

Skills are discovered from .agents/skills/<skill-name>/SKILL.md. The current endpoint returns only name and description metadata. It does not execute skill instructions or scripts. Review a skill before adding it.

## Current execution boundary

The agent endpoint can call the configured OpenAI model for reasoning. It does not execute shell commands, write files, deploy services, alter IAM, make payments, publish content, or send external messages. Those capabilities must be implemented individually with audit logging and approval gates.
