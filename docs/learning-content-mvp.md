# Learning Content MVP UI

Class workspaces retain the authenticated purple application shell and show
session materials in place. Teachers can add text, HTTPS links, audio, video, PDF
and images; upload uses same-origin authenticated requests with CSRF and displays
transfer progress. Teacher controls edit, order, publish/unpublish and remove
materials. Students see only the server-returned published items for their
enrolled class, with audio/video players, PDF/image viewing and protected
downloads. The frontend does not choose access or visibility and has no synthetic
fallback.

The file viewer URLs are authenticated API paths, never storage paths. Protected
media requests use the session cookie and the Backend revalidates current teacher
assignment or student enrollment. UI states include loading, empty and request
errors; uploads are bounded and server validation remains authoritative.

Screenshots from the real local API are in
`/home/mrq/Dev/out-work/learning-content-mvp/screenshots/` (teacher/student,
desktop 1440, tablet 768 and mobile 390). Run the existing environment with
`make dev`; URL:
`https://127.0.0.1:15175/__integration/g08-admin/login`.
