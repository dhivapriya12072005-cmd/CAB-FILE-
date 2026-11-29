// ==========================================
// PRIYA TRAVELS — BOOKING BACKEND (no database, no payment)
// Flow: booking form -> order summary with fare estimate -> Booking ID ->
//       (optional) email to the owner via EmailJS -> WhatsApp opens with the full booking.
// Settings live in assets/site-config.js.
// ==========================================
"use strict";
(function () {
  const CFG = window.PRIYA_CONFIG || {};
  const RATE = CFG.ratePerKm || { "Sedan": 15, "Etios": 15, "SUV": 20, "Innova Crysta": 20 };
  const BATTA = Number(CFG.driverBattaPerDay) || 400;
  const MIN_KM = Number(CFG.minBillableKm) || 0;
  const digits = (v) => String(v || "").replace(/\D/g, "");
  const PHONE = digits(CFG.phone), WA = digits(CFG.whatsapp) || PHONE;
  const PHONE_SHOW = CFG.phoneDisplay || (PHONE ? "+" + PHONE : "");
  const CAPACITY = { "Sedan": 4, "Etios": 4, "SUV": 6, "Innova Crysta": 7 };
  const POINTS_KEY = "priyaPoints", SENT_KEY = "priyaBookingSent";

  // ---------- 1) Home page: remember the exact map points the customer picked ----------
  const form = document.getElementById("bookingForm");
  if (form) {
    form.addEventListener("submit", () => {
      try {
        const L = window.PriyaLocations;
        sessionStorage.setItem(POINTS_KEY, JSON.stringify({ pickup: L ? L.get("pickup") : null, drop: L ? L.get("drop") : null }));
      } catch (e) { /* storage unavailable: the estimate falls back to a place lookup */ }
    }, true);
  }

  function summaryPage() {
  // ---------- 2) Order summary page ----------
  const root = document.getElementById("orderSummary");
  if (!root) return;
  const params = new URLSearchParams(location.search);
  const b = Object.fromEntries(params);
  if (!b.pickup) return;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => Number(n).toLocaleString("en-IN");
  const dmy = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
  const round = b.tripType === "round";
  const vehicle = RATE[b.vehicle] ? b.vehicle : "Sedan";
  const rate = RATE[vehicle];

  async function getJson(url, ms) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), ms || 9000);
    try { const r = await fetch(url, { signal: c.signal, headers: { Accept: "application/json" } }); if (!r.ok) throw new Error(r.status); return await r.json(); }
    finally { clearTimeout(t); }
  }
  async function geocode(q) {
    const r = await getJson(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`, 8000);
    if (!Array.isArray(r) || !r.length) throw new Error("not found");
    return { lat: +r[0].lat, lon: +r[0].lon };
  }
  // Distance + driving time: Google Maps Routes API (traffic-aware) through our /api/route.
  // If Google is unavailable, the fare still uses a real road distance (OSRM), but the driving time is shown
  // as "To be confirmed" instead of a guess.
  async function route() {
    let pts = {}; try { pts = JSON.parse(sessionStorage.getItem(POINTS_KEY) || "{}") || {}; } catch (e) { pts = {}; }
    const at = (p, text) => (p && isFinite(p.lat) && isFinite(p.lon) ? `${(+p.lat).toFixed(6)},${(+p.lon).toFixed(6)}` : text);
    if (window.PriyaDrive) {
      try {
        const g = await window.PriyaDrive.get(at(pts.pickup, b.pickup), at(pts.drop, b.drop));
        return { km: g.km, minutes: g.minutes, source: g.approx ? "approx" : "google" };
      } catch (e) { /* fall through to the road-distance fallback */ }
    }
    try {
      const a = pts.pickup && isFinite(pts.pickup.lat) ? pts.pickup : await geocode(b.pickup);
      const z = pts.drop && isFinite(pts.drop.lat) ? pts.drop : await geocode(b.drop);
      const d = await getJson(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${z.lon},${z.lat}?overview=false`, 9000);
      const r = d && d.routes && d.routes[0]; if (!r || !(r.distance > 0)) throw new Error("no route");
      return { km: Math.round(r.distance / 1000), minutes: null, source: "road" };
    } catch (e) { return null; }
  }
  function days() {
    if (!round || !b.returnDate || !b.travelDate) return 1;
    return Math.max(1, Math.round((Date.parse(b.returnDate) - Date.parse(b.travelDate)) / 86400000) + 1);
  }
  function estimate(r) {
    if (!r) return null;
    const billable = Math.max(round ? r.km * 2 : r.km, MIN_KM), dd = days();
    const base = billable * rate, batta = BATTA * dd;
    return { km: r.km, minutes: r.minutes, billable, base, days: dd, batta, total: base + batta, source: r.source };
  }
  const hm = (m) => { const h = Math.floor(m / 60), mm = m % 60; return [h ? `${h} hr` : "", mm ? `${mm} min` : ""].filter(Boolean).join(" "); };
  function bookingId() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + (a[0] % 900000)); }

  // 12-hour time like "07:30 PM"
  function time12(t) {
    const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); if (!m) return t || "";
    let h = +m[1]; const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12;
    return `${h}:${m[2]} ${ap}`;
  }
  // "2 hours 44 mins"
  function hoursMins(min) {
    const h = Math.floor(min / 60), m = min % 60;
    return [h ? `${h} hour${h > 1 ? "s" : ""}` : "", m ? `${m} min${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ");
  }
  // Booking message in the same format as the Varun One Way Taxi confirmation (WhatsApp bold = *text*, italic = _text_)
  function message(id, e) {
    const km = e ? (round ? e.km * 2 : e.km) : null;
    const L = [
      "*✅ Confirmed Booking*",
      "*Thanks for Choosing*",
      "*PRIYA TRAVELS*",
      "",
      `*Booking ID:* ${id}`,
      "",
      "*👤 CUSTOMER DETAILS*",
      `*Name:* ${b.customerName}`,
      `*Mobile:* ${b.phone}`,
      "",
      "*🚖 TRIP DETAILS*",
      `*Pickup Location:* ${b.pickup}`,
      `*Drop Location:* ${b.drop}`,
      `*Travel Date:* ${dmy(b.travelDate)}`,
      `*Pickup Time:* ${time12(b.travelTime)}`,
      ...(round && b.returnDate ? [`*Return Date:* ${dmy(b.returnDate)}`] : []),
      `*Journey Type:* ${round ? "Round Trip" : "One Way"}`,
      `*Vehicle:* ${({ "Innova Crysta": "INNOVA CRYSTA" }[vehicle] || vehicle).toUpperCase()}`,
      `*Passengers:* ${b.passengers || "Not specified"}`,
      "",
      "*💰 FARE DETAILS*",
      `*Estimated Distance:* ${km ? km + " KM" + (round ? " (both ways)" : "") : "To be confirmed"}`,
      `*Trip Duration:* ${e && e.minutes ? hoursMins(e.minutes) + (round ? " each way" : "") + " (Approx)" : "To be confirmed"}`,
      `*Rate:* ₹ ${rate} per KM`,
      "*Driver Allowance:* _INCLUDED_",
      "*Toll / Permit / Parking:* EXTRA",
      "",
      `*📝 Additional Requirements:* ${b.customerRequirement ? b.customerRequirement : "None"}`,
      "",
      "*FOR CUSTOMER INTIMATION:*",
      "Toll Gate, Permit, Hill Station, Carrier Charges Extra",
      "",
      `*Any Questions Call -* ${PHONE_SHOW}`
    ];
    return L.join("\n");
  }

  // 1) Own backend: POST /api/bookings (Netlify Function or PHP on cPanel). It only emails the booking; nothing is stored.
  // 2) If that is not available and EmailJS keys are set in site-config.js, EmailJS is used instead.
  // WhatsApp opens either way, so a booking is never lost.
  async function emailOwner(id, e, text) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 12000);
    try {
      const r = await fetch("/api/bookings", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, signal: c.signal, keepalive: true,
        body: JSON.stringify({ id, tripType: b.tripType, pickup: b.pickup, drop: b.drop, travelDate: b.travelDate, travelTime: b.travelTime,
          returnDate: round ? b.returnDate : "", vehicle, customerName: b.customerName, phone: b.phone, passengers: b.passengers || "",
          customerRequirement: b.customerRequirement || "", estimate: "", message: text, website: "" })
      });
      const data = await r.json().catch(() => ({}));
      if (r.ok && data.ok) return data.emailed ? "sent" : "skipped";
    } catch (err) { /* backend not deployed (e.g. site opened from a folder) */ }
    finally { clearTimeout(t); }
    return emailJs(id, e, text);
  }

  async function emailJs(id, e, text) {
    const k = CFG.emailjs || {};
    if (!k.serviceId || !k.templateId || !k.publicKey) return "skipped";
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 15000);
    try {
      const r = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: c.signal,
        body: JSON.stringify({ service_id: k.serviceId, template_id: k.templateId, user_id: k.publicKey, template_params: {
          subject: `New taxi booking ${id} – ${b.pickup} to ${b.drop}`, booking_id: id, message: text.replace(/\*/g, ""),
          customer_name: b.customerName, customer_phone: b.phone, pickup: b.pickup, drop: b.drop, vehicle,
          trip_type: round ? "Round trip" : "One way", travel_date: dmy(b.travelDate), travel_time: b.travelTime,
          return_date: dmy(b.returnDate), estimated_fare: "Confirmed by Priya Travels"
        } })
      });
      if (!r.ok) throw new Error("EmailJS " + r.status);
      return "sent";
    } catch (err) { console.error("Owner email failed (WhatsApp still opens):", err); return "failed"; }
    finally { clearTimeout(t); }
  }

  // ---------- UI ----------
  const card = document.createElement("div");
  card.className = "estimate-card";
  card.innerHTML = `<div class="estimate-loading"><span class="estimate-spin"></span>Working out your road distance…</div>`;
  root.after(card);

  // Replace the old email link with the real booking actions
  const actions = document.getElementById("sendEmail")?.closest(".summary-actions");
  const I = window.PRIYA_ICONS || { phone: "", whatsapp: "" };
  if (actions) {
    actions.classList.add("booking-actions");
    actions.innerHTML =
      `<button type="button" class="btn btn-whatsapp" id="confirmBooking">${I.whatsapp}<span>Confirm booking on WhatsApp</span></button>` +
      (PHONE ? `<a class="btn btn-call" href="tel:+${PHONE}">${I.phone}<span>Call ${esc(PHONE_SHOW)}</span></a>` : "") +
      `<button type="button" class="btn btn-outline" id="copyBooking">Copy details</button>`;
  }
  const status = document.createElement("p");
  status.className = "booking-status"; status.setAttribute("aria-live", "polite"); status.hidden = true;
  actions?.after(status);
  const say = (t, kind) => { status.hidden = !t; status.textContent = t || ""; status.dataset.kind = kind || ""; };

  let est = null, id = null;
  const fp = JSON.stringify([b.pickup, b.drop, b.travelDate, b.travelTime, b.returnDate, vehicle, b.customerName, b.phone, b.tripType, b.passengers || ""]);
  try { const s = JSON.parse(sessionStorage.getItem(SENT_KEY) || "null"); if (s && s.fp === fp) id = s.id; } catch (e) { /* ignore */ }
  id = id || bookingId();

  let estReady = (async () => {
    est = estimate(await route());
    card.innerHTML = est ? `
      <div class="estimate-head"><span>Trip details</span><b>Booking ID ${esc(id)}</b></div>
      <div class="estimate-grid">
        <div><span>Distance</span><b>${round ? `${est.km * 2} km` : `${est.km} km`}</b></div>
        <div><span>Travel time${est.minutes ? (est.source === "google" ? " (Google Maps)" : " (approx.)") : ""}</span><b>${est.minutes ? hm(est.minutes) + (round ? " each way" : "") : "To be confirmed"}</b></div>
        <div><span>Rate</span><b>&#8377;${rate} per km</b></div>
        <div><span>Driver batta</span><b>&#8377;${BATTA} per day</b></div>
      </div>
      <p class="estimate-note">Tolls, parking, permits and hill charges are extra. Priya Travels confirms the final fare.</p>`
    : `<div class="estimate-head"><span>Trip details</span><b>Booking ID ${esc(id)}</b></div>
       <p class="estimate-note">We couldn't calculate the road distance right now. Rate: &#8377;${rate}/km + driver batta &#8377;${BATTA}/day. Confirm on WhatsApp and our team will send the exact fare.</p>`;
  })();

  document.getElementById("copyBooking")?.addEventListener("click", async (ev) => {
    try { await navigator.clipboard.writeText(message(id, est).replace(/\*/g, "")); ev.currentTarget.textContent = "Copied!"; }
    catch (e) { say("Copy is not available in this browser.", "error"); }
  });

  // The floating WhatsApp icon on this page sends the same booking (email + WhatsApp)
  document.addEventListener("click", (ev) => {
    const fab = ev.target.closest && ev.target.closest(".pt-float .pt-wa");
    if (!fab) return;
    ev.preventDefault(); ev.stopPropagation();
    sendBooking();
  }, true);

  // WhatsApp must open straight from the customer's tap. Phones (Android Chrome especially) refuse to hand a link
  // over to the WhatsApp app if the page waits for the network first, so the email now goes out in the background.
  const waUrl = (text) => `https://api.whatsapp.com/send?phone=${WA}&text=${encodeURIComponent(text)}`;
  function sendBooking() {
    if (!WA) { say("WhatsApp number is not set yet. Please call us to book.", "error"); return; }
    const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
    const text = message(id, est);
    const url = waUrl(text);
    try { sessionStorage.setItem("priyaLastBooking", JSON.stringify({ url })); } catch (e) { /* ignore */ }
    let already = false;
    try { const s = JSON.parse(sessionStorage.getItem(SENT_KEY) || "null"); already = !!(s && s.fp === fp && s.emailed); } catch (e) { /* ignore */ }
    if (!already) {
      try { sessionStorage.setItem(SENT_KEY, JSON.stringify({ fp, id, emailed: true })); } catch (e) { /* ignore */ }
      emailOwner(id, est, text).then((mail) => {
        if (mail !== "sent") { try { sessionStorage.setItem(SENT_KEY, JSON.stringify({ fp, id, emailed: false })); } catch (e) { /* ignore */ } }
      });
    }
    say(`Booking ID ${id}. WhatsApp is opening with your booking. Press Send in WhatsApp to confirm.`, "info");
    const link = document.createElement("a"); link.href = url; link.target = "_blank"; link.rel = "noopener"; link.textContent = " Open WhatsApp again"; link.className = "booking-status-link";
    status.appendChild(link);
    if (mobile) { window.location.href = url; return; }
    const win = window.open(url, "_blank");
    if (!win) window.location.href = url; // pop-up blocked: open in this tab instead
  }
  document.getElementById("confirmBooking")?.addEventListener("click", () => sendBooking());

  // Came here from the floating WhatsApp icon on the booking form. A page can't open WhatsApp by itself,
  // so once the fare is ready we point the customer to the green button (one tap opens WhatsApp).
  let auto = false;
  try { auto = sessionStorage.getItem("priyaAutoWA") === "1"; sessionStorage.removeItem("priyaAutoWA"); } catch (e) { /* ignore */ }
  if (auto) {
    estReady.then(() => {
      const btn = document.getElementById("confirmBooking");
      say("Your booking is ready. Tap \u201cConfirm booking on WhatsApp\u201d to send it.", "info");
      if (btn) { btn.classList.add("btn-pulse"); btn.scrollIntoView({ behavior: "smooth", block: "center" }); try { btn.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
    });
  }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", summaryPage); else summaryPage();
})();
