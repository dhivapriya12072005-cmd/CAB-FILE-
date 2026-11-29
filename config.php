<?php
// PRIYA TRAVELS — email settings for cPanel / Hostinger hosting.
// NOTIFY_EMAIL: where new bookings are sent.
// FROM_EMAIL:   an address on YOUR domain (create it in your hosting's Email Accounts), e.g. bookings@yourdomain.com.
//               Using a Gmail address here usually sends the email to spam or blocks it.
return [
  'NOTIFY_EMAIL' => 'dhivapriya12072005@gmail.com',
  'FROM_EMAIL'   => 'bookings@yourdomain.com',
  'FROM_NAME'    => 'Priya Travels Website',
  // GMAIL SENDING (free): put your Gmail address and a Google *App Password* here (NOT your normal Gmail password).
  // Create the App Password at https://myaccount.google.com/apppasswords (needs 2-Step Verification turned on).
  // When SMTP_PASS is filled in, bookings are sent through Gmail and FROM_EMAIL above is not used.
  'SMTP_USER'    => 'dhivapriya12072005@gmail.com',
  'SMTP_PASS'    => '',   // paste the 16-letter App Password here, e.g. 'abcd efgh ijkl mnop'
  // Google Maps Platform key with the Routes API enabled (used by api/route.php for live driving time).
  'GOOGLE_MAPS_API_KEY' => '',
  // WhatsApp alert to your own number after each booking (free CallMeBot key — see README-BOOKING-SETUP.txt).
  'CALLMEBOT_APIKEY' => '',
  'OWNER_WHATSAPP'   => '+919454513221',
];
