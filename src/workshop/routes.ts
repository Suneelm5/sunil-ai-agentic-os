import { Router } from "express";
import { randomUUID } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { getFirebaseDb } from "../providers/firebase.js";

export const workshopRouter = Router();
const EVENT_ID = "sunil-ai-workshop";
const REGISTRATION_FEE_PAISE = 500;

const registrationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((v) => v.toLowerCase()),
  phone: z.string().trim().regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit Indian mobile number"),
  consent: z.literal(true)
});

workshopRouter.get("/config", (_req, res) => res.json({
  eventId: EVENT_ID,
  title: "SUNIL AI WORKSHOP",
  fee: 5,
  currency: "INR",
  durationMinutes: 180,
  paymentGateway: "not_configured",
  paymentRequired: true,
  message: "Registration is created as pending payment. A confirmed seat is issued only after verified payment."
}));

workshopRouter.post("/register", async (req, res) => {
  const parsed = registrationSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid registration details", details: parsed.error.flatten() });
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured on this backend yet." });
  try {
    const registrations = db.collection("workshopRegistrations");
    const duplicate = await registrations
      .where("eventId", "==", EVENT_ID)
      .where("email", "==", parsed.data.email)
      .limit(1)
      .get();
    if (!duplicate.empty) {
      const existing = duplicate.docs[0]!;
      return res.status(409).json({
        error: "A registration already exists for this email.",
        registrationId: existing.id,
        paymentStatus: existing.get("paymentStatus")
      });
    }
    const registrationId = "SAW-" + randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase();
    await registrations.doc(registrationId).create({
      registrationId,
      eventId: EVENT_ID,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone,
      feeAmount: 5,
      feeCurrency: "INR",
      feeAmountMinor: REGISTRATION_FEE_PAISE,
      paymentStatus: "pending",
      registrationStatus: "awaiting_payment",
      paymentProvider: null,
      paymentReference: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    return res.status(201).json({
      registrationId,
      fee: 5,
      currency: "INR",
      paymentStatus: "pending",
      nextStep: "Payment checkout is not enabled yet. Do not treat this as a paid or confirmed seat."
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration could not be saved.";
    return res.status(503).json({ error: message });
  }
});

workshopRouter.get("/registrations", async (_req, res) => {
  return res.status(401).json({ error: "Admin authentication required." });
});
