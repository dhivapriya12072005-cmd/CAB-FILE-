// PRIYA TRAVELS v9 — nav dropdowns, district explorer, 3D tilt, reveal safety net, gallery lightbox.
"use strict";
(function () {
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function ready(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }

  ready(function () {
    // ---------- 1. Nav dropdowns: hover on desktop (CSS), click/tap everywhere, Esc closes ----------
    const dds = Array.from(document.querySelectorAll(".nav-dd"));
    const close = (except) => dds.forEach((d) => { if (d !== except) { d.classList.remove("open"); d.querySelector(".nav-dd-btn")?.setAttribute("aria-expanded", "false"); } });
    dds.forEach((d) => {
      const btn = d.querySelector(".nav-dd-btn");
      btn?.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = !d.classList.contains("open");
        close(d); d.classList.toggle("open", open); btn.setAttribute("aria-expanded", String(open));
      });
    });
    document.addEventListener("click", (e) => { if (!e.target.closest(".nav-dd")) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });

    // ---------- 2. Reveal safety net: nothing stays invisible if the observer misses it ----------
    const showNear = () => document.querySelectorAll(".reveal:not(.visible)").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 1.05 && r.bottom > -40) el.classList.add("visible");
    });
    window.addEventListener("scroll", showNear, { passive: true });
    window.addEventListener("load", showNear);
    setTimeout(showNear, 900);

    // ---------- 3. 3D tilt that follows the pointer (desktop only) ----------
    if (fine && !calm) {
      document.querySelectorAll("[data-tilt]").forEach((el) => {
        el.classList.add("tilt-3d");
        el.addEventListener("pointermove", (e) => {
          const r = el.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
          el.style.setProperty("--ry", (x * 10).toFixed(2) + "deg");
          el.style.setProperty("--rx", (-y * 8).toFixed(2) + "deg");
          el.style.setProperty("--gx", ((x + 0.5) * 100).toFixed(1) + "%");
          el.style.setProperty("--gy", ((y + 0.5) * 100).toFixed(1) + "%");
        });
        el.addEventListener("pointerleave", () => { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); });
      });
    }

    // ---------- 4. 3D scroll reveal for v9 blocks ----------
    const rise = document.querySelectorAll(".fleet-card, .gal-item, .bj-step, .service-link, .ah-media, .tn-photo, .ir-stats");
    if ("IntersectionObserver" in window && !calm) {
      const io = new IntersectionObserver((es) => es.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in-view"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px" });
      rise.forEach((el) => { el.classList.add("rise-3d"); io.observe(el); });
      setTimeout(() => rise.forEach((el) => { if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add("in-view"); }), 1200);
    }

    // ---------- 5. District explorer: hover (or tap on touch) shows the floating panel; click opens the page ----------
    const ex = document.querySelector(".dx-explorer");
    if (ex) {
      const panel = ex.querySelector(".dxe-panel");
      let current = ex.querySelector(".dxe-card.is-on")?.dataset.for || "";
      const show = (slug) => {
        if (!slug || slug === current) return;
        const next = panel.querySelector(`.dxe-card[data-for="${slug}"]`);
        if (!next) return;
        panel.querySelectorAll(".dxe-card").forEach((c) => { if (c !== next) { c.classList.remove("is-on"); c.hidden = true; } });
        next.hidden = false;
        void next.offsetWidth; // restart the slide-in
        next.classList.add("is-on");
        ex.querySelectorAll(".dxe-item").forEach((i) => i.classList.toggle("is-active", i.dataset.d === slug));
        current = slug;
      };
      let touch = !fine, armed = "";
      ex.addEventListener("pointerdown", (e) => { touch = e.pointerType === "touch" || e.pointerType === "pen"; }, true);
      ex.querySelectorAll(".dxe-item").forEach((item, i) => {
        if (i === 0) item.classList.add("is-active");
        item.addEventListener("mouseenter", () => { if (!touch) show(item.dataset.d); });
        item.addEventListener("focus", () => { if (!touch) show(item.dataset.d); });
        item.addEventListener("click", (e) => {
          // Touch: first tap previews, second tap (or the panel button) opens the page.
          if (touch && armed !== item.dataset.d) {
            e.preventDefault();
            armed = item.dataset.d;
            show(item.dataset.d);
            if (window.innerWidth < 900) panel.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
          }
        });
      });
    }

    // ---------- 6. Homepage service cards: pick the trip type on the form right here ----------
    document.querySelectorAll("[data-book-type]").forEach((a) => a.addEventListener("click", (e) => {
      const form = document.getElementById("bookingForm");
      if (!form) return;
      e.preventDefault();
      const t = a.dataset.bookType;
      if (typeof window.tripType === "function") window.tripType(t === "round" ? "round" : "oneway");
      const req = document.getElementById("customerRequirement");
      if (t === "airport" && req && !req.value) req.value = "Airport transfer";
      document.getElementById("booking")?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "start" });
    }));

    // ---------- 7. Gallery lightbox ----------
    const lb = document.getElementById("lightbox");
    if (lb) {
      const im = lb.querySelector("img"), cap = lb.querySelector("figcaption");
      const shut = () => { lb.classList.remove("is-on"); setTimeout(() => { lb.hidden = true; im.src = ""; }, 250); };
      document.querySelectorAll(".gal-open").forEach((b) => b.addEventListener("click", () => {
        const thumb = b.querySelector("img");
        im.onerror = () => { im.onerror = null; im.src = thumb.currentSrc || thumb.src; };
        im.src = b.dataset.full; im.alt = thumb.alt; cap.innerHTML = b.dataset.caption;
        lb.hidden = false; requestAnimationFrame(() => lb.classList.add("is-on"));
        lb.querySelector(".lb-close").focus();
      }));
      lb.addEventListener("click", (e) => { if (e.target === lb || e.target.closest(".lb-close")) shut(); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !lb.hidden) shut(); });
    }
  });
})();
