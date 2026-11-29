// PRIYA TRAVELS — booking backend for Netlify (no database, no payment).
// POST /api/bookings : checks the booking, emails it to you FIRST, then sends a WhatsApp alert to your number. Nothing is stored.
// Email is sent with Gmail (free) or Resend. Set these in Netlify > Site settings > Environment variables:
//   GMAIL_USER         = your Gmail address, e.g. yourname@gmail.com
//   GMAIL_APP_PASSWORD = the 16-letter Google App Password (NOT your normal Gmail password)
//   (or instead: RESEND_API_KEY = your Resend API key)
//   NOTIFY_EMAIL    = the email address that receives bookings (comma-separate for more than one)
//   EMAIL_FROM      = optional, e.g. "Priya Travels <bookings@yourdomain.com>" (needs a verified domain in Resend)
//   CALLMEBOT_APIKEY = optional: WhatsApp alert to your own number right after the email (see README)
//   OWNER_WHATSAPP   = optional: your WhatsApp number with country code (default +919454513221)

import nodemailer from "nodemailer";

const VEHICLES = ["Sedan", "Etios", "SUV", "Innova Crysta"];
const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const clean = (v, max = 200) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").trim().slice(0, max);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export default async (req) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "Method not allowed" });
  let body;
  try { body = await req.json(); } catch { return json(400, { ok: false, error: "Invalid request" }); }
  if (body.website) return json(200, { ok: true, emailed: false }); // hidden honeypot filled = spam bot

  const b = {
    id: /^\d{6}$/.test(String(body.id || "")) ? String(body.id) : String(Math.floor(100000 + Math.random() * 900000)),
    tripType: body.tripType === "round" ? "Round trip" : "One way",
    pickup: clean(body.pickup, 160), drop: clean(body.drop, 160),
    travelDate: clean(body.travelDate, 10), travelTime: clean(body.travelTime, 8), returnDate: clean(body.returnDate, 10),
    vehicle: VEHICLES.includes(body.vehicle) ? body.vehicle : "Sedan",
    customerName: clean(body.customerName, 80), phone: clean(body.phone, 20),
    passengers: /^[1-9]$/.test(String(body.passengers || "")) ? String(body.passengers) : "",
    customerRequirement: clean(body.customerRequirement, 600),
    estimate: clean(body.estimate, 80),
    message: clean(body.message, 4000),
  };
  const missing = ["pickup", "drop", "travelDate", "travelTime", "customerName", "phone"].filter((k) => !b[k]);
  if (missing.length) return json(400, { ok: false, error: "Please complete all required fields." });
  if (!/^[0-9+\-\s()]{8,20}$/.test(b.phone)) return json(400, { ok: false, error: "Please enter a valid phone number." });

  const key = process.env.RESEND_API_KEY, gUser = process.env.GMAIL_USER, gPass = process.env.GMAIL_APP_PASSWORD;
  const to = process.env.NOTIFY_EMAIL || gUser;
  // Booking text = the same message the customer sends on WhatsApp (*bold* and _italic_ kept as formatting)
  const text = b.message || [`Booking ID: ${b.id}`, `Name: ${b.customerName}`, `Phone: ${b.phone}`, `Pickup Location: ${b.pickup}`,
    `Drop Location: ${b.drop}`, `Vehicle Type: ${b.vehicle}`, `Passengers: ${b.passengers || "-"}`, `Journey Type: ${b.tripType}`, `Travel Date: ${b.travelDate}`, `Time: ${b.travelTime}`].join("\n");

  // 1) EMAIL FIRST
  let emailed = false, reason = "";
  if ((key || (gUser && gPass)) && to) {
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1b302a;max-width:560px">${esc(text)
      .replace(/\*([^*\n]+)\*/g, "<b>$1</b>").replace(/(^|\s)_([^_\n]+)_/g, "$1<i>$2</i>").replace(/\n/g, "<br>")}
      <p style="margin-top:18px"><a href="tel:${esc(b.phone.replace(/[^\d+]/g, ""))}" style="background:#0c8f70;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Call ${esc(b.customerName)}</a>
      &nbsp;<a href="https://wa.me/${esc(b.phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1"))}" style="color:#0c8f70">WhatsApp the customer</a></p></div>`;
    const subject = `Confirmed Booking ${b.id} – ${b.customerName} – ${b.pickup} to ${b.drop}`;
    if (gUser && gPass) {
      try {
        const mailer = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: gUser, pass: gPass.replace(/\s/g, "") } });
        await mailer.sendMail({ from: `"Priya Travels Website" <${gUser}>`, to, subject, html, text: text.replace(/[*_]/g, "") });
        emailed = true;
      } catch { reason = "email error"; }
    } else try {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.EMAIL_FROM || "Priya Travels <onboarding@resend.dev>", to: to.split(",").map((x) => x.trim()),
          subject: `Confirmed Booking ${b.id} – ${b.customerName} – ${b.pickup} to ${b.drop}`, html, text: text.replace(/[*_]/g, "") }),
      });
      emailed = r.ok; if (!r.ok) reason = "email error";
    } catch { reason = "email error"; }
  } else reason = "email not configured";

  // 2) THEN WHATSAPP to the owner's own number (CallMeBot), so the booking reaches WhatsApp even if
  //    the customer never presses Send. Optional: set CALLMEBOT_APIKEY (+ OWNER_WHATSAPP, e.g. +919454513221).
  let whatsapp = false;
  const cmbKey = process.env.CALLMEBOT_APIKEY, owner = (process.env.OWNER_WHATSAPP || "+919454513221").replace(/[^\d+]/g, "");
  if (cmbKey) {
    try {
      const msg = `🆕 New website booking\n\n${text}\n\nCustomer: ${b.customerName} ${b.phone}`;
      const r = await fetch(`https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(owner)}&apikey=${encodeURIComponent(cmbKey)}&text=${encodeURIComponent(msg.slice(0, 3500))}`);
      whatsapp = r.ok && !/error|invalid/i.test(await r.text());
    } catch { /* WhatsApp alert failed; the email and the customer's WhatsApp still have the booking */ }
  }
  return json(200, { ok: true, id: b.id, emailed, whatsapp, ...(reason ? { reason } : {}) });
};

export const config = { path: "/api/bookings" };
