import { applicationDefault, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { config } from "../config.js";
export function getFirebaseDb() {
  if (!config.FIREBASE_PROJECT_ID) return null;
  const app = getApps()[0] ?? initializeApp({ credential: applicationDefault(), projectId: config.FIREBASE_PROJECT_ID });
  return getFirestore(app);
}
