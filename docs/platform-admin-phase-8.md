# Platform Admin Polish — Phase 8: Analytics and Reports

The new «آمار و گزارش‌ها» destination is a platform-admin page inside the persistent purple Sidebar/Navbar shell. It reuses the established read-through analytics API and shared `AnalyticsPanel`, date range controls, StatCard, ApexCharts, responsive chart legends and async loading/error/empty states. Existing `/platform/overview` remains the separate dashboard. Reports are not backed by a second analytics store.

The report page includes current account/phone/application and institution/teacher/course/class snapshots; selected-period registration and enrollment trends; class capacity; aggregate attendance states; assignment and exam participation; and platform-announcement delivery/read-rate summaries. Period selection supports Jalali dates and 7/30/90-day presets. Values distinguish lifetime/current snapshots from period metrics and show an em dash where a denominator or published evidence is missing. Platform reports contain no individual learner grades, submissions, phone numbers or private content.

The download uses the same range and API response as the visible report. Its UTF-8 BOM, Persian headings and section labels, CSV escaping and formula-neutralization are documented in the Backend phase note. Announcement management now distinguishes total deliveries from unique accounts, displays priority/read percentages, and uses a denser mobile card layout.

A small existing notification route-order defect was corrected in the Backend: the static unread-count route now precedes the dynamic notification-detail path. This restores the shared recipient Notification Center and does not change read policy or access rules.

## Local screenshots

Saved outside Git under `.codex-references/admin-ui/phase-8/`:

- `reports-{desktop,tablet,mobile}-{light,dark}.png`
- `announcement-create-desktop-light.png`
- `announcement-recipient-selection-desktop-light.png`
- `announcement-publication-confirmation-desktop-light.png`
- `notification-center-{desktop-light,desktop-dark,mobile-light,mobile-dark}.png`

These captures use real content after the local APIs settled. The existing `.local-dev` preview remains at `https://127.0.0.1:15175/__integration/g08-admin/login`.
