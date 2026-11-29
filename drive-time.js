// PRIYA TRAVELS — driving distance + time.
// 1) Live: Google Maps Routes API (traffic-aware) through our own /api/route (needs the backend + Google key).
// 2) If Google can't answer (e.g. site opened locally, key not set yet): an APPROXIMATE figure —
//    road distance from OpenStreetMap routing, and time worked out from that distance at typical
//    Tamil Nadu road speeds. Approximate results are always marked { approx: true } and shown as "approx.".
"use strict";
(function () {
  const KEY = "priyaDrive2:";
  const TTL = 15 * 60 * 1000;
  const fmt = (min) => {
    const h = Math.floor(min / 60), m = Math.round(min % 60);
    return [h ? `${h} hr` : "", m ? `${m} min` : ""].filter(Boolean).join(" ") || "under 1 min";
  };
  const store = {
    get(id) { try { const c = JSON.parse(sessionStorage.getItem(id) || "null"); return c && Date.now() - c.t < TTL ? c.v : null; } catch (e) { return null; } },
    set(id, v) { try { sessionStorage.setItem(id, JSON.stringify({ t: Date.now(), v })); } catch (e) { /* ignore */ } },
  };
  function getJson(url, ms, opts) {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), ms);
    return fetch(url, Object.assign({ signal: ctl.signal, headers: { Accept: "application/json" } }, opts || {}))
      .then((r) => r.json().catch(() => ({})).then((j) => ({ ok: r.ok, j })))
      .finally(() => clearTimeout(timer));
  }

  // ---- 1) Google Maps (live) ----
  function google(from, to) {
    return getJson(`/api/route?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, 15000).then(({ ok, j }) => {
      if (!ok || !j.ok || !(j.km > 0) || !(j.minutes > 0)) throw new Error(j.error || "route_unavailable");
      return { km: j.km, minutes: j.minutes, approx: false };
    });
  }

  // ---- 2) Approximate (no Google) ----
  function geocode(place) {
    const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(place);
    if (m) return Promise.resolve({ lat: +m[1], lon: +m[2] });
    const id = "priyaGeo:" + place.toLowerCase().trim();
    const hit = store.get(id); if (hit) return Promise.resolve(hit);
    const q = /india/i.test(place) ? place : `${place}, India`;
    return getJson(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`, 9000)
      .then(({ j }) => {
        const r = Array.isArray(j) && j[0];
        if (!r) throw new Error("place_not_found");
        const v = { lat: +r.lat, lon: +r.lon }; store.set(id, v); return v;
      });
  }
  const rad = (x) => (x * Math.PI) / 180;
  const crowKm = (a, b) => {
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  };
  // Typical door-to-door average speeds on Tamil Nadu roads (towns, ghats and short stops included).
  const speed = (km) => (km < 60 ? 38 : km < 150 ? 45 : km < 300 ? 50 : 55);
  function approximate(from, to) {
    return Promise.all([geocode(from), geocode(to)]).then(([a, b]) =>
      getJson(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`, 9000)
        .then(({ j }) => { const r = j && j.routes && j.routes[0]; if (!r || !(r.distance > 0)) throw new Error("no_road_route"); return r.distance / 1000; })
        .catch(() => crowKm(a, b) * 1.25) // last resort: straight line + typical road detour
        .then((km) => ({ km: Math.max(1, Math.round(km)), minutes: Math.max(5, Math.round((km / speed(km)) * 60)), approx: true })));
  }

  const pending = {};
  function get(from, to) {
    const id = KEY + String(from).toLowerCase().trim() + "|" + String(to).toLowerCase().trim();
    const hit = store.get(id); if (hit) return Promise.resolve(hit);
    if (pending[id]) return pending[id];
    pending[id] = google(from, to)
      .catch(() => approximate(from, to))
      .then((v) => { store.set(id, v); return v; })
      .finally(() => { delete pending[id]; });
    return pending[id];
  }

  // <strong data-drive-from="Chennai, Tamil Nadu" data-drive-to="Salem, Tamil Nadu">…</strong>
  function auto() {
    document.querySelectorAll("[data-drive-from][data-drive-to]").forEach((el) => {
      el.textContent = "Checking distance…";
      el.classList.add("is-loading");
      get(el.dataset.driveFrom, el.dataset.driveTo)
        .then((v) => {
          el.textContent = `${v.approx ? "approx. " : ""}${v.km.toLocaleString("en-IN")} km · ${v.approx ? "~" : ""}${fmt(v.minutes)}`;
          el.title = v.approx ? "Approximate road distance and drive time" : "Driving distance and time from Google Maps, with current traffic";
          el.classList.remove("is-loading");
        })
        .catch(() => { el.textContent = "Distance unavailable right now"; el.classList.remove("is-loading"); el.classList.add("is-unavailable"); });
    });
  }
  window.PriyaDrive = { get, fmt };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auto); else auto();
})();
