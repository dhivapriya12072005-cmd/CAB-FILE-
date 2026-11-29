// ==========================================
// PRIYA TRAVELS — SITE SETTINGS (edit only this file)
// ==========================================
// 1) PHONE: the number customers call and WhatsApp. Digits only, with country code 91.
//    Example: phone: "919876543210", phoneDisplay: "98765 43210"
// 2) EMAIL: bookings are emailed by the website backend (api/ or netlify/functions/). See README-BOOKING-SETUP.txt.
//    EMAILJS below is only a backup for hosts with no backend. Leave empty if you use the backend.
// 3) MIN_BILLABLE_KM: minimum kilometres charged on short trips (0 = no minimum).
window.PRIYA_CONFIG = {
  phone: "919454513221",          // number for Call + WhatsApp (91 + 10 digits)
  phoneDisplay: "+91 94545 13221", // how it is shown on the site
  whatsapp: "",         // leave empty to use the same number as phone
  emailjs: { serviceId: "", templateId: "", publicKey: "" },
  minBillableKm: 0,
  driverBattaPerDay: 400,
  ratePerKm: { "Sedan": 15, "Etios": 15, "SUV": 20, "Innova Crysta": 20 }
};
