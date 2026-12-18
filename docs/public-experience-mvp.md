# Public Experience MVP

## Routes

- `/` — premium public landing page with supported course categories, featured courses, approved teachers and active institutions.
- `/courses` — searchable course catalog and supported category filter.
- `/courses/:courseId` — approved course summary and future scheduled classes.
- `/teachers/:slug` and `/institutions/:slug` — curated public profile and approved courses.

The public shell has its own responsive Navbar and Footer. It uses AL-LMS Design System v1.0, the shared Light/Dark theme preference, Yekan Bakh and Persian RTL. It is separate from the authenticated Navbar/Sidebar shell. Login and registration links use the opt-in local G08 auth routes in development and existing login/signup paths otherwise.

All page data comes from same-origin `GET /api/v2/public/*` requests through `publicApi.js`. HTTP failures show explicit retry/error states; no synthetic preview fallback is used. Catalog response fields are limited to public titles, curated summaries, category, owner display name/slug/type, featured status, class counts, future class schedule/capacity, and explicitly approved profile fields.

The routes require `VITE_ENABLE_PUBLIC_EXPERIENCE=true` in a Vite development server. The G08 development proxy includes the public API prefix and targets only the loopback G08 backend. Ordinary production builds keep the existing landing route because the Backend projection is currently local-development-only; production routes and a production visibility/review migration are not activated by this MVP.

When a deployment explicitly enables production indexing, Backend robots output advertises the canonical root `/sitemap.xml`. The Vite development proxy routes that path to the configured standard API target. The Backend returns the sitemap only when its separate production indexing permission is enabled; UI rollout alone keeps robots disallowed and the sitemap closed.
