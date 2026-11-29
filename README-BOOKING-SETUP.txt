PRIYA TRAVELS — BOOKING BACKEND AND UPLOAD GUIDE
================================================
No database. No payment. Phone / WhatsApp: +91 94545 13221

HOW A BOOKING WORKS
-------------------
1. The customer fills the booking form (home page or booking page) and taps "Get Estimation".
2. The website sends the booking to you AUTOMATICALLY (the customer does not press any Send button):
   a) an email to your Gmail (sent through Gmail with your App Password — see "GMAIL SETUP" below), and
   b) a WhatsApp message to 94545 13221 (CallMeBot — see the end of this file).
3. The customer sees "Booking sent!" with their Booking ID. No price is shown; you confirm the fare.
If the server is not set up yet, the customer gets a "Send on WhatsApp" button instead, so no booking is lost.

GMAIL SETUP (where the password goes)
-------------------------------------
Use a Google APP PASSWORD, never your normal Gmail password.
1. Sign in to your booking Gmail account > https://myaccount.google.com/security
   > turn ON "2-Step Verification".
2. Open https://myaccount.google.com/apppasswords > App name: Priya Travels > Create.
   Google shows a 16-letter password like  abcd efgh ijkl mnop . Copy it.
3. Put it on your hosting (only here — never in any .html or .js file):
   - cPanel / Hostinger: File Manager > public_html/api/config.php > Edit:
        'SMTP_USER' => 'your-gmail@gmail.com',
        'SMTP_PASS' => 'abcd efgh ijkl mnop',
     Save. (config.php is blocked from the public by .htaccess.)
   - Netlify: Site configuration > Environment variables > add
        GMAIL_USER         = your-gmail@gmail.com
        GMAIL_APP_PASSWORD = abcd efgh ijkl mnop
        NOTIFY_EMAIL       = your-gmail@gmail.com
     then Deploys > Trigger deploy.
4. Make a test booking: the email arrives in the same Gmail inbox, sent from itself.
If you ever change your Google password, the App Password stops working: create a new one and replace it.

WHERE THE SETTINGS ARE
----------------------
assets/site-config.js   phone number, rates per km, driver batta
api/config.php          email address for bookings (only for cPanel / Hostinger hosting)
Netlify settings        email address for bookings (only for Netlify hosting, see Option A)

Choose ONE way to put the website online:

OPTION A — NETLIFY (free, recommended)
--------------------------------------
The backend is the file netlify/functions/bookings.mjs. Netlify runs it for you.
Important: "drag and drop" upload on Netlify does NOT run the backend. Use GitHub or the Netlify CLI.

1. Make a free account at github.com. Create a new private repository, for example "priya-travels".
2. Upload all the files from this folder into the repository (Add file > Upload files, drag the
   whole folder contents in, Commit).
3. Make a free account at netlify.com > Add new site > Import an existing project > GitHub >
   pick the repository. Leave the build settings as they are (netlify.toml sets them) > Deploy.
4. Email setup (free): follow "GMAIL SETUP" above (Netlify part).
   (Resend still works instead if you prefer: set RESEND_API_KEY and NOTIFY_EMAIL.)
5. Your own domain (optional): Netlify > Domain management > Add a domain, then follow the DNS steps.

OPTION B — cPANEL / HOSTINGER / GODADDY (PHP hosting)
-----------------------------------------------------
The backend is the file api/bookings.php. It emails each booking through your Gmail (App Password).

1. In your hosting panel, open File Manager > public_html.
2. Upload all the files from this folder into public_html (zip it, upload the zip, then Extract).
   Make sure the hidden file .htaccess is uploaded too (it sends /api/bookings to the PHP file).
3. Open api/config.php (File Manager > Edit) and put your Gmail App Password in SMTP_PASS
   (see "GMAIL SETUP" above). NOTIFY_EMAIL is already your Gmail.
4. (Only if you do NOT use Gmail: leave SMTP_PASS empty and set FROM_EMAIL to an address on your
   own domain created in Email Accounts; the hosting's own mail service is then used.)
5. Turn on SSL (free "Let's Encrypt" / "SSL" in the panel) so the site opens with https://.
The folder netlify/ and the files netlify.toml and package.json are not needed here; you can leave them.

TEST AFTER UPLOADING
--------------------
1. Open your website on a phone. Tap the green WhatsApp button: WhatsApp should open to 94545 13221.
2. Tap the Call button: the dialler should show 94545 13221.
3. Make a test booking and tap "Get Estimation". You should see "Booking sent!".
   - Within a minute the booking email reaches your Gmail.
   - With CallMeBot set up, the WhatsApp message reaches 94545 13221 too.
4. If no email arrives:
   - Check the App Password is pasted correctly (spaces don't matter) and 2-Step Verification is on.
   - Netlify: check the environment variables and redeploy. Netlify > Logs > Functions shows errors.
   - cPanel: a few cheap hosts block outgoing port 465; ask their support to allow SMTP to smtp.gmail.com.

OTHER NOTES
-----------
- No price is shown to customers. Rates and batta (for the message) are in assets/site-config.js.
- District and service photos load from Wikimedia Commons. The Photo credits page lists each photo
  and its source; keep that page online, as the photo licences require credit.
- Nothing is stored on the server. Bookings live only in your email and WhatsApp chats.


=====================================================================
LIVE DRIVING TIME — GOOGLE MAPS (Routes API)
=====================================================================
The route search (Explore > Popular Routes), every district page ("From Chennai by road"),
every route page and the booking summary get the road distance and the driving time
(with current traffic) from Google Maps, through your own server at /api/route.
Until a key is added, those places show "Live drive time unavailable" — nothing is guessed.
Bookings keep working without the key (driving time shows "To be confirmed").

1. Google Cloud Console (console.cloud.google.com) > create/select a project > set up billing.
2. APIs & Services > Library > enable "Routes API".
3. APIs & Services > Credentials > Create credentials > API key.
   Restrict it: API restrictions = Routes API only. (It is used on the server only,
   so do NOT add website/HTTP-referrer restrictions to this key.)
4. Put the key on your hosting:
   - Netlify: Site configuration > Environment variables > add GOOGLE_MAPS_API_KEY = your key,
     then redeploy. Optional: ALLOWED_ORIGINS = https://yourdomain.com (blocks other sites).
   - cPanel / Hostinger: edit api/config.php and set 'GOOGLE_MAPS_API_KEY' => 'your key'.
5. Open /api/route?from=Chennai&to=Madurai on your site — you should see "ok":true with km and minutes.

Results are cached for 15 minutes to keep Google usage (and cost) low. Google bills Routes API
per request after the free monthly usage; set a budget alert in Google Cloud > Billing.


=====================================================================
BOOKING ALERTS: EMAIL FIRST, THEN WHATSAPP
=====================================================================
When a customer confirms a booking, this happens in this order:
  1. Your server emails the full booking to you (the address set as NOTIFY_EMAIL).
  2. Your server then sends the same booking to YOUR WhatsApp (+91 94545 13221) — optional, set up below.
  3. The customer's WhatsApp opens with the booking addressed to you; when they press Send you get it
     from the customer as well (so you can reply to them directly).
Step 2 means you get the WhatsApp alert even if the customer forgets to press Send.

Turn on the WhatsApp alert (free CallMeBot key, about 2 minutes):
  a) On the phone with WhatsApp +91 94545 13221, add the CallMeBot number +34 644 97 54 14 to contacts
     (check https://www.callmebot.com/blog/free-api-whatsapp-messages/ for the current number).
  b) Send it this WhatsApp message:  I allow callmebot to send me messages
  c) You'll get a reply: "API Activated for your phone number. Your APIKEY is 123456".
  d) Put that key on your hosting:
       - Netlify: environment variable CALLMEBOT_APIKEY = 123456   (and OWNER_WHATSAPP = +919454513221)
       - cPanel / Hostinger: api/config.php  ->  'CALLMEBOT_APIKEY' => '123456'
Note: CallMeBot's free service is for messages to your own number only (that is exactly this use).
For a fully official business setup later, use the WhatsApp Business Platform (e.g. via Twilio).
