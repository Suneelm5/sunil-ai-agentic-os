# Free AI Video Generation — implementation plan

## Scope and safety
This integration is shared by Sunil AI Agentic OS and, after its project repository is identified, AI Krishna App. The first repository change adds an authenticated Firestore job intake API. It does not yet render MP4 files.

Hard constraints:
- 30-second target, vertical 9:16.
- Open-source model / free GPU runtime first.
- No paid API provider, billing account, credit purchase, or paid GPU may be enabled automatically.
- Keep the model worker separate from the Node.js API. The API only validates and queues requests.
- Store generated assets in private Firebase Storage; issue short-lived download URLs only after authorization.
- Publishing to YouTube/Facebook/Instagram remains a separate user-approved action.

## Current API
- `POST /api/video/jobs` (Bearer admin token): queues a request in Firestore `videoJobs`.
  Example body:
  ```json
  {
    "project": "sunil-ai-agentic-os",
    "prompt": "A devotional cinematic scene of Radha and Krishna in Vrindavan",
    "durationSeconds": 30,
    "aspectRatio": "9:16",
    "voice": "hi-IN-male"
  }
  ```
- `GET /api/video/jobs/:jobId` (Bearer admin token): reads job state.
- Initial status is `queued_for_free_provider`. This is not a claim that a video has rendered.

## Recommended free-first worker
1. Prototype a Gradio Space using a compatible open model such as Wan 2.2 TI2V-5B (subject to model license and GPU compatibility).
2. Prefer a Hugging Face ZeroGPU Space for low-volume testing. Free quota is limited and queue/availability are not guaranteed. A 30-second output may require multiple short clips and stitching.
3. A full Wan 2.2 14B text-to-video setup has very high GPU requirements; do not assume it will run on a normal Cloud Run CPU instance.
4. Worker claims a queued Firestore job, creates short clips, stitches them with FFmpeg, adds narration/music only from properly licensed or user-provided assets, and writes the MP4 to a private Storage bucket.
5. Worker updates Firestore status through: queued -> generating -> processing -> completed / failed.
6. Enforce per-user quotas, file-size limits, prompt validation, job timeouts, and cleanup of temporary files.

## Free-tier caveats
Hugging Face ZeroGPU is shared, quota-limited infrastructure; its current docs list a daily quota for free accounts. CPU Basic Spaces are free but do not provide a general-purpose GPU. GPU upgrades and many always-on compute options are paid. Wan 2.2 model cards/readme specify significant VRAM for larger variants. Therefore “free” means best-effort free quota or a GPU already owned by the user, not unlimited generation.

## Not yet connected
- No GPU worker / Gradio Space URL has been configured.
- No AI Krishna App repository has been supplied, so this PR cannot modify that app's source.
- No Firebase Storage upload pipeline, audio/TTS engine, or MP4 render worker has been deployed.
- No Cloud Run deployment has been triggered.
- No paid services have been enabled.

## Next required setup
Provide the AI Krishna App repository URL and a public or private Gradio Space URL that you own/control (or choose to create later). Do not share API keys or service-account JSON in chat. Add secrets only through the relevant provider's secret manager.
