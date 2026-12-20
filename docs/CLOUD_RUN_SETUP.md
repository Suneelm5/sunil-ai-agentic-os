# Cloud Run automatic deployment setup

This repository deploys `main` to Cloud Run in `asia-south2` after CI build and tests pass. GitHub authenticates to Google Cloud using Workload Identity Federation (WIF); no service-account JSON key is stored in GitHub.

## 1. Create the Google Cloud resources once

Use project `flutter-ai-playground-f1e84`. Enable these APIs:

- Cloud Run Admin API (`run.googleapis.com`)
- Cloud Build API (`cloudbuild.googleapis.com`)
- Artifact Registry API (`artifactregistry.googleapis.com`)
- IAM Service Account Credentials API (`iamcredentials.googleapis.com`)
- Security Token Service API (`sts.googleapis.com`)
- Secret Manager API (`secretmanager.googleapis.com`)
- Firebase/Firestore API (`firestore.googleapis.com`)

Create two service accounts:
- Deploy identity: used by GitHub Actions to deploy the service.
- Runtime identity: attached to the Cloud Run service and used by Firebase Admin ADC.

Grant the deploy identity the minimum roles needed for source deployment: Cloud Run Admin, Service Account User on the runtime identity, and the Cloud Build/Artifact Registry permissions required by the project's source-deploy path. Do not grant Owner or Editor.

Grant the runtime identity:
- Secret Manager Secret Accessor on only the `OPENAI_API_KEY` and `AGENT_ADMIN_TOKEN` secrets.
- Cloud Datastore Viewer (or the narrower Firestore permissions required by the actual code) for read-only Firestore checks.
- Storage Object Viewer only if the agent's read-only Cloud Storage adapter is used.

Create Secret Manager secrets named exactly:
- `OPENAI_API_KEY`
- `AGENT_ADMIN_TOKEN` (value must be at least 32 characters)

Add secret values using Secret Manager or Cloud Shell prompt input. Never commit secrets or paste them into GitHub files, issues, or chat.

## 2. Configure Workload Identity Federation

Create a Workload Identity Pool and GitHub OIDC provider restricted to:
- Repository: `Suneelm5/sunil-ai-agentic-os`
- Branch: `main`

Allow that provider to impersonate the deploy service account using `roles/iam.workloadIdentityUser`. Follow Google's current GitHub Actions WIF guide for the exact pool/provider creation commands and attribute condition. Do not use a downloaded service-account key.

## 3. Add GitHub repository Actions variables

In GitHub: Settings -> Secrets and variables -> Actions -> Variables, create:

| Variable | Value |
|---|---|
| `GCP_WIF_PROVIDER` | Full provider resource name: `projects/PROJECT_NUMBER/locations/global/workloadIdentityPools/POOL_ID/providers/PROVIDER_ID` |
| `GCP_DEPLOY_SERVICE_ACCOUNT` | Deploy service-account email |
| `CLOUD_RUN_RUNTIME_SERVICE_ACCOUNT` | Runtime service-account email |

The project ID and region are already set in the workflow.

## 4. Deploy

Push a tested commit to `main`, or run the workflow manually from GitHub Actions. The workflow installs dependencies, builds TypeScript, runs tests, authenticates with WIF, deploys to Cloud Run, and checks `/health`.

The Cloud Run service is configured for public HTTP ingress so a mobile/web client can reach it. Application routes must enforce Firebase user authentication and admin authorization. Admin endpoints already use the repository's admin-token middleware; keep the token private.

## 5. Verify integrations

After deployment, check:
- `GET /health` for service health.
- Admin-protected `GET /api/integrations/status` for environment configuration.
- Admin-protected `POST /api/integrations/check` for actual OpenAI and Firestore connectivity.

A configured environment variable is not proof of a live integration. Run the explicit integration check and inspect Cloud Run logs. Confirm the app's Firebase user-authentication and CORS settings before production use.

## Important

This workflow does not create Google Cloud IAM identities, WIF pools/providers, or Secret Manager values. Those are one-time Cloud Console/Cloud Shell setup tasks. Automatic production deployment begins only after the three GitHub variables, IAM bindings, and two secrets are configured.
