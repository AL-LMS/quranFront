# Messaging and Notifications UI

The local MVP adds a notification center to the existing shared authenticated Navbar and class-scoped messaging to the existing teacher/student class workspace. It uses the approved purple design system, Persian RTL and current responsive shell.

The notification badge polls the authenticated API; users can mark one or all notifications read. Resource navigation is selected from an explicit role/resource allowlist, and target APIs still recheck current authority. Teachers can publish class announcements only for classes returned by their authenticated workspace. Platform and institution scopes are sent as scope types; the Backend remains authoritative for permission and recipient selection.

Class conversations use paginated same-origin HTTP requests and short-interval polling. No local or mock fallback is used. The G08 development proxy explicitly routes `/api/v2/classes` and `/api/v2/communication` to the approved loopback Backend only when the existing G08 development gate is enabled; production builds do not install this proxy.

Responsive local screenshots are captured under `/home/mrq/Dev/out-work/messaging-mvp/screenshots/`.
