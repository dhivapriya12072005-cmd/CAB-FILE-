PRIYA TRAVELS — PROFESSIONAL HOMEPAGE REVISION

This package includes the latest homepage and Services page visual updates.

Key changes:
- Homepage uses the newly supplied scenic highway image at full image strength.
- Booking panel is moved below the scenic hero so the car and landscape stay visible.
- Parallax movement is subtle and respects reduced-motion accessibility settings.
- A thin top reading-progress line replaces the fixed side highway/car rail.
- Homepage sections use restrained scroll-reveal animations.
- Services vehicle options now use the larger 3D-style vehicle renders.
- Booking fields and existing submission flow are retained as currently implemented.

Open the extracted `priya travels` folder in VS Code and run the root `index.html` with Live Server.

The booking system is not connected to a backend/database in this revision.


HOMEPAGE DESIGN UPDATE (25 Nov 2026)
- Removed homepage utility topbar.
- Integrated transparent navigation over the scenic hero image.
- Removed white hero text card; headline and text now sit directly over the full-colour uploaded road photograph.
- Homepage booking form remains below the hero and is the first content section after the hero on mobile.
- Typography: Montserrat headings and Poppins body/UI text.
- Existing parallax and scroll reveal behavior retained; no side-car animation.


LATEST UI UPDATE (25 Nov 2026)
- Cinematic animated homepage headline reveal.
- Booking heading alignment and compact spacing refinements.
- Removed the PT mark from the homepage booking card.
- Added a responsive Routes mega menu across all pages with links to all 20 route pages and the Routes hub.
- Replaced tariff table emoji icons with the existing photorealistic vehicle renders.
- Removed brand text glow/filter effects.
- Route menu opens on click, closes on outside click/Escape, and supports mobile navigation.


PERFORMANCE + MOTION UPDATE (25 Nov 2026)
- Replaced the hero background with a car-free, compressed WebP scenic asset.
- A one-time transparent sedan arrival animation was explored in an interim revision; it is removed in the current V4 package.
- The current package preloads only the scenic hero background; the separate car layer and its preload are removed.
- Removed the blocking CSS font @import and added Google Fonts preconnect + display=swap links to HTML pages.
- Non-hero images use lazy loading and asynchronous decoding.
- Routes mega menu now opens on desktop hover and remains click/touch/keyboard accessible.
- Replaced the text glyph chevron with a centered CSS chevron and increased route text sizes for readability.
- Added restrained directional scroll reveals and focus-visible states.
- Booking validation and submission logic remains unchanged.


CINEMATIC HOMEPAGE ANIMATION UPDATE (25 Nov 2026)
- Removed the animated sedan overlay and its preload/animation styles.
- Added a video-inspired dark editorial journey section after the booking area.
- Four staggered portrait destination cards reveal as visitors scroll into view.
- Added subtle image zoom on hover/focus and responsive two-column mobile layout.
- Added four compressed WebP destination images under assets/journeys/.
- Scroll reveal uses the existing IntersectionObserver system; reduced-motion preferences are respected.
- No video is embedded, keeping the page lighter; the uploaded clip is used as a motion/design reference.


RESPONSIVE / PERFORMANCE UPDATE
- Shared responsive layout rules for desktop, laptop, tablet and mobile.
- Improved narrow-screen form, card, navigation and table behaviour.
- Optimized WebP image sizes and lazy-loaded below-the-fold vehicle images.
- Reduced layout shifts by setting the correct logo image dimensions.
