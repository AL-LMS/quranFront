# AL-LMS Design System v1.0

## Authenticated administration foundation

The authenticated management experience reuses the semantic `--al-color-*`
palette for both Light and Dark. Keep the approved purple identity, Yekan Bakh,
Persian RTL and gold as a restrained supporting accent. `AuthenticatedAppShell`
is the role-neutral shell for authenticated layouts: desktop Sidebar, Navbar,
breadcrumbs, account controls, theme/notification actions, a collapsible
Sidebar and an accessible mobile drawer. Page navigation changes its content
outlet; it must not replace the authenticated shell. Its navigation items are
passed by the role layout and must only name capabilities that the corresponding
server APIs actually authorize.

`adminComponents.jsx` provides reusable `PageHeader`, `StatCard`, `DataTable`,
`FilterBar`, `StatusBadge`, `ChartCard`, `DetailDrawer`, `ConfirmDialog`,
`FormField`, `Skeleton`, `EmptyState` and `ErrorState` primitives. These are
presentation components intended for platform, institution, teacher and student
features. Continue to show real API values, distinguish missing data from zero,
keep keyboard focus visible, and style disabled controls with an explicit state.

Platform administration has a separate overview at
`/__integration/g08-admin/platform/overview`; the existing applicant review
workflow remains at `.../platform`. The overview's six account/institution/
teacher/course/class/enrollment KPIs are lifetime totals, with creation counts
for the selected Jalali date range shown separately where the API supplies
them. Pending applications and application-status distribution are current
totals, not date-filtered counts. Use the existing analytics API and authorized
CSV endpoint; do not infer or fabricate trend values.

The overview uses ApexCharts, already installed in the frontend, for the
API-backed account-creation series and role/application distributions. Charts
show observed counts only; semantic purple/blue/gold identify roles while
success/warning/rejection colors identify application states. Dashboard actions
use the high-contrast action token in both themes. Jalali quick ranges (7, 30,
90 days) stay within the API's supported range and are applied to both the
report request and CSV export. At tablet widths the shared authenticated shell
keeps its persistent Sidebar as an icon rail with accessible names and titles;
mobile continues to use the keyboard-accessible drawer.

## Approved visual source

The product visual baseline is the M3 premium authentication experience from
Frontend revision `bd05b91b63811ed983a85b6bdad461b39ce9ff15` (PR #40).
The GREENFIELD-07 HTTP integration reuses `V2PreviewExperience.jsx`,
`V2PreviewExperience.css`, and the existing Yekan Bakh font assets. Its
authentication presentation uses the shared M3 shell and field components;
the dashboard uses the same purple dashboard layout primitives with current
institution authority data.

Owner comparison captures are stored at
`/home/mrq/Dev/out-work/al-lms-ui-comparison/`:

- `purple-password-login-desktop.png` / `purple-password-login-mobile.png`
- `purple-registration-desktop.png` / `purple-registration-mobile.png`
- `purple-otp-login-desktop.png` / `purple-otp-login-mobile.png`
- `purple-otp-verification-desktop.png` / `purple-otp-verification-mobile.png`
- `purple-registration-verification-desktop.png` / `purple-registration-verification-mobile.png`
- `purple-dashboard-desktop.png` / `purple-dashboard-mobile.png`
- `purple-course-catalog-desktop.png` / `purple-course-catalog-mobile.png`

The M3 dashboard and catalog images are visual references. Student learning
content and synthetic catalog records must not appear in the authenticated
institution dashboard or real HTTP integration mode.

## Foundations

`src/design-system/alLmsDesignSystem.css` defines the reusable `--al-*` token
set and primitive classes for type, spacing, buttons, inputs, cards, badges,
alerts, navigation, dialogs, tables, loading and empty states. Use these
primitives or the original `m3-*` components and CSS for new product screens;
do not introduce a parallel module-specific visual language.

| Token | Value | Use |
| --- | --- | --- |
| `--al-color-primary` | `#5146C5` | Primary actions and identity |
| `--al-color-primary-dark` | `#332B89` | Emphasis and pressed states |
| `--al-color-text` | `#20264D` | Main text |
| `--al-color-accent` | `#EFEDFF` | Light purple surfaces |
| `--al-color-canvas` | `#F7F8FD` | Application canvas |
| `--al-color-success` | `#218C78` | Semantic success only |
| `--al-color-warning` | `#9B641E` | Semantic warning only |
| `--al-color-danger` | `#A83345` | Semantic error only |

Typography uses the existing Yekan Bakh files. Product screens use Persian RTL
by default and isolate technical identifiers with LTR direction and Unicode
isolation. Spacing, radii, surface borders, shadows, focus rings and reduced
motion are tokenized in the same stylesheet.

## Shared components

- Authentication: `AuthShell`, `Brand`, `PhoneField`, `PasswordField`, `Field`,
  `Feedback`, `PrimaryButton`, and `SecondaryLinks` from
  `V2PreviewExperience.jsx`.
- Navigation and cards: original `m3-dashboard-*`, `m3-side-*`, and
  `m3-content-card` primitives, with semantic HTML and accessible labels.
- Reusable primitives for future modules: `.al-button`, `.al-input`, `.al-card`,
  `.al-badge`, `.al-alert`, `.al-nav`, `.al-dialog`, `.al-table-wrap`,
  `.al-loading`, and `.al-empty-state`.

## Public experience components

Public routes use the shared `PublicLayout` with a sticky public Navbar, a
responsive accessible navigation drawer, and a multi-column Footer. Public
content reuses `PublicSectionHeading`, `PublicCourseCard`,
`PublicProfileCard`, `PublicLoading`, `PublicError`, and `PublicEmpty` from
`src/features/publicExperience/PublicComponents.jsx`.

`publicExperience.css` maps semantic `--public-*` tokens to the shared
`--al-*` theme tokens, so public surfaces follow the explicit Light/Dark
preference. Brand, category, spacing, focus and card tokens are scoped to the
public experience; do not introduce module-specific color systems. Preserve
the existing public content and server-backed API behavior when polishing the
shell.

The public homepage uses the shared Quran-inspired Hero artwork, catalog
search, data-backed category/course/profile cards, a three-step discovery
section and a capability Bento Grid. Artwork is decorative; catalog content
and counts must come from the public API. Scroll reveals and floating artwork
honor `prefers-reduced-motion`.

## Product terminology and theme control

- User-facing Persian copy calls teachers «مربی», students «قرآن‌آموز», and
  platform administrators «مدیر سامانه». These are presentation labels only;
  API contracts, persisted role values, and internal identifiers remain
  `teacher`, `student`, and `platform_admin`.
- Public, authentication, and authenticated application layouts use the same
  accessible sun/moon button to switch between Light and Dark. The selected
  explicit preference remains persisted in local storage across routes and
  reloads; do not add a dropdown or an OS-following mode.

The design system does not establish authentication, permissions, or product
data. Those remain server-authoritative. The HTTP integration route keeps its
development-only gate and uses only the GREENFIELD-07 HTTP adapter; the
synthetic M3 preview remains on its separate route and provider.

## Responsive guidance

Use the original split-screen authentication hero at desktop widths. At narrow
widths, retain the original single-column form and hide the decorative hero.
Institution dashboards retain the purple shell and expose a touch-sized mobile
navigation. Tables and dialogs must remain usable at 390px without horizontal
page overflow. Keep labels and secondary text legible, and preserve visible
keyboard focus and `prefers-reduced-motion` support.

The purple course catalog preview remains an explicitly gated synthetic design
reference. No course catalog, member list, course enrollment, reporting, or
other future business module is enabled by this design-system change.

## Review screenshots

The committed screenshots below are synthetic preview captures with no real-user credentials or session material:

- Approved M3 reference: `docs/design/screenshots/reference/`.
- GREENFIELD-07 HTTP integration: `docs/design/screenshots/greenfield07/`.

The full desktop/tablet/mobile flow captures remain in the local acceptance evidence directory.

The course-catalog screenshots in the reference folder are visual-only M3 fixtures. They are not enabled in the GREENFIELD-07 HTTP integration.

## Public catalog component guidance

The public experience uses the shared `PublicLayout`, `PublicNavbar`, and
`PublicFooter`. Public course lists on the homepage, catalog, and approved
profiles reuse `PublicCourseCard` and `PublicCourseArtwork`. Artwork variants
are selected from the API-provided category label; they are decorative SVG
geometry and do not imply a course image or rating. Cards show only API-backed
course and owner fields. Scheduled-class availability is rendered only when
the public API supplies an integer `available_class_count`; an absent count is
shown as unknown rather than being presented as zero. Catalog search and
category filters are committed to URL parameters, and result counts come from
the API response. Never replace unavailable public API data with preview data.
