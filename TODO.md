# Avenlyra Employee Portfolio — Review Outcomes

- [x] Replace employee video feed with an approved-project portfolio discovery experience.
- [x] Add project model with owner, title, summary, description, role, context, year, skills, cover media, gallery media, and moderation state.
- [x] Add employee project creation flow with image/video selection, previews, metadata, and pending approval language.
- [x] Add project detail view with media gallery, save, comment, and request-help actions.
- [x] Add CV metadata and CV action to employee Profile.
- [x] Add project moderation to the Admin workspace with approve, reject, archive, and delete controls.
- [x] Keep tenant isolation, authentication, audit logs, rank, requests, integrations, and organization settings intact.
- [x] Add seed definitions for realistic portfolio projects, public demo media, comments, and a demo CV link.
- [x] Run typecheck, tests, build, `git diff --check`, and a read-only implementation review.
- [x] Keep the original repository and its remote unchanged; the portfolio copy has no configured remote.
- [ ] Run `pnpm db:migrate` and `pnpm db:seed` after a separate `DATABASE_URL` is supplied for this review copy.
- [ ] Replace review-copy URL references/file previews with the organization object-storage uploader before production handoff.
