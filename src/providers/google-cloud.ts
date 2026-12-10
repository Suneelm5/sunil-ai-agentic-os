import { Storage } from "@google-cloud/storage";
import { config } from "../config.js";
// Uses ADC; no service-account key is stored in code.
export function createStorageClient(): Storage | null {
  if (!config.GOOGLE_CLOUD_PROJECT) return null;
  return new Storage({ projectId: config.GOOGLE_CLOUD_PROJECT });
}
export async function listBucketNames(): Promise<string[]> {
  const storage = createStorageClient();
  if (!storage) throw new Error("GOOGLE_CLOUD_PROJECT is not configured.");
  const [buckets] = await storage.getBuckets();
  return buckets.map((bucket) => bucket.name).filter((name): name is string => Boolean(name));
}
