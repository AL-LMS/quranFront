# Platform Admin Polish — Phase 6

Local implementation evidence for course, class and public publication management. This feature remains on the existing local development composition; it is not registered by the production application factory.

## Capabilities

- Platform administrators can search, filter, sort, paginate and inspect courses and classes through `/api/v2/platform/courses`, `/api/v2/platform/classes` and their detail routes. Summary counts come from PostgreSQL; class enrollment counts are read from authoritative enrollment rows. The pages are read-only for educational ownership and class lifecycle.
- Owners can submit an already-published course's bounded public projection (category and public summary) through the institution or teacher publication route. The operation rechecks current owner authority and expected course revision in the transaction.
- The platform review queue supports approve, reject with required feedback, and revoke. Review decisions update the existing `al_lms_public.course_publications` current visibility head and append a typed review event. Approval rechecks course revision, lifecycle, owner activation/approval, phone verification where applicable, approved public profile, and public-field eligibility.
- The public catalog continues to enforce its existing current visibility rules. It exposes no private course description or learning materials. Approval made the synthetic test course visible; revocation immediately made the public detail route return 404.

## Local persistence and deployment boundary

The existing local public projection was insufficient for owner submissions and an append-only decision timeline. A development-only migration helper adds `al_lms_public_workflow.course_publication_events` and narrowly grants the existing admin writer the required `INSERT` and `SELECT` plus column-scoped updates to the public visibility head. The accepted historical Alembic revisions and identity/core metadata are unchanged. The production writer/provider and production routes are not changed. Before production use, this workflow needs a reviewed additive Alembic revision, catalog contract, production writer grants, trusted reviewer policy and independent release acceptance.

## Verification

- Focused Backend tests: 36 passed across platform course routes, entity directory and administration mutations; Ruff and compile checks passed.
- Focused Frontend tests: 31 passed across course/class pages, API mapping and entity refinements. Typecheck and production build passed. Existing repository lint reports 242 warnings and no errors; changed-file ESLint passed. Existing build warnings remain: undeclared CRA Babel plugin dependency notice and large-bundle advisory.
- PostgreSQL-backed preview: course and class directories returned 200 with 12 courses and 19 classes. Sample class enrollment count matched an independent database query. A student received 403 for platform directories and review actions; an institution administrator received 403 when requesting a teacher-owned publication state.
- Publication was exercised for both ownership types: an institution administrator completed submit/reject/correct/resubmit/approve/revoke, and an approved independent teacher completed submit/approve/revoke.
- Browser-origin workflow against the existing database: created and published a synthetic institution-owned course; submitted it, received rejection feedback, corrected and resubmitted it, approved it, verified the public catalog returned it, then revoked it and verified public detail returned 404. The owner could still read the final revoked state. The course is synthetic and remains revoked.
- Responsive Light/Dark captures are in `.codex-references/admin-ui/phase-6/` (ignored local review artifacts): courses, review queue and classes at 1440, 768 and 390 CSS pixels.

No enrollment, class, account or ownership mutation was added to platform administration. No real users, production database or external delivery provider was used.
