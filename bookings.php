<?php
// PRIYA TRAVELS — booking backend for cPanel / Hostinger (PHP). No database, no payment.
// POST /api/bookings : checks the booking and emails it to you with PHP mail(). Nothing is stored.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out($status, $data) { http_response_code($status); echo json_encode($data); exit; }
function clean($v, $max = 200) { $v = preg_replace('/[\x00-\x08\x0B-\x1F\x7F]/u', ' ', (string)($v ?? '')); return mb_substr(trim($v), 0, $max); }
function header_safe($v) { return str_replace(["\r", "\n"], ' ', $v); }

// Send through Gmail (smtp.gmail.com, SSL port 465) with an App Password. No extra libraries needed.
function gmail_send($user, $pass, $fromName, $to, $subject, $html) {
  $fp = @stream_socket_client('ssl://smtp.gmail.com:465', $errno, $errstr, 15);
  if (!$fp) return false;
  stream_set_timeout($fp, 15);
  $read = function () use ($fp) { $r = ''; while (($l = fgets($fp, 515)) !== false) { $r .= $l; if (strlen($l) < 4 || $l[3] === ' ') break; } return $r; };
  $cmd = function ($c, $ok) use ($fp, $read) { if ($c !== null) fwrite($fp, $c . "\r\n"); $r = $read(); return strpos($r, (string)$ok) === 0; };
  $rcpts = array_filter(array_map('trim', explode(',', $to)));
  $ok = $cmd(null, 220) && $cmd('EHLO priyatravels', 250) && $cmd('AUTH LOGIN', 334)
     && $cmd(base64_encode($user), 334) && $cmd(base64_encode(str_replace(' ', '', $pass)), 235)
     && $cmd('MAIL FROM:<' . $user . '>', 250);
  foreach ($rcpts as $r) $ok = $ok && $cmd('RCPT TO:<' . header_safe($r) . '>', 250);
  if ($ok && $cmd('DATA', 354)) {
    $msg = 'From: =?UTF-8?B?' . base64_encode($fromName) . '?= <' . $user . ">\r\n" .
      'To: ' . implode(', ', $rcpts) . "\r\n" .
      'Subject: =?UTF-8?B?' . base64_encode($subject) . "?=\r\n" .
      'Date: ' . date('r') . "\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" .
      chunk_split(base64_encode($html));
    $ok = $cmd($msg . "\r\n.", 250);
  } else $ok = false;
  $cmd('QUIT', 221); fclose($fp);
  return $ok;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['ok' => false, 'error' => 'Method not allowed']);
$raw = file_get_contents('php://input', false, null, 0, 20000);
$body = json_decode($raw, true);
if (!is_array($body)) out(400, ['ok' => false, 'error' => 'Invalid request']);
if (!empty($body['website'])) out(200, ['ok' => true, 'emailed' => false]); // honeypot: spam bot

// Simple flood guard: max 5 bookings per visitor per 10 minutes (uses a temp file, not a database).
$ip = hash('sha256', $_SERVER['REMOTE_ADDR'] ?? 'x');
$lock = sys_get_temp_dir() . '/pt_rate_' . substr($ip, 0, 24);
$hits = array_filter(explode(',', @file_get_contents($lock) ?: ''), fn($t) => $t && (time() - (int)$t) < 600);
if (count($hits) >= 5) out(429, ['ok' => false, 'error' => 'Too many requests. Please call or WhatsApp us.']);
$hits[] = time(); @file_put_contents($lock, implode(',', $hits));

$vehicles = ['Sedan', 'Etios', 'SUV', 'Innova Crysta'];
$b = [
  'id'          => preg_match('/^\d{6}$/', (string)($body['id'] ?? '')) ? (string)$body['id'] : (string)random_int(100000, 999999),
  'tripType'    => (($body['tripType'] ?? '') === 'round') ? 'Round trip' : 'One way',
  'pickup'      => clean($body['pickup'] ?? '', 160),
  'drop'        => clean($body['drop'] ?? '', 160),
  'travelDate'  => clean($body['travelDate'] ?? '', 10),
  'travelTime'  => clean($body['travelTime'] ?? '', 8),
  'returnDate'  => clean($body['returnDate'] ?? '', 10),
  'vehicle'     => in_array($body['vehicle'] ?? '', $vehicles, true) ? $body['vehicle'] : 'Sedan',
  'customerName'=> clean($body['customerName'] ?? '', 80),
  'phone'       => clean($body['phone'] ?? '', 20),
  'passengers'  => preg_match('/^[1-9]$/', (string)($body['passengers'] ?? '')) ? (string)$body['passengers'] : '',
  'requirement' => clean($body['customerRequirement'] ?? '', 600),
  'estimate'    => clean($body['estimate'] ?? '', 80),
  'message'     => mb_substr(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', ' ', (string)($body['message'] ?? '')), 0, 4000),
];
foreach (['pickup', 'drop', 'travelDate', 'travelTime', 'customerName', 'phone'] as $k)
  if ($b[$k] === '') out(400, ['ok' => false, 'error' => 'Please complete all required fields.']);
if (!preg_match('/^[0-9+\-\s()]{8,20}$/', $b['phone'])) out(400, ['ok' => false, 'error' => 'Please enter a valid phone number.']);

$cfg = require __DIR__ . '/config.php';
// Email = the same booking message the customer sends on WhatsApp (*bold* and _italic_ kept as formatting)
$text = trim($b['message']) !== '' ? $b['message'] : implode("\n", [
  "*Booking ID:* {$b['id']}", "*Name:* {$b['customerName']}", "*Phone:* {$b['phone']}",
  "*Pickup Location:* {$b['pickup']}", "*Drop Location:* {$b['drop']}", "*Vehicle Type:* {$b['vehicle']}", "*Passengers:* {$b['passengers']}",
  "*Journey Type:* {$b['tripType']}", "*Travel Date:* {$b['travelDate']}", "*Time:* {$b['travelTime']}",
]);
$h = htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
$h = preg_replace('/\*([^*\n]+)\*/u', '<b>$1</b>', $h);
$h = preg_replace('/(^|\s)_([^_\n]+)_/u', '$1<i>$2</i>', $h);
$h = nl2br($h);
$tel = preg_replace('/[^\d+]/', '', $b['phone']);
$waNum = preg_replace('/\D/', '', $b['phone']); if (strlen($waNum) === 10) $waNum = '91' . $waNum;
$html = '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1b302a;max-width:560px">' . $h .
  '<p style="margin-top:18px"><a href="tel:' . htmlspecialchars($tel) . '" style="background:#0c8f70;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Call ' .
  htmlspecialchars($b['customerName']) . '</a> &nbsp;<a href="https://wa.me/' . $waNum . '" style="color:#0c8f70">WhatsApp the customer</a></p></div>';
$subject = header_safe("Confirmed Booking {$b['id']} – {$b['customerName']} – {$b['pickup']} to {$b['drop']}");
$headers = [
  'From: ' . header_safe($cfg['FROM_NAME']) . ' <' . header_safe($cfg['FROM_EMAIL']) . '>',
  'MIME-Version: 1.0',
  'Content-Type: text/html; charset=UTF-8',
  'X-Mailer: PriyaTravels',
];
// 1) EMAIL FIRST
if (trim($cfg['SMTP_PASS'] ?? '') !== '' && trim($cfg['SMTP_USER'] ?? '') !== '') {
  $sent = gmail_send(trim($cfg['SMTP_USER']), trim($cfg['SMTP_PASS']), $cfg['FROM_NAME'] ?? 'Priya Travels Website', $cfg['NOTIFY_EMAIL'], $subject, $html);
} else {
  $sent = @mail($cfg['NOTIFY_EMAIL'], '=?UTF-8?B?' . base64_encode($subject) . '?=', $html, implode("\r\n", $headers));
}

// 2) THEN WHATSAPP alert to your own number (CallMeBot) — optional, set CALLMEBOT_APIKEY in config.php
$wa = false;
$cmb = trim($cfg['CALLMEBOT_APIKEY'] ?? '');
if ($cmb !== '') {
  $owner = preg_replace('/[^\d+]/', '', $cfg['OWNER_WHATSAPP'] ?? '+919454513221');
  $msg = "🆕 New website booking\n\n" . $text . "\n\nCustomer: " . $b['customerName'] . ' ' . $b['phone'];
  $url = 'https://api.callmebot.com/whatsapp.php?phone=' . urlencode($owner) . '&apikey=' . urlencode($cmb) . '&text=' . urlencode(mb_substr($msg, 0, 3500));
  if (function_exists('curl_init')) {
    $ch = curl_init($url); curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10]);
    $res = curl_exec($ch); $wa = $res !== false && curl_getinfo($ch, CURLINFO_HTTP_CODE) === 200 && !preg_match('/error|invalid/i', $res); curl_close($ch);
  } else {
    $res = @file_get_contents($url, false, stream_context_create(['http' => ['timeout' => 10]]));
    $wa = $res !== false && !preg_match('/error|invalid/i', $res);
  }
}
out(200, ['ok' => true, 'id' => $b['id'], 'emailed' => (bool)$sent, 'whatsapp' => $wa]);
