
// ==========================================
// PRIYA TRAVELS - MAIN JAVASCRIPT
// ==========================================

// Customer contact is WhatsApp/phone only (see site-config.js). Booking emails go from the server to the owner.

const RATE_PER_KM = {
  Sedan: 15,
  Etios: 15,
  SUV: 20,
  "Innova Crysta": 20
};

// ==========================================
// 1. MOBILE NAVIGATION
// ==========================================

function navToggle() {
  const links = document.querySelector(".navlinks");
  const button = document.querySelector(".menu-btn");
  if (!links) return;
  const opened = links.classList.toggle("open");
  if (button) button.setAttribute("aria-expanded", String(opened));
}

// ==========================================
// 2. ONE WAY / ROUND TRIP
// ==========================================

function tripType(type) {

  document.querySelectorAll("[data-trip]").forEach(button => {
    button.classList.toggle(
      "selected",
      button.dataset.trip === type
    );
  });

  const hidden = document.getElementById("tripType");

  if (hidden) {
    hidden.value = type;
  }

  const returnDate = document.getElementById("returnDate");

  if (returnDate) {

    const returnField = returnDate.closest(".field");

    returnField.style.display =
      type === "round" ? "block" : "none";

    returnDate.required = type === "round";
  }
}

// ==========================================
// 12-hour clock for display: "19:30" -> "7:30 PM"
function time12h(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || "");
  if (!m) return t || "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
}

// 3. GET BOOKING DETAILS
// ==========================================

function getBooking() {

  const ids = [
    "tripType",
    "pickup",
    "drop",
    "travelDate",
    "travelTime",
    "returnDate",
    "vehicle",
    "customerName",
    "phone",
    "passengers",
    "customerRequirement"
  ];

  const booking = {};

  ids.forEach(id => {

    const element = document.getElementById(id);

    if (element) {
      booking[id] = element.value.trim();
    }

  });

  return booking;
}

// ==========================================
// 4. ERROR MESSAGE
// ==========================================

function showError(message) {

  const error = document.getElementById("formError");

  if (error) {

    error.textContent = message;
    error.hidden = false;

    error.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

  }
}

// ==========================================
// 5. BOOKING FORM SUBMISSION
// ==========================================

function submitBooking(event) {

  event.preventDefault();

  const booking = getBooking();

  const error = document.getElementById("formError");

  if (error) {
    error.hidden = true;
  }

  // Required fields

  if (
    !booking.pickup ||
    !booking.drop ||
    !booking.travelDate ||
    !booking.travelTime ||
    !booking.customerName ||
    !booking.phone ||
    !booking.passengers
  ) {

    showError("Please complete all required fields.");

    return;
  }

  // Pickup and drop validation

  if (
    booking.pickup.toLowerCase() ===
    booking.drop.toLowerCase()
  ) {

    showError(
      "Pickup and drop locations must be different."
    );

    return;
  }

  // Passengers must fit the chosen cab (Sedan / Etios: 4, SUV / Innova Crysta: 7)

  const seats = { Sedan: 4, Etios: 4, SUV: 7, "Innova Crysta": 7 }[booking.vehicle] || 7;

  if (Number(booking.passengers) > seats) {

    showError(
      `A ${booking.vehicle} seats up to ${seats} passengers. Please choose an SUV or Innova Crysta for ${booking.passengers} passengers.`
    );

    return;
  }

  // Phone number validation

  if (!/^[0-9+\-\s]{8,15}$/.test(booking.phone)) {

    showError("Please enter a valid phone number.");

    return;
  }

  // Pickup date validation

  const pickupDateTime = new Date(
    booking.travelDate + "T" + booking.travelTime
  );

  if (
    Number.isNaN(pickupDateTime.getTime()) ||
    pickupDateTime < new Date()
  ) {

    showError(
      "Please choose a future pickup date and time."
    );

    return;
  }

  // Round trip return date validation

  booking.tripType =
    document.querySelector("[data-trip].selected")
      ?.dataset.trip || "oneway";

  if (booking.tripType === "round") {

    if (!booking.returnDate) {

      showError("Please select your return date.");

      return;
    }

    if (booking.returnDate < booking.travelDate) {

      showError(
        "Return date cannot be earlier than pickup date."
      );

      return;
    }
  }

  // Fare confirmation message

  booking.driverBatta = "₹400 per day (all vehicles)";
  booking.priceNote =
    "Driver batta: ₹400 per day for all vehicles. " +
    "Tolls, parking and applicable charges are extra. " +
    "Final fare will be confirmed by Priya Travels after checking route distance and vehicle availability.";

  // Store booking details

  sessionStorage.setItem(
    "priyaBooking",
    JSON.stringify(booking)
  );

  // Send straight to WhatsApp (and email the owner in the background)

  if (window.PriyaBookDirect && window.PriyaBookDirect(booking)) return;

  // Fallback: order summary page

  const params = new URLSearchParams(booking);

  window.location.href =
    "order-summary.html?" + params.toString();

}

// ==========================================
// 6. ORDER SUMMARY
// ==========================================

function renderSummary() {

  const root = document.getElementById("orderSummary");

  if (!root) return;

  const params = new URLSearchParams(location.search);

  const booking = Object.fromEntries(params);

  if (!booking.pickup) {

    root.innerHTML = `
      <p>
        No booking details found.
        Please start a new booking.
      </p>
    `;

    return;
  }

  const rows = [

    [
      "Trip type",
      booking.tripType === "round"
        ? "Round trip"
        : "One way"
    ],

    ["Pickup", booking.pickup],

    ["Destination", booking.drop],

    ["Pickup date", booking.travelDate],

    ["Pickup time", time12h(booking.travelTime)],

    ...(booking.tripType === "round"
      ? [["Return date", booking.returnDate]]
      : []),

    ["Vehicle", booking.vehicle],

    ["Passengers", booking.passengers],

    ["Name", booking.customerName],

    ["Phone", booking.phone],
    ["Driver batta", booking.driverBatta || "₹400 per day (all vehicles)"],
    ...(booking.customerRequirement
      ? [["Customer requirement", booking.customerRequirement]]
      : [])

  ];

  // Escape unsafe HTML characters

  function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, character => {

      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[character];

    });

  }

  // Display booking details

  root.innerHTML = `

    <h2>Review your booking</h2>

    <p style="color:#68746a;font-size:13px">
      Your request is ready.
      It is not confirmed until our team contacts you.
    </p>

    ${rows.map(([key, value]) => `

      <div class="summary-row">

        <span>${escapeHTML(key)}</span>

        <b>${escapeHTML(value)}</b>

      </div>

    `).join("")}

    <p style="font-size:12px;color:#68746a;margin-top:16px">

      ${escapeHTML(booking.priceNote ||
        "Fare is subject to confirmation.")}

    </p>

  `;

  // Booking is sent on WhatsApp by booking-backend.js (it also emails the owner from the server).

  const emailBody = rows
    .map(([key, value]) => `${key}: ${value}`)
    .join("\n");

  // Copy booking details

  const copyButton = document.getElementById("copyBooking");

  if (copyButton) {

    copyButton.onclick = async () => {

      try {

        await navigator.clipboard.writeText(emailBody);

        copyButton.textContent = "Copied!";

      } catch {

        alert("Copy is not available in this browser.");

      }

    };

  }

}

// ==========================================
// 7. VEHICLE SELECTION
// ==========================================

function setupVehicleSelection() {

  const buttons = document.querySelectorAll("[data-vehicle]");

  const vehicleSelect = document.getElementById("vehicle");

  buttons.forEach(button => {

    button.addEventListener("click", () => {

      buttons.forEach(item => {

        item.classList.remove("selected");

        item.setAttribute("aria-pressed", "false");

      });

      button.classList.add("selected");

      button.setAttribute("aria-pressed", "true");

      if (vehicleSelect) {

        vehicleSelect.value = button.dataset.vehicle;

      }

    });

  });

}

// ==========================================
// 8. DATE VALIDATION
// ==========================================

function setupDateValidation() {

  const today = new Date();

  const localDate = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
  ).toISOString().split("T")[0];

  const pickup = document.getElementById("travelDate");

  const returnDate = document.getElementById("returnDate");

  if (pickup) {

    pickup.min = localDate;

  }

  if (returnDate) {

    returnDate.min = localDate;

    if (pickup) {

      pickup.addEventListener("change", () => {

        returnDate.min = pickup.value || localDate;

      });

    }

  }

}

// ==========================================
// 9. SCROLL REVEAL ANIMATIONS
// ==========================================

function setupAnimations() {

  if (
    !("IntersectionObserver" in window) ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {

    return;

  }

  const elements = document.querySelectorAll(
    ".section-head, .card, .route-link, .content-grid, .price-table, .notice, " +
    ".booking-stage-heading, .journey-feature, .service-vehicle-card, " +
    ".route-content > h2, .route-content > p, .route-content > ol, " +
    ".route-hero, .route-facts, .route-vehicle-grid, .related-routes, " +
    ".contact-card, .tariff-intro, .service-intro, .footer-grid > div, " +
    ".cinematic-story-head, .cinematic-route-card"
  );

  elements.forEach((element, index) => {
    element.classList.add("reveal");
    const direction = index % 3;
    element.classList.add(
      direction === 0 ? "reveal-from-left" :
      direction === 1 ? "reveal-from-up" : "reveal-from-right"
    );
    if (index % 4 === 1) element.classList.add("reveal-delay");
  });

  const observer = new IntersectionObserver(entries => {

    entries.forEach(entry => {

      if (entry.isIntersecting) {

        entry.target.classList.add("visible");

        observer.unobserve(entry.target);

      }

    });

  }, {
    threshold: 0.12
  });

  elements.forEach(element => observer.observe(element));

}



// ==========================================
// 11. SUBTLE SCENIC PARALLAX + SCROLL PROGRESS
// ==========================================
function setupHeroParallax() {
  const hero = document.querySelector('.scenic-hero');
  if (!hero || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let queued = false;
  const update = () => {
    const rect = hero.getBoundingClientRect();
    const offset = Math.max(-24, Math.min(92, -rect.top * 0.14));
    hero.style.setProperty('--hero-parallax-offset', `${offset.toFixed(1)}px`);
    queued = false;
  };
  const onScroll = () => {
    if (!queued) {
      queued = true;
      window.requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}

function setupScrollProgress() {
  if (document.querySelector('.scroll-progress')) return;
  const bar = document.createElement('div');
  bar.className = 'scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<span></span>';
  document.body.appendChild(bar);
  const fill = bar.querySelector('span');
  let queued = false;
  const update = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / max));
    fill.style.transform = `scaleX(${progress})`;
    queued = false;
  };
  const onScroll = () => {
    if (!queued) {
      queued = true;
      window.requestAnimationFrame(update);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  update();
}

// ==========================================
// 10. ROUTES MEGA MENU (CLICK + KEYBOARD)
// ==========================================
function setupRoutesMegaMenu() {
  const dropdowns = Array.from(document.querySelectorAll(".routes-dropdown"));
  if (!dropdowns.length) return;

  const closeDropdown = dropdown => {
    dropdown.classList.remove("is-open");
    const toggle = dropdown.querySelector(".nav-dropdown-toggle");
    const menu = dropdown.querySelector(".routes-mega-menu");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    if (menu) menu.setAttribute("aria-hidden", "true");
  };

  const openDropdown = dropdown => {
    dropdowns.forEach(other => { if (other !== dropdown) closeDropdown(other); });
    dropdown.classList.add("is-open");
    const toggle = dropdown.querySelector(".nav-dropdown-toggle");
    const menu = dropdown.querySelector(".routes-mega-menu");
    if (toggle) toggle.setAttribute("aria-expanded", "true");
    if (menu) menu.setAttribute("aria-hidden", "false");
  };

  const hoverCapable = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 801px)").matches;

  dropdowns.forEach(dropdown => {
    const toggle = dropdown.querySelector(".nav-dropdown-toggle");
    const menu = dropdown.querySelector(".routes-mega-menu");
    if (!toggle || !menu) return;

    // Desktop: open when the pointer enters the Routes control or its mega menu.
    if (hoverCapable) {
      dropdown.addEventListener("pointerenter", () => openDropdown(dropdown));
      dropdown.addEventListener("pointerleave", () => closeDropdown(dropdown));
      toggle.addEventListener("focus", () => openDropdown(dropdown));
      dropdown.addEventListener("focusout", () => {
        window.setTimeout(() => {
          if (!dropdown.contains(document.activeElement)) closeDropdown(dropdown);
        }, 0);
      });
    }

    // Click remains available for touch, keyboard, and users who prefer it.
    toggle.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      const shouldOpen = hoverCapable || !dropdown.classList.contains("is-open");
      if (shouldOpen) openDropdown(dropdown);
      else closeDropdown(dropdown);
    });

    menu.addEventListener("click", event => event.stopPropagation());
    menu.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        closeDropdown(dropdown);
        document.querySelector(".navlinks")?.classList.remove("open");
        document.querySelector(".menu-btn")?.setAttribute("aria-expanded", "false");
      });
    });
  });

  document.addEventListener("click", event => {
    if (!event.target.closest(".routes-dropdown")) dropdowns.forEach(closeDropdown);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") dropdowns.forEach(closeDropdown);
  });
}

// ==========================================
// 10. INITIALIZE WEBSITE
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

  // Quiet, scroll-linked polish: hero parallax and reading progress
  setupHeroParallax();
  setupScrollProgress();
  setupRoutesMegaMenu();

  // Trip selection

  document.querySelectorAll("[data-trip]").forEach(button => {

    button.addEventListener("click", () => {

      tripType(button.dataset.trip);

    });

  });

  // Vehicle selection

  setupVehicleSelection();

  // Date validation

  setupDateValidation();

  // Animations

  setupAnimations();

  // Close mobile menu after navigation

  document.querySelectorAll(".navlinks a").forEach(link => {

    link.addEventListener("click", () => {

      document.querySelector(".navlinks")?.classList.remove("open");
      document.querySelector(".menu-btn")?.setAttribute("aria-expanded", "false");

    });

  });

  // Booking form

  const form = document.getElementById("bookingForm");

  if (form) {

    form.addEventListener("submit", submitBooking);

  }

  // Order summary

  renderSummary();

});

// ==========================================
// BOOKING BACKEND (Netlify): save the request and show a booking ID.
// If the backend can't be reached (e.g. site opened from a folder),
// the button falls back to opening the customer's email app as before.
// ==========================================

// Booking send is handled by assets/booking-backend.js (backend email + WhatsApp).
