# Deploy Sunil AI Agentic OS to Cloud Run

## Required values
- Google Cloud project ID (not the project display name)
- Cloud Run region
- Firebase project ID
- OpenAI API key
- A random administrator bearer token (at least 32 characters)

## One-time Google Cloud setup
Enable Cloud Run, Cloud Build, Artifact Registry and Secret Manager APIs. Create a dedicated Cloud Run runtime service account. Grant it only the permissions the app needs. For Firestore checks, grant the Firebase/Firestore read-only role needed for listing collections; avoid Owner or Editor.

Create secrets in Secret Manager for OPENAI_API_KEY and AGENT_ADMIN_TOKEN. Do not put either value in Git, Docker build arguments, source code, or client-side apps.

## Deploy from this repository
From the repository root, authenticate with gcloud and select the correct project:

    gcloud auth login
    gcloud config set project YOUR_GCP_PROJECT_ID
    gcloud run deploy sunil-ai-agentic-os --source . --region YOUR_REGION --service-account YOUR_RUNTIME_SERVICE_ACCOUNT --allow-unauthenticated --set-env-vars GOOGLE_CLOUD_PROJECT=YOUR_GCP_PROJECT_ID,FIREBASE_PROJECT_ID=YOUR_FIREBASE_PROJECT_ID,AGENT_PERMISSION_MODE=admin,OPENAI_MODEL=gpt-4.1-mini,CORS_ORIGIN=https://YOUR_FRONTEND_DOMAIN --set-secrets OPENAI_API_KEY=OPENAI_API_KEY:latest,AGENT_ADMIN_TOKEN=AGENT_ADMIN_TOKEN:latest

Replace every YOUR_* placeholder. --allow-unauthenticated permits the HTTP service to receive requests; privileged API routes still require the administrator bearer token. For higher security, use Cloud Run IAM authentication and an authenticated frontend/proxy instead.

## Verify
- GET /health should return status=ok.
- With the admin bearer token, GET /api/integrations/status shows configured flags.
- POST /api/integrations/check makes a small OpenAI API request and a Firestore listCollections request. This may incur OpenAI usage charges and requires Firestore IAM permission.
- POST /api/agent/run requires the administrator bearer token.

Example integration check:

    curl -X POST https://YOUR_CLOUD_RUN_URL/api/integrations/check -H "Authorization: Bearer YOUR_ADMIN_TOKEN"

## Important
The repository integration can prepare code and deployment instructions, but this ChatGPT session does not have access to your Google Cloud project or Secret Manager. No Cloud Run deployment, credential upload, or live connection test has been performed here.
