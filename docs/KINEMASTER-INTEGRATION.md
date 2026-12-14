# KineMaster Video Workflow Integration

This repository does not have a supported public KineMaster editing API integration. The supported first implementation is an Android share/export workflow: AI Krishna or Sunil AI Agentic OS prepares media, the Android app shares selected media to KineMaster, the user edits and exports an MP4, and the exported file is uploaded to Firebase Storage for the publishing workflow.

## Workflow

1. Create a video job in the app with a title, caption, source media references, and target platforms.
2. Download or open the selected media on the Android device.
3. Share the media to KineMaster using Android's Sharesheet. Do not assume KineMaster is installed or that it accepts every media type.
4. The user edits the project in KineMaster and exports an MP4.
5. The user returns to the app and selects the exported MP4.
6. Upload the MP4 to a private Firebase Storage location; store job metadata in Firestore.
7. Queue publishing separately. Require the user to review the final video and confirm before any social post is published.

## Android share intent (Kotlin)

Use Android's Sharesheet instead of a private KineMaster deep link. The receiving app is selected by the user, and the platform decides which installed apps can handle the MIME type.

```kotlin
fun shareVideoToEditor(activity: Activity, contentUri: Uri) {
    val shareIntent = Intent(Intent.ACTION_SEND).apply {
        type = "video/*"
        putExtra(Intent.EXTRA_STREAM, contentUri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    activity.startActivity(Intent.createChooser(shareIntent, "Edit video with"))
}
```

For multiple source assets, share selected files using `Intent.ACTION_SEND_MULTIPLE` with a list of content URIs and the correct MIME type. Use a `FileProvider`; never expose raw filesystem paths or grant broad storage access.

## Firestore metadata suggestion

Collection: `videoJobs/{jobId}`

```json
{
  "title": "Bhajan video",
  "status": "ready_for_editing",
  "sourceMedia": [
    { "storagePath": "video-jobs/JOB_ID/source/cover.jpg", "contentType": "image/jpeg" }
  ],
  "editedVideo": null,
  "targetPlatforms": ["youtube", "facebook", "instagram"],
  "createdAt": "server timestamp",
  "updatedAt": "server timestamp",
  "ownerUid": "Firebase Auth UID"
}
```

After export, set `editedVideo` to an object containing the private Storage path, content type `video/mp4`, file size, and duration. Store Storage paths rather than public download URLs. Use Firebase Authentication and Firestore/Storage Security Rules so users can access only their own jobs; admin actions must be server-side.

## Export and handoff

- Ask the user to export MP4 from KineMaster.
- In the app, open Android's system file picker for the exported MP4.
- Upload the selected file to Firebase Storage.
- Save the Storage path and mark the job `ready_to_publish`.
- Require explicit user approval before publishing to any connected social account.

## Important limitations

- This workflow does not control KineMaster's timeline, effects, rendering, or export programmatically.
- A `.kine` project file is an optional project backup; it is not a substitute for a rendered MP4.
- KineMaster Free may apply plan-specific export limitations or branding. Check the current app UI before promising a clean export.
- Do not store API keys, admin tokens, Firebase service-account JSON, bank details, or social OAuth tokens in the Android app or this repository.
- This document is an implementation guide. It does not mean the mobile app, Firebase rules, or Cloud Run service have already been deployed.
