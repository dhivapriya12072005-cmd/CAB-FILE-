// PRIYA TRAVELS — live driving distance and time from the Google Maps Routes API (traffic-aware).
// GET /api/route?from=<place or "lat,lng">&to=<place or "lat,lng">
// The API key stays on the server: set GOOGLE_MAPS_API_KEY in Netlify → Site configuration → Environment variables.
// Nothing is stored.

const ENDPOINT = "https://routes.googleapis.com/directions/v2:computeRoutes";
const FIELDS = "routes.duration,routes.staticDuration,routes.distanceMeters";

const json = (status, body, cache) => new Response(JSON.stringify(body), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache || "no-store" },
});
const clean = (v) => String(v || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
function waypoint(v) {
  const m = /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(v);
  if (m) return { location: { latLng: { latitude: Number(m[1]), longitude: Number(m[2]) } } };
  return { address: /\bindia\b/i.test(v) ? v : `${v}, India` };
}
const seconds = (d) => { const m = /^(\d+(?:\.\d+)?)s$/.exec(String(d || "")); return m ? Number(m[1]) : NaN; };

export default async (req) => {
  if (req.method !== "GET") return json(405, { ok: false, error: "method_not_allowed" });
  const key = process.env.GOOGLE_MAPS_API_KEY;
  if (!key) return json(503, { ok: false, error: "not_configured" });

  const allowed = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (allowed.length) {
    const from = req.headers.get("origin") || req.headers.get("referer") || "";
    if (!allowed.some((o) => from.startsWith(o))) return json(403, { ok: false, error: "forbidden" });
  }

  const url = new URL(req.url);
  const from = clean(url.searchParams.get("from")), to = clean(url.searchParams.get("to"));
  if (from.length < 2 || to.length < 2) return json(400, { ok: false, error: "missing_places" });

  try {
    const r = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
      body: JSON.stringify({
        origin: waypoint(from), destination: waypoint(to),
        travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE",
        regionCode: "IN", languageCode: "en-IN", units: "METRIC",
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return json(502, { ok: false, error: "google_error", status: r.status, message: data?.error?.message || "" });
    const route = data.routes && data.routes[0];
    const sec = seconds(route && route.duration);
    if (!route || !(route.distanceMeters > 0) || !Number.isFinite(sec)) return json(404, { ok: false, error: "no_route" });
    const stat = seconds(route.staticDuration);
    return json(200, {
      ok: true, source: "google", traffic: true,
      km: Math.round(route.distanceMeters / 1000),
      minutes: Math.max(1, Math.round(sec / 60)),
      staticMinutes: Number.isFinite(stat) ? Math.round(stat / 60) : null,
    }, "public, max-age=900");
  } catch {
    return json(502, { ok: false, error: "network_error" });
  }
};

export const config = { path: "/api/route" };
