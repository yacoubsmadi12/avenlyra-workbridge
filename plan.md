# Avenlyra Employee Portfolio — Independent Review Copy

## Goal
Create an independent review copy of Avenlyra SkillHub where the employee experience is a professional portfolio network instead of a video-learning feed. Employees publish projects in a Fiverr-like presentation, attach image/video media, and expose a CV from their profile. The original `/home/ubuntu/avenlyra` project and its GitHub repository remain untouched.

## Product shape
- Employee home becomes a portfolio discovery surface with project cards, categories, search, saves, likes, comments, and request-help actions.
- A project has title, summary, description, role, client/context, year, skills, cover media, gallery media, owner, and moderation state.
- Employees can create a project, add media previews, submit it for approval, and see approved work on their profile.
- Profile includes CV metadata and a visible CV action.
- Admin keeps the same horizontal workspace and receives project moderation instead of video moderation.
- Authentication, organization isolation, audit logs, rank, requests, integrations, and settings remain available in this copy.

## Design direction
Chosen direction: **Avenlyra Portfolio Studio** — an editorial work showcase with warm off-white surfaces, deep navy framing, teal actions, large media-led cards, and a restrained professional-services tone.
- Core principles: show the work first; make expertise legible quickly; keep trust and moderation visible; preserve mobile-first browsing.
- Layout: asymmetric portfolio canvas with a featured project rail, compact category filters, and full-width project detail sheets.
- Interaction: media previews are quiet and deliberate; project cards invite “View case study”, “Save”, “Comment”, and “Request help”.

## Scope for review
1. Schema and tRPC procedures for projects, project media, CV profile data, saved projects, comments, and admin moderation.
2. Employee portfolio home, project detail view, project creation/edit flow, and profile CV block.
3. Seeded demo projects with public image/video media and comments.
4. Typecheck, build, tests, and local preview checks.

## Explicit boundary
No commit or push to the original repository will be made. After review and approval, the copy can be connected to a new repository separately.
