<?php
// PRIYA TRAVELS — live driving distance and time from the Google Maps Routes API (traffic-aware).
// GET /api/route?from=<place or "lat,lng">&to=<place or "lat,lng">
// Put your key in api/config.php ('GOOGLE_MAPS_API_KEY'). The key never reaches the browser. Nothing is stored
// except a 15-minute cache of results and a small per-visitor rate limit in the server's temp folder.

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function out($code, $body, $cache = 'no-store') {
  http_response_code($code);
  header('Cache-Control: ' . $cache);
  echo json_encode($body);
  exit;
}
function clean($v) {
  $v = preg_replace('/[\x00-\x1f<>]/', ' ', (string)$v);
  return mb_substr(trim(preg_replace('/\s+/', ' ', $v)), 0, 160);
}
function waypoint($v) {
  if (preg_match('/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/', $v, $m)) {
    return ['location' => ['latLng' => ['latitude' => (float)$m[1], 'longitude' => (float)$m[2]]]];
  }
  return ['address' => preg_match('/\bindia\b/i', $v) ? $v : $v . ', India'];
}
function seconds($d) { return preg_match('/^(\d+(?:\.\d+)?)s$/', (string)$d, $m) ? (float)$m[1] : null; }

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') out(405, ['ok' => false, 'error' => 'method_not_allowed']);
$cfg = @include __DIR__ . '/config.php';
$key = is_array($cfg) ? trim($cfg['GOOGLE_MAPS_API_KEY'] ?? '') : '';
if ($key === '') out(503, ['ok' => false, 'error' => 'not_configured']);

$from = clean($_GET['from'] ?? ''); $to = clean($_GET['to'] ?? '');
if (mb_strlen($from) < 2 || mb_strlen($to) < 2) out(400, ['ok' => false, 'error' => 'missing_places']);

$tmp = sys_get_temp_dir();
// cache identical lookups for 15 minutes (fewer Google calls, faster pages)
$cacheFile = $tmp . '/priya_route_' . md5(mb_strtolower($from . '|' . $to)) . '.json';
if (is_file($cacheFile) && time() - filemtime($cacheFile) < 900) {
  $hit = json_decode((string)file_get_contents($cacheFile), true);
  if (is_array($hit) && !empty($hit['ok'])) out(200, $hit, 'public, max-age=900');
}
// rate limit: 120 lookups per 10 minutes per visitor
$ip = preg_replace('/[^0-9a-f:.]/i', '', $_SERVER['REMOTE_ADDR'] ?? 'x');
$rl = $tmp . '/priya_route_rl_' . md5($ip);
$hits = array_filter(array_map('intval', is_file($rl) ? explode(',', (string)file_get_contents($rl)) : []), fn($t) => $t > time() - 600);
if (count($hits) >= 120) out(429, ['ok' => false, 'error' => 'too_many_requests']);
$hits[] = time(); @file_put_contents($rl, implode(',', $hits));

$body = json_encode([
  'origin' => waypoint($from), 'destination' => waypoint($to),
  'travelMode' => 'DRIVE', 'routingPreference' => 'TRAFFIC_AWARE',
  'regionCode' => 'IN', 'languageCode' => 'en-IN', 'units' => 'METRIC',
]);
$headers = ['Content-Type: application/json', 'X-Goog-Api-Key: ' . $key, 'X-Goog-FieldMask: routes.duration,routes.staticDuration,routes.distanceMeters'];
$status = 0; $raw = false;
if (function_exists('curl_init')) {
  $ch = curl_init('https://routes.googleapis.com/directions/v2:computeRoutes');
  curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => $headers,
    CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12]);
  $raw = curl_exec($ch); $status = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
} else {
  $ctx = stream_context_create(['http' => ['method' => 'POST', 'header' => implode("\r\n", $headers), 'content' => $body, 'timeout' => 12, 'ignore_errors' => true]]);
  $raw = @file_get_contents('https://routes.googleapis.com/directions/v2:computeRoutes', false, $ctx);
  if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) $status = (int)$m[1];
}
if ($raw === false || $status === 0) out(502, ['ok' => false, 'error' => 'network_error']);
$data = json_decode($raw, true);
if ($status !== 200) out(502, ['ok' => false, 'error' => 'google_error', 'status' => $status, 'message' => $data['error']['message'] ?? '']);
$route = $data['routes'][0] ?? null;
$sec = $route ? seconds($route['duration'] ?? '') : null;
if (!$route || empty($route['distanceMeters']) || $sec === null) out(404, ['ok' => false, 'error' => 'no_route']);
$stat = seconds($route['staticDuration'] ?? '');
$res = ['ok' => true, 'source' => 'google', 'traffic' => true,
  'km' => (int)round($route['distanceMeters'] / 1000), 'minutes' => max(1, (int)round($sec / 60)),
  'staticMinutes' => $stat === null ? null : (int)round($stat / 60)];
@file_put_contents($cacheFile, json_encode($res));
out(200, $res, 'public, max-age=900');
