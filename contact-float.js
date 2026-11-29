// PRIYA TRAVELS — floating Call and WhatsApp buttons (all pages).
// The number comes from assets/site-config.js.
"use strict";
(function () {
  const cfg = window.PRIYA_CONFIG || {};
  const digits = (v) => String(v || "").replace(/\D/g, "");
  const phone = digits(cfg.phone);
  const wa = digits(cfg.whatsapp) || phone;
  const inSub = /\/(routes|districts)\//.test(location.pathname);
  const contactPage = (inSub ? "../" : "") + "contact.html";

  const PHONE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2Z"/></svg>';
  const WA_ICON = '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path fill="currentColor" d="M16.04 3C8.86 3 3.03 8.82 3.03 16c0 2.29.6 4.53 1.74 6.5L3 29l6.68-1.75A13 13 0 0 0 16.04 29C23.2 29 29 23.18 29 16S23.2 3 16.04 3Zm0 23.67c-1.95 0-3.86-.52-5.53-1.51l-.4-.24-3.96 1.04 1.06-3.86-.26-.4A10.63 10.63 0 0 1 5.37 16c0-5.88 4.79-10.67 10.68-10.67 5.88 0 10.66 4.79 10.66 10.67 0 5.88-4.79 10.67-10.67 10.67Zm5.85-7.99c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66 0 1.57 1.14 3.08 1.3 3.3.16.21 2.25 3.43 5.45 4.81.76.33 1.36.53 1.82.67.77.24 1.46.21 2.01.13.61-.09 1.89-.77 2.15-1.52.27-.74.27-1.38.19-1.52-.08-.13-.29-.21-.61-.37Z"/></svg>';

  function build() {
    if (document.querySelector(".pt-float")) return;
    const wrap = document.createElement("div");
    wrap.className = "pt-float";
    if (document.querySelector(".mobile-cta")) wrap.classList.add("has-cta");
    const msg = encodeURIComponent("Hello Priya Travels, I would like to book a taxi.");
    const call = phone ? `tel:+${phone}` : contactPage;
    const chat = wa ? `https://wa.me/${wa}?text=${msg}` : contactPage;
    wrap.innerHTML =
      `<a class="pt-float-btn pt-call" href="${call}" aria-label="Call Priya Travels"><span class="pt-float-icon">${PHONE_ICON}</span><span class="pt-float-label">Call us</span></a>` +
      `<a class="pt-float-btn pt-wa" href="${chat}" ${wa ? 'target="_blank" rel="noopener"' : ""} aria-label="Chat with Priya Travels on WhatsApp"><span class="pt-float-icon">${WA_ICON}</span><span class="pt-float-label">WhatsApp</span></a>`;
    document.body.appendChild(wrap);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build); else build();

  // WhatsApp icon = send the booking in the full booking format (same as the summary page).
  //  - Booking page with the form filled: go to the summary, work out the fare, then WhatsApp + email automatically.
  //  - Booking form not filled: show the form and ask for the missing details.
  //  - Other pages: re-open the customer's last booking message if there is one, otherwise open the booking page.
  const home = (inSub ? "../" : "") + "booking.html";
  function toast(text) {
    let t = document.querySelector(".pt-toast");
    if (!t) { t = document.createElement("div"); t.className = "pt-toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = text; t.classList.add("is-on");
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("is-on"), 5200);
  }
  document.addEventListener("click", (ev) => {
    const btn = ev.target.closest && ev.target.closest(".pt-float .pt-wa");
    if (!btn || document.getElementById("orderSummary")) return; // the summary page handles its own icon
    ev.preventDefault();
    const form = document.getElementById("bookingForm");
    if (form) {
      if (form.checkValidity()) {
        try { sessionStorage.setItem("priyaAutoWA", "1"); } catch (e) { /* ignore */ }
        if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event("submit", { cancelable: true }));
        setTimeout(() => { try { sessionStorage.removeItem("priyaAutoWA"); } catch (e) { /* ignore */ } }, 2500); // form had an error: stay here
      } else {
        document.getElementById("booking")?.scrollIntoView({ behavior: "smooth", block: "start" });
        setTimeout(() => form.reportValidity(), 500);
        toast("Fill in your trip details, then tap WhatsApp to send your booking.");
      }
      return;
    }
    let last = null;
    try { last = JSON.parse(sessionStorage.getItem("priyaLastBooking") || "null"); } catch (e) { last = null; }
    if (last && /^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(last.url)) { window.open(last.url, "_blank", "noopener"); return; }
    window.location.href = home + "?wa=1";
  }, true);
  if (/[?&]wa=1/.test(location.search)) {
    const show = () => toast("Fill in your trip details, then tap WhatsApp to send your booking.");
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show); else show();
  }
  window.PRIYA_ICONS = { phone: PHONE_ICON, whatsapp: WA_ICON };
})();
