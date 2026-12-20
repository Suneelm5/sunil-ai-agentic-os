import { Router } from "express";
import { randomUUID } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { getFirebaseDb } from "../providers/firebase.js";
import { getApps, initializeApp, applicationDefault } from "firebase-admin/app";
import { config } from "../config.js";

export const bankingRouter = Router();
function firebaseApp() {
  return getApps()[0] ?? initializeApp({
    credential: applicationDefault(),
    projectId: config.FIREBASE_PROJECT_ID
  });
}
async function requireFirebaseUser(req: import("express").Request, res: import("express").Response, next: import("express").NextFunction) {
  const header = req.header("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ error: "Firebase ID token required." });
  try {
    const decoded = await getAuth(firebaseApp()).verifyIdToken(match[1]!, true);
    res.locals.firebaseUid = decoded.uid;
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired Firebase ID token." });
  }
}
bankingRouter.use(requireFirebaseUser);

const bankSchema = z.object({
  holderName: z.string().trim().min(2).max(100),
  bankName: z.string().trim().min(2).max(100),
  ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
  accountLast4: z.string().regex(/^\d{4}$/),
  accountType: z.enum(["savings", "current"]).default("savings")
});
bankingRouter.post("/bank-accounts", async (req, res) => {
  const parsed = bankSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid bank details.", details: parsed.error.flatten() });
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured." });
  const uid = res.locals.firebaseUid as string;
  const ref = db.collection("users").doc(uid).collection("bankAccounts").doc();
  await ref.create({
    ...parsed.data,
    status: "pending_verification",
    providerFundAccountId: null,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  return res.status(201).json({ bankId: ref.id, status: "pending_verification", message: "Saved for verification. This is not yet eligible for withdrawals." });
});

bankingRouter.get("/bank-accounts", async (_req, res) => {
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured." });
  const uid = res.locals.firebaseUid as string;
  const snap = await db.collection("users").doc(uid).collection("bankAccounts").orderBy("createdAt", "desc").limit(20).get();
  return res.json({ bankAccounts: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
});

const withdrawalSchema = z.object({
  bankId: z.string().min(1).max(128),
  amountPaise: z.number().int().min(10000).max(10000000),
  requestId: z.string().uuid()
});
bankingRouter.post("/withdrawals", async (req, res) => {
  const parsed = withdrawalSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid withdrawal request.", details: parsed.error.flatten() });
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured." });
  // Hard safety gate: no payout provider is approved/configured yet.
  // Do not reserve or debit wallet funds until a real provider adapter and
  // verified bank-account flow are deployed.
  return res.status(503).json({ error: "Payout provider is not enabled. No funds have been reserved. Complete provider approval and bank verification first." });

  const uid = res.locals.firebaseUid as string;
  const { bankId, amountPaise, requestId } = parsed.data;
  const walletRef = db.doc("wallets/" + uid);
  const bankRef = db.doc("users/" + uid + "/bankAccounts/" + bankId);
  const withdrawalRef = db.doc("withdrawals/" + uid + "_" + requestId);
  try {
    const result = await db.runTransaction(async tx => {
      const [existing, wallet, bank] = await Promise.all([tx.get(withdrawalRef), tx.get(walletRef), tx.get(bankRef)]);
      if (existing.exists) return { id: withdrawalRef.id, status: existing.get("status"), duplicate: true };
      if (!wallet.exists || !bank.exists) throw new Error("WALLET_OR_BANK_NOT_FOUND");
      if (bank.get("status") !== "verified") throw new Error("BANK_NOT_VERIFIED");
      const available = wallet.get("availablePaise");
      const reserved = wallet.get("reservedPaise") ?? 0;
      if (!Number.isSafeInteger(available) || !Number.isSafeInteger(reserved) || available < amountPaise) throw new Error("INSUFFICIENT_BALANCE");
      tx.update(walletRef, { availablePaise: available - amountPaise, reservedPaise: reserved + amountPaise, updatedAt: FieldValue.serverTimestamp() });
      tx.create(withdrawalRef, {
        uid, bankId, amountPaise, currency: "INR",
        status: "awaiting_payout_provider",
        provider: null, providerPayoutId: null,
        requestId, createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp()
      });
      tx.create(db.collection("walletLedger").doc(uid + "_" + requestId), {
        uid, type: "withdrawal_reserve", amountPaise,
        currency: "INR", withdrawalId: withdrawalRef.id,
        createdAt: FieldValue.serverTimestamp()
      });
      return { id: withdrawalRef.id, status: "awaiting_payout_provider", duplicate: false };
    });
    return res.status(202).json(result);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const messages: Record<string,string> = {
      WALLET_OR_BANK_NOT_FOUND: "Wallet or bank account not found.",
      BANK_NOT_VERIFIED: "Bank account must be verified before withdrawal.",
      INSUFFICIENT_BALANCE: "Insufficient available balance."
    };
    return res.status(code in messages ? 409 : 500).json({ error: messages[code] ?? "Withdrawal request failed." });
  }
});

bankingRouter.get("/withdrawals", async (_req, res) => {
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured." });
  const uid = res.locals.firebaseUid as string;
  const snap = await db.collection("withdrawals").where("uid", "==", uid).orderBy("createdAt", "desc").limit(50).get();
  return res.json({ withdrawals: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
});
