# Platform Admin Polish — Phase 7: Announcements and Notification Center

Phase 7 adds local development support for platform-admin announcements using the existing `al_lms_communication.announcements` and `notifications` records.

## Behavior

- Platform admins create and edit drafts with plain-text title/body, category, priority, and an audience of eligible users, selected primary roles, or selected accounts.
- The API previews the current eligible-recipient count before publication. Publication revalidates the actor and audience in one transaction, stores a recipient count and creates recipient-specific notification snapshots through the existing deduplicated notification writer.
- Published/archived content cannot be edited. Repeated publication returns the original result without duplicate delivery. Archiving preserves recipient records and read state.
- The shared Notification Center remains available to all roles. It supports announcement/message/account/learning filters, unread counts, detail, mark-read and mark-all-read with existing session and CSRF controls. Recipient privacy and applicant notification access follow the existing communication policy.
- Platform admins access the workflow from «مدیریت اطلاعیه‌ها» in the persistent authenticated shell. Institution/teacher scoped announcement flows remain separate.

## Local persistence and verification

A development-only migration helper adds announcement lifecycle/target metadata. Historical Alembic revisions and production providers are unchanged. The `.local-dev` startup preflight checks the restricted writer grants required by this helper. This is not a production schema or migration contract.

Focused PostgreSQL-backed verification covered draft creation, all/role/account audience previews and delivery, notification read persistence, recipient statistics, publish retry without duplicate notifications, immutable published content, archive preservation, and non-admin denial. Focused API/UI tests and build checks are recorded in the workspace `PROJECT_STATUS.md`.

No external SMS/email/push delivery is performed. Production migration, retention/audit review, and independently reviewed audience policy remain release work.
