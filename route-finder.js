// PRIYA TRAVELS — route finder (Explore → Popular Routes).
// Any Tamil Nadu district to any other district, plus well-known towns (Kodaikanal, Ooty, Rameswaram, Nagercoil ...)
// and the nearby cities Puducherry and Bengaluru. Understands "Salem to Madurai", "madurai - salem", "TRICHY  chennai",
// spelling variants (Trichy/Tiruchirappalli, Tuticorin/Thoothukudi ...) and small typos.
// Shows live road distance + driving time from Google Maps (via /api/route). No prices here: the fare is worked out
// on the booking page.
"use strict";
(function () {
  const DISTRICTS = window.PRIYA_DISTRICTS || [];
  const CFG = window.PRIYA_CONFIG || {};

  // Towns people search for, mapped to their district. Routing goes to the town itself, not the district HQ.
  const TOWNS = {
    mahabalipuram: ["Mahabalipuram", "chengalpattu"], mamallapuram: ["Mahabalipuram", "chengalpattu"],
    arcot: ["Arcot", "ranipet"], walajapet: ["Walajapet", "ranipet"], katpadi: ["Katpadi", "vellore"],
    yelagiri: ["Yelagiri", "tirupathur"], chidambaram: ["Chidambaram", "cuddalore"], hosur: ["Hosur", "krishnagiri"],
    hogenakkal: ["Hogenakkal", "dharmapuri"], yercaud: ["Yercaud", "salem"], "kolli hills": ["Kolli Hills", "namakkal"],
    bhavani: ["Bhavani", "erode"], ooty: ["Ooty", "the-nilgiris", "Udhagamandalam, Tamil Nadu"],
    udhagamandalam: ["Ooty", "the-nilgiris", "Udhagamandalam, Tamil Nadu"], udagamandalam: ["Ooty", "the-nilgiris", "Udhagamandalam, Tamil Nadu"],
    coonoor: ["Coonoor", "the-nilgiris"], kotagiri: ["Kotagiri", "the-nilgiris"],
    "gangaikonda cholapuram": ["Gangaikonda Cholapuram", "ariyalur"], srirangam: ["Srirangam", "trichy"],
    kumbakonam: ["Kumbakonam", "thanjavur"], tharangambadi: ["Tharangambadi", "mayiladuthurai"], tranquebar: ["Tharangambadi", "mayiladuthurai"],
    velankanni: ["Velankanni", "nagapattinam"], vailankanni: ["Velankanni", "nagapattinam"], nagore: ["Nagore", "nagapattinam"],
    karaikudi: ["Karaikudi", "sivaganga"], kodaikanal: ["Kodaikanal", "dindigul"], kodai: ["Kodaikanal", "dindigul"],
    palani: ["Palani", "dindigul"], bodinayakanur: ["Bodinayakanur", "theni"], cumbum: ["Cumbum", "theni"],
    sivakasi: ["Sivakasi", "virudhunagar"], srivilliputhur: ["Srivilliputhur", "virudhunagar"],
    rameswaram: ["Rameswaram", "ramanathapuram"], rameshwaram: ["Rameswaram", "ramanathapuram"],
    tiruchendur: ["Tiruchendur", "thoothukudi"], courtallam: ["Courtallam", "tenkasi"], kutralam: ["Courtallam", "tenkasi"],
    nagercoil: ["Nagercoil", "kanyakumari"],
  };
  // Nearby cities outside Tamil Nadu that we also serve.
  const EXTRA = [
    { s: "puducherry", n: "Puducherry", b: "Puducherry", hq: "Puducherry, India", a: ["puducherry", "pondicherry", "pondy", "pondichery", "puduchery"], x: true },
    { s: "bengaluru", n: "Bengaluru", b: "Bengaluru", hq: "Bengaluru, Karnataka", a: ["bengaluru", "bangalore", "bangaluru", "banglore", "blr"], x: true },
  ];
  // Existing route guide pages (file names use these keys).
  const ROUTE_PAGES = new Set(["bangalore-to-chennai", "chennai-to-coimbatore", "chennai-to-erode", "chennai-to-madurai", "chennai-to-nagercoil",
    "chennai-to-pondicherry", "chennai-to-salem", "chennai-to-tiruchirappalli", "chennai-to-tiruvannamalai", "chennai-to-vellore", "coimbatore-to-chennai",
    "erode-to-coimbatore", "madurai-to-chennai", "madurai-to-kodaikanal", "pondicherry-to-chennai", "salem-to-bangalore", "salem-to-coimbatore",
    "tiruchirappalli-to-chennai", "tiruchirappalli-to-salem", "vellore-to-chennai"]);
  const PAGE_KEY = { trichy: "tiruchirappalli", puducherry: "pondicherry", bengaluru: "bangalore" };

  const norm = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
  const squash = (s) => norm(s).replace(/[\s-]/g, "");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => Number(n).toLocaleString("en-IN");

  // ---- places: 38 districts + towns + 2 nearby cities -------------------------------------------------------
  const bySlug = {};
  const PLACES = [];
  DISTRICTS.forEach((d) => {
    const own = d.a.filter((al) => !TOWNS[al]);              // the district's own name variants only
    const p = { s: d.s, key: d.s, n: d.n, b: d.b, hq: d.hq, a: own, district: d.n };
    bySlug[d.s] = p; PLACES.push(p);
  });
  EXTRA.forEach((e) => { const p = { ...e, key: e.s }; bySlug[e.s] = p; PLACES.push(p); });
  const townCache = {};
  Object.entries(TOWNS).forEach(([alias, [name, ds, addr]]) => {
    const d = bySlug[ds]; if (!d) return;
    const key = squash(name);
    const p = townCache[key] || (townCache[key] = { s: ds, key: norm(name).replace(/\s+/g, "-"), n: name, b: name, hq: addr || `${name}, Tamil Nadu`, a: [], district: d.n, town: true });
    p.a.push(alias);
    if (!PLACES.includes(p)) PLACES.push(p);
  });

  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 9;
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let prev = d[0]; d[0] = i;
      for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; }
    }
    return d[b.length];
  }
  // Best place for a piece of text (exact name > prefix > small typo).
  function match(text, exactOnly) {
    const q = squash(text);
    if (q.length < 3) return null;
    let best = null, score = 99;
    PLACES.forEach((p) => p.a.forEach((alias) => {
      const a = squash(alias);
      let s = 99;
      if (a === q) s = 0;
      else if (exactOnly) s = 99;
      else if (q.length >= 4 && a.startsWith(q)) s = 1;
      else if (a.length >= 5 && q.length >= 5) { const l = lev(q, a); if (l <= (a.length > 8 ? 2 : 1)) s = 1 + l; }
      if (s < score || (s === score && best && best.town && !p.town)) { score = s; best = p; }
    }));
    return best;
  }
  // "A to B", "A - B", "A → B", "A B" (two names anywhere)
  function parse(text) {
    const q = norm(String(text).replace(/→|->|=>|–|—/g, " to "));
    if (!q) return { from: null, to: null };
    const parts = q.split(/\s+(?:to|2|till|upto)\s+|\s+-\s+/).map((x) => x.trim()).filter(Boolean);
    if (parts.length === 2) return { from: match(parts[0]), to: match(parts[1]) };
    const words = q.replace(/-/g, " ").split(" ").filter((w) => w !== "to");
    const found = [];
    for (let i = 0; i < words.length && found.length < 2; i++) {
      for (let len = 3; len >= 1; len--) {
        if (i + len > words.length) continue;
        const d = match(words.slice(i, i + len).join(" "), len > 1);
        if (d && !(found.length && found[0] === d)) { found.push(d); i += len - 1; break; }
      }
    }
    return { from: found[0] || null, to: found[1] || null };
  }
  const label = (p) => (p.town ? `${esc(p.n)} <small class="rf-dist">${esc(p.district)} district</small>` : esc(p.n));

  function init() {
    const input = document.getElementById("routeSearch");
    const box = document.getElementById("routeFinder");
    const selFrom = document.getElementById("rfFrom"), selTo = document.getElementById("rfTo"), swap = document.getElementById("rfSwap");
    const empty = document.getElementById("routeEmpty");
    if (!input || !box || !DISTRICTS.length) return;
    const optList = (arr) => arr.slice().sort((x, y) => x.n.localeCompare(y.n)).map((d) => `<option value="${d.s}">${esc(d.n)}</option>`).join("");
    const opts = '<option value="">Select district</option><optgroup label="Tamil Nadu districts">' + optList(PLACES.filter((p) => !p.town && !p.x)) +
      '</optgroup><optgroup label="Nearby cities">' + optList(PLACES.filter((p) => p.x)) + "</optgroup>";
    selFrom.innerHTML = opts; selTo.innerHTML = opts;
    const cards = Array.from(document.querySelectorAll(".route-card"));
    let token = 0, cur = { from: null, to: null };

    function render(from, to) {
      const my = ++token;
      if (!from && !to) { box.hidden = true; box.innerHTML = ""; return; }
      if (!from || !to) {
        const d = from || to;
        box.hidden = false;
        box.innerHTML = `<div class="rf-hint"><strong>${esc(d.n)}</strong> found. Add where you are going, for example &ldquo;${esc(d.n)} to ${d.s === "chennai" ? "Madurai" : "Chennai"}&rdquo;, or pick both places from the lists above.</div>`;
        return;
      }
      if (from.hq === to.hq) {
        box.hidden = false;
        box.innerHTML = `<div class="rf-hint">Pickup and drop are both <strong>${esc(from.n)}</strong>. Choose two different places, or <a href="../booking.html?pickup=${encodeURIComponent(from.b)}">book a local trip in ${esc(from.n)}</a>.</div>`;
        return;
      }
      const pageSlug = `${PAGE_KEY[from.key] || from.key}-to-${PAGE_KEY[to.key] || to.key}`;
      const guide = ROUTE_PAGES.has(pageSlug) ? `<a class="rf-link" href="${pageSlug}.html">Route guide &rarr;</a>` : "";
      const distGuide = to.x ? "" : `<a class="rf-link" href="../districts/${to.s}.html">${esc(to.district)} guide &rarr;</a>`;
      const book = `../booking.html?pickup=${encodeURIComponent(from.b)}&drop=${encodeURIComponent(to.b)}`;
      box.hidden = false;
      box.innerHTML = `
        <article class="rf-card" aria-live="polite">
          <div class="rf-head">
            <div class="rf-places">
              <span><small>Pickup</small><strong>${label(from)}</strong></span>
              <b class="rf-arrow" aria-hidden="true">&rarr;</b>
              <span><small>Drop</small><strong>${label(to)}</strong></span>
            </div>
            <div class="rf-meta"><span><small>Distance</small><strong class="rf-km">&hellip;</strong></span><span><small>Drive time</small><strong class="rf-time">&hellip;</strong></span></div>
          </div>
          <p class="rf-note rf-status">Checking the driving route&hellip;</p>
          <div class="rf-actions">
            <a class="btn" href="${book}">Book ${esc(from.n)} to ${esc(to.n)} &nearrow;</a>
            <button type="button" class="rf-link rf-rev">Reverse: ${esc(to.n)} to ${esc(from.n)}</button>
            ${guide}
            ${distGuide}
          </div>
        </article>`;
      box.querySelector(".rf-rev").addEventListener("click", () => set(to, from, true));
      const km = box.querySelector(".rf-km"), tm = box.querySelector(".rf-time"), st = box.querySelector(".rf-status");
      const fail = () => {
        km.textContent = "—"; tm.textContent = "—"; st.classList.add("is-error");
        st.textContent = "We couldn't work out the distance right now. Please try again in a moment, or call us on " + (CFG.phoneDisplay || "") + ".";
      };
      if (!window.PriyaDrive) { fail(); return; }
      window.PriyaDrive.get(from.hq, to.hq).then((v) => {
        if (my !== token) return;
        const pl = (x) => x.hq.replace(/, (Tamil Nadu|India|Karnataka)$/, "");
        km.textContent = `${v.approx ? "~" : ""}${inr(v.km)} km`; tm.textContent = `${v.approx ? "~" : ""}${window.PriyaDrive.fmt(v.minutes)}`;
        box.querySelectorAll(".rf-meta small").forEach((s, i) => { s.textContent = (i ? "Drive time" : "Distance") + (v.approx ? " (approx.)" : ""); });
        st.textContent = v.approx
          ? `Approximate road distance and drive time, ${pl(from)} to ${pl(to)}. Actual time depends on traffic and stops. Your fare is worked out on the booking page.`
          : `Road distance and driving time from Google Maps with current traffic, ${pl(from)} to ${pl(to)}. Your fare is worked out on the booking page.`;
      }).catch(() => { if (my === token) fail(); });
    }
    // Listed route cards: match on the route name only (never the description), in either direction.
    const cardNames = cards.map((c) => squash((c.dataset.search || "") + " " + (c.querySelector("h3") ? c.querySelector("h3").textContent : "")));
    function filterCards(p, raw) {
      const want = [p.from, p.to].filter(Boolean);
      let shown = 0;
      cards.forEach((c, i) => {
        let ok;
        if (!raw) ok = true;
        else if (want.length) {
          // position of each place in the route name ("chennai tiruvannamalai ..."); both must be there, in the searched order
          const at = want.map((pl) => Math.min(...pl.a.map((al) => { const k = cardNames[i].indexOf(squash(al)); return k < 0 ? Infinity : k; })));
          ok = at.every((k) => k !== Infinity) && (at.length < 2 || at[0] < at[1]);
        }
        else ok = cardNames[i].includes(squash(raw));
        c.style.display = ok ? "" : "none";
        if (ok) shown++;
      });
      return shown;
    }
    function set(from, to, writeInput) {
      cur = { from, to };
      selFrom.value = from ? from.s : ""; selTo.value = to ? to.s : "";
      if (writeInput) input.value = from && to ? `${from.n} to ${to.n}` : (from || to ? (from || to).n : "");
      render(from, to);
      const shown = filterCards({ from, to }, norm(input.value));
      if (empty) empty.style.display = (from && to) || from || to || shown || !input.value.trim() ? "none" : "block";
    }
    input.addEventListener("input", (e) => {
      e.stopImmediatePropagation(); // replaces the page's old text-only filter
      const p = parse(input.value);
      set(p.from, p.to, false);
    }, true);
    selFrom.addEventListener("change", () => set(bySlug[selFrom.value] || null, cur.to && selTo.value === cur.to.s ? cur.to : bySlug[selTo.value] || null, true));
    selTo.addEventListener("change", () => set(cur.from && selFrom.value === cur.from.s ? cur.from : bySlug[selFrom.value] || null, bySlug[selTo.value] || null, true));
    swap.addEventListener("click", () => set(cur.to, cur.from, true));
    if (input.value.trim()) input.dispatchEvent(new Event("input"));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.PriyaRouteFinder = { parse, places: PLACES };
})();
