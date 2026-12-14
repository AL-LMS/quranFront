# Platform Admin User Management

The account directory is read-only and uses the existing persistent `AuthenticatedAppShell` and shared admin design-system components. The route appears only in the platform-admin navigation.

The page reads `/api/v2/platform/accounts` and `/api/v2/platform/accounts/{account_id}` through the cookie-authenticated same-origin API client. Search, role/status filters, sorting, page size, page number and selected account are represented in query parameters. Desktop uses the shared table; narrow screens use compact account cards. The details drawer reports role, account activation, phone verification and application approval separately and links teacher/institution applications to the existing review queue.

The UI does not offer account suspension, deletion, role switching or unrestricted editing. Those need explicit policy and backend authority. Do not treat a verified phone as an approved teaching or institution role.
