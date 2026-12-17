import { Router } from "express";
import { randomUUID, createHmac, timingSafeEqual } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { getFirebaseDb } from "../providers/firebase.js";
import { config } from "../config.js";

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
  paymentGateway: config.RAZORPAY_KEY_ID && config.RAZORPAY_KEY_SECRET ? "razorpay_configured" : "not_configured",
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
      razorpayOrderId: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp()
    });
    return res.status(201).json({
      registrationId,
      fee: 5,
      currency: "INR",
      paymentStatus: "pending",
      nextStep: "Create a Razorpay order using POST /api/workshop/create-order."
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration could not be saved.";
    return res.status(503).json({ error: message });
  }
});


const orderSchema = z.object({ registrationId: z.string().regex(/^SAW-[A-F0-9]{12}$/) });
workshopRouter.post("/create-order", async (req, res) => {
  const parsed = orderSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid registrationId" });
  if (!config.RAZORPAY_KEY_ID || !config.RAZORPAY_KEY_SECRET) return res.status(503).json({ error: "Razorpay server credentials are not configured." });
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured." });
  try {
    const ref = db.collection("workshopRegistrations").doc(parsed.data.registrationId);
    const snap = await ref.get();
    if (!snap.exists || snap.get("eventId") !== EVENT_ID) return res.status(404).json({ error: "Registration not found." });
    if (snap.get("paymentStatus") === "paid") return res.status(409).json({ error: "Registration is already paid." });
    const existingOrder = snap.get("razorpayOrderId");
    if (existingOrder) return res.json({ orderId: existingOrder, amount: REGISTRATION_FEE_PAISE, currency: "INR", keyId: config.RAZORPAY_KEY_ID });
    const auth = Buffer.from(config.RAZORPAY_KEY_ID + ":" + config.RAZORPAY_KEY_SECRET).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { authorization: "Basic " + auth, "content-type": "application/json" },
      body: JSON.stringify({
        amount: REGISTRATION_FEE_PAISE,
        currency: "INR",
        receipt: parsed.data.registrationId,
        notes: { registrationId: parsed.data.registrationId, eventId: EVENT_ID }
      })
    });
    const order = await response.json() as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
    if (!response.ok || !order.id || order.amount !== REGISTRATION_FEE_PAISE || order.currency !== "INR") {
      return res.status(502).json({ error: order.error?.description ?? "Razorpay order creation failed." });
    }
    await ref.update({ razorpayOrderId: order.id, paymentProvider: "razorpay", updatedAt: FieldValue.serverTimestamp() });
    return res.status(201).json({ orderId: order.id, amount: order.amount, currency: order.currency, keyId: config.RAZORPAY_KEY_ID });
  } catch (error) {
    return res.status(502).json({ error: error instanceof Error ? error.message : "Unable to create Razorpay order." });
  }
});

const verifySchema = z.object({
  registrationId: z.string().regex(/^SAW-[A-F0-9]{12}$/),
  razorpay_payment_id: z.string().min(5).max(100),
  razorpay_order_id: z.string().startsWith("order_"),
  razorpay_signature: z.string().length(64)
});
workshopRouter.post("/verify-payment", async (req, res) => {
  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payment verification payload." });
  if (!config.RAZORPAY_KEY_SECRET) return res.status(503).json({ error: "Razorpay server secret is not configured." });
  const db = getFirebaseDb();
  if (!db) return res.status(503).json({ error: "Firebase is not configured." });
  try {
    const ref = db.collection("workshopRegistrations").doc(parsed.data.registrationId);
    const snap = await ref.get();
    if (!snap.exists || snap.get("razorpayOrderId") !== parsed.data.razorpay_order_id) return res.status(400).json({ error: "Order does not match this registration." });
    const expected = createHmac("sha256", config.RAZORPAY_KEY_SECRET)
      .update(parsed.data.razorpay_order_id + "|" + parsed.data.razorpay_payment_id)
      .digest();
    const received = Buffer.from(parsed.data.razorpay_signature, "hex");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return res.status(400).json({ error: "Invalid Razorpay payment signature." });
    await ref.update({
      paymentStatus: "signature_verified",
      registrationStatus: "payment_verification_pending",
      paymentReference: parsed.data.razorpay_payment_id,
      updatedAt: FieldValue.serverTimestamp()
    });
    return res.json({ verified: true, paymentStatus: "signature_verified", message: "Signature verified. Final paid status will be confirmed by Razorpay webhook/API status." });
  } catch (error) {
    return res.status(503).json({ error: error instanceof Error ? error.message : "Payment verification failed." });
  }
});

workshopRouter.post("/webhook", async (req, res) => {
  if (!config.RAZORPAY_WEBHOOK_SECRET) return res.status(503).json({ error: "Razorpay webhook secret is not configured." });
  const signature = req.header("x-razorpay-signature") ?? "";
  const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.from("");
  const expected = createHmac("sha256", config.RAZORPAY_WEBHOOK_SECRET).update(raw).digest();
  let received: Buffer;
  try { received = Buffer.from(signature, "hex"); } catch { return res.status(400).json({ error: "Invalid webhook signature." }); }
  if (!signature || received.length !== expected.length || !timingSafeEqual(received, expected)) return res.status(400).json({ error: "Invalid webhook signature." });
  try {
    const event = JSON.parse(raw.toString("utf8")) as { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string; amount?: number; notes?: { registrationId?: string } } } } };
    if (event.event === "payment.captured") {
      const payment = event.payload?.payment?.entity;
      const registrationId = undefined;
      if (payment?.id && payment.order_id && payment.amount === REGISTRATION_FEE_PAISE) {
        const db = getFirebaseDb();
        if (!db) return res.status(503).json({ error: "Firebase is not configured." });
        const matches = await db.collection("workshopRegistrations").where("razorpayOrderId", "==", payment.order_id).limit(1).get();
        if (!matches.empty) {
          const ref = matches.docs[0]!.ref;
          const snap = matches.docs[0]!;
          if (snap.get("paymentStatus") !== "paid") await ref.update({ paymentStatus: "paid", registrationStatus: "confirmed", paymentReference: payment.id, paidAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
        }
      }
    }
    return res.json({ received: true });
  } catch {
    return res.status(400).json({ error: "Invalid webhook payload." });
  }
});
