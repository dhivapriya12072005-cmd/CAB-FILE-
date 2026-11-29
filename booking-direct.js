// PRIYA TRAVELS: "Get Estimation" sends the booking to Priya Travels automatically (no second page, no Send button):
// the server emails it and posts it to the owner's WhatsApp (CallMeBot). If the server isn't set up,
// the customer gets a one-tap "Send on WhatsApp" button instead, so no booking is lost.
"use strict";
(function () {
  const CFG = window.PRIYA_CONFIG || {};
  const digits = (v) => String(v || "").replace(/\D/g, "");
  const PHONE = digits(CFG.phone), WA = digits(CFG.whatsapp) || PHONE;
  const PHONE_SHOW = CFG.phoneDisplay || (PHONE ? "+" + PHONE : "");
  const RATE = CFG.ratePerKm || { "Sedan": 15, "Etios": 15, "SUV": 20, "Innova Crysta": 20 };

  const val = (id) => (document.getElementById(id)?.value || "").trim();
  const dmy = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
  function time12(t) {
    const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); if (!m) return t || "";
    let h = +m[1]; const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12;
    return `${h}:${m[2]} ${ap}`;
  }
  function hoursMins(min) {
    const h = Math.floor(min / 60), m = min % 60;
    return [h ? `${h} hour${h > 1 ? "s" : ""}` : "", m ? `${m} min${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ");
  }
  function bookingId() { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(100000 + (a[0] % 900000)); }

  // ---------- distance + drive time, fetched ahead of the tap ----------
  let trip = { key: "", data: null };
  function point(name) {
    const p = window.PriyaLocations && window.PriyaLocations.get ? window.PriyaLocations.get(name) : null;
    return p && isFinite(p.lat) && isFinite(p.lon) ? `${(+p.lat).toFixed(6)},${(+p.lon).toFixed(6)}` : val(name);
  }
  let timer = null;
  function prefetch() {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const from = point("pickup"), to = point("drop");
      if (!from || !to || !window.PriyaDrive) return;
      const key = from + "|" + to;
      if (trip.key === key && trip.data) return;
      trip = { key, data: null };
      try { const g = await window.PriyaDrive.get(from, to); if (trip.key === key) trip.data = g; } catch (e) { /* stays "To be confirmed" */ }
    }, 600);
  }
  ["input", "change", "loc:change"].forEach((t) => document.addEventListener(t, (e) => {
    const id = e.target && e.target.id;
    if (t === "loc:change" || id === "pickup" || id === "drop") prefetch();
  }, true));
  document.addEventListener("focusout", (e) => { if (e.target && (e.target.id === "pickup" || e.target.id === "drop")) prefetch(); }, true);

  // ---------- WhatsApp message (no fare amount: Priya Travels confirms the price) ----------
  function message(b, id) {
    const round = b.tripType === "round";
    const vehicle = RATE[b.vehicle] ? b.vehicle : "Sedan";
    const g = trip.data;
    const km = g ? (round ? g.km * 2 : g.km) : null;
    return [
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
      `*Vehicle:* ${vehicle.toUpperCase()}`,
      `*Passengers:* ${b.passengers || "Not specified"}`,
      "",
      "*💰 FARE DETAILS*",
      `*Estimated Distance:* ${km ? km + " KM" + (round ? " (both ways)" : "") : "To be confirmed"}`,
      `*Trip Duration:* ${g && g.minutes ? hoursMins(g.minutes) + (round ? " each way" : "") + " (Approx)" : "To be confirmed"}`,
      `*Rate:* ₹ ${RATE[vehicle]} per KM`,
      "*Driver Allowance:* _INCLUDED_",
      "*Toll / Permit / Parking:* EXTRA",
      "",
      `*📝 Additional Requirements:* ${b.customerRequirement ? b.customerRequirement : "None"}`,
      "",
      "*FOR CUSTOMER INTIMATION:*",
      "Toll Gate, Permit, Hill Station, Carrier Charges Extra",
      "",
      `*Any Questions Call -* ${PHONE_SHOW}`
    ].join("\n");
  }

  // ---------- send to Priya Travels automatically (email + WhatsApp alert from the server) ----------
  async function sendToServer(b, id, text) {
    const c = new AbortController(); const tm = setTimeout(() => c.abort(), 20000);
    try {
      const r = await fetch("/api/bookings", {
        method: "POST", keepalive: true, signal: c.signal,
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ id, tripType: b.tripType, pickup: b.pickup, drop: b.drop, travelDate: b.travelDate, travelTime: b.travelTime,
          returnDate: b.tripType === "round" ? b.returnDate || "" : "", vehicle: b.vehicle, customerName: b.customerName, phone: b.phone,
          passengers: b.passengers || "", customerRequirement: b.customerRequirement || "", estimate: "", message: text, website: "" })
      });
      const d = await r.json().catch(() => ({}));
      return r.ok && d.ok ? d : null;
    } catch (e) { return null; } finally { clearTimeout(tm); }
  }

  // ---------- on-page booking panel ----------
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  function panel(html) {
    let o = document.getElementById("ptSent");
    if (!o) {
      o = document.createElement("div"); o.id = "ptSent"; o.className = "pt-sent"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
      document.body.appendChild(o);
      o.addEventListener("click", (e) => { if (e.target === o || e.target.closest("[data-close]")) o.classList.remove("is-on"); });
    }
    o.innerHTML = `<div class="pt-sent-box">${html}</div>`;
    o.classList.add("is-on");
    return o;
  }
  const waIcon = () => (window.PRIYA_ICONS && window.PRIYA_ICONS.whatsapp) || "";

  let busy = false;
  // Called by app.js after the form passes its checks.
  window.PriyaBookDirect = function (b) {
    if (busy) return true;
    busy = true;
    const id = bookingId();
    panel(`<div class="pt-sent-spin"></div><h3>Sending your booking…</h3><p>Please wait a moment.</p>`);
    (async () => {
      // give the distance lookup a few seconds to finish, so the message carries it
      for (let i = 0; i < 8 && !trip.data && window.PriyaDrive; i++) await new Promise((r) => setTimeout(r, 500));
      const text = message(b, id);
      const url = `https://api.whatsapp.com/send?phone=${WA}&text=${encodeURIComponent(text)}`;
      try { sessionStorage.setItem("priyaLastBooking", JSON.stringify({ url })); } catch (e) { /* ignore */ }
      const d = await sendToServer(b, id, text);
      busy = false;
      if (d && (d.whatsapp || d.emailed)) {
        panel(`<div class="pt-sent-tick" aria-hidden="true">&#10003;</div><h3>Booking sent!</h3>
          <p>Thank you, ${esc(b.customerName)}. Your booking <b>#${esc(id)}</b> has reached Priya Travels.</p>
          <p>We'll call you on <b>${esc(b.phone)}</b> shortly to confirm your cab and fare.</p>
          <div class="pt-sent-actions"><a class="btn btn-call" href="tel:+${PHONE}">Call ${esc(PHONE_SHOW)}</a><button type="button" class="btn btn-outline" data-close>Done</button></div>`);
        try { document.getElementById("bookingForm")?.reset(); } catch (e) { /* ignore */ }
      } else {
        // Server not set up (e.g. site opened from a folder): one tap sends it on WhatsApp instead
        panel(`<h3>Send your booking on WhatsApp</h3><p>Your booking <b>#${esc(id)}</b> is ready. Tap the button and press Send in WhatsApp.</p>
          <div class="pt-sent-actions"><a class="btn btn-whatsapp" href="${esc(url)}" target="_blank" rel="noopener">${waIcon()}<span>Send on WhatsApp</span></a><button type="button" class="btn btn-outline" data-close>Close</button></div>`);
      }
    })();
    return true;
  };
})();
