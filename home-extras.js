// PRIYA TRAVELS — home page extras
// District and route pages link to booking.html?pickup=..&drop=..&type=.. : prefill the booking form.
"use strict";
(function () {
  // Booking page prefill: booking.html?pickup=<place>&drop=<place>&type=round|airport
  const clean = (v) => String(v || "").replace(/[^\p{L}\p{N} .,'()-]/gu, "").trim().slice(0, 60);
  function fill(id, value) {
    const el = document.getElementById(id);
    if (!el || !value) return;
    el.value = /tamil nadu|karnataka|puducherry|bengaluru|bangalore/i.test(value) ? value : value + ", Tamil Nadu";
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.blur();
    // Pick the best matching place (keeps the typed text if the search service is offline).
    if (window.PriyaLocations) setTimeout(() => window.PriyaLocations.resolveText(id), 300);
  }
  function init() {
    if (!document.getElementById("bookingForm")) return;
    let q;
    try { q = new URLSearchParams(window.location.search); } catch (e) { return; }
    const type = q.get("type");
    if (type === "round") {
      const pick = () => (typeof window.tripType === "function" ? window.tripType("round") : document.querySelector('[data-trip="round"]')?.click());
      pick(); window.addEventListener("load", pick, { once: true });
    }
    if (type === "airport") {
      const req = document.getElementById("customerRequirement");
      if (req && !req.value) req.value = "Airport transfer";
    }
    const vehicle = clean(q.get("vehicle"));
    if (vehicle) {
      const pickCab = () => document.querySelector(`[data-vehicle="${vehicle.replace(/"/g, "")}"]`)?.click();
      pickCab(); window.addEventListener("load", pickCab, { once: true });
    }
    fill("pickup", clean(q.get("pickup")));
    setTimeout(() => fill("drop", clean(q.get("drop"))), 150);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

// Service cards: gentle 3D tilt that follows the pointer (desktop only).
(function () {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll("[data-tilt3d]").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--ry", (x * 12).toFixed(2) + "deg");
      card.style.setProperty("--rx", (-y * 10).toFixed(2) + "deg");
    });
    card.addEventListener("pointerleave", () => { card.style.setProperty("--rx", "0deg"); card.style.setProperty("--ry", "0deg"); });
  });
})();

// Homepage booking form -> the dedicated booking page, with the visitor's details carried over.
(function () {
  const KEY = "priyaHandoff";
  const FIELDS = ["customerName", "phone", "pickup", "drop", "travelDate", "travelTime", "returnDate", "passengers", "customerRequirement"];
  function init() {
    const form = document.getElementById("bookingForm");
    if (!form) return;
    if (!document.body.classList.contains("booking-page")) return; // home page form now sends to WhatsApp directly
    // Booking page: restore the details from the home page.
    let d = null;
    try { d = JSON.parse(sessionStorage.getItem(KEY) || "null"); sessionStorage.removeItem(KEY); } catch (err) { d = null; }
    if (!d) return;
    const apply = () => {
      if (typeof window.tripType === "function") window.tripType(d.tripType === "round" ? "round" : "oneway");
      FIELDS.forEach((id) => { const el = document.getElementById(id); if (el && d[id]) el.value = d[id]; });
      if (d.vehicle) document.querySelector(`[data-vehicle="${String(d.vehicle).replace(/"/g, "")}"]`)?.click();
      if (window.PriyaLocations) ["pickup", "drop"].forEach((n) => { if (d[n]) window.PriyaLocations.resolveText(n); });
      document.getElementById("booking")?.scrollIntoView({ block: "start" });
      if (d.autoWA && form.checkValidity()) {
        try { sessionStorage.setItem("priyaAutoWA", "1"); } catch (err) { /* ignore */ }
        setTimeout(() => { if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event("submit", { cancelable: true })); }, 900);
      }
    };
    if (document.readyState === "complete") apply(); else window.addEventListener("load", apply, { once: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
