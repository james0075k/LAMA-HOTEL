---
name: yolmo-admin-dashboard
description: Use when building or changing the Yolmo Hotel /admin dashboard — staff login, roles, bookings management, room calendar, rates, content editing, media, reviews, enquiries, reports, settings, or audit log.
---
# Admin dashboard
Users are hotel staff, often on a tablet at reception with patchy internet. Simple beats clever.

## Roles (server-enforced in `rbac.ts`; UI only hides)
| Area | OWNER | MANAGER | FRONT_DESK | CONTENT_EDITOR |
|---|---|---|---|---|
| Bookings view/create/status | ✓ | ✓ | ✓ | – |
| Refunds, rates, rooms, offers | ✓ | ✓ | – | – |
| Content, media, journal, FAQ | ✓ | ✓ | – | ✓ |
| Reviews moderation | ✓ | ✓ | – | ✓ |
| Reports | ✓ | ✓ | today only | – |
| Users, settings, audit | ✓ | – | – | – |

## UX rules
- Every list: search, filters in URL, sort, pagination, CSV export (where allowed), skeleton loading, empty state with the primary action.
- Every form: Zod + RHF, inline errors, disabled submit while saving, optimistic only for toggles, toast "Saved" naming the thing
  ("Rate for 14 Mar saved").
- Destructive actions: confirm dialog stating consequence; prefer soft-delete/archive.
- Calendar grid: rooms as rows, 14/30 days as columns, colour = status (free, hold, confirmed, checked-in, blocked), click → booking.
- Rates: calendar with multi-select drag + bulk "set price / close / min nights".
- Content editing: per-page ContentBlocks with EN/NE tabs, live preview link, "Publish" triggers revalidate and says when live.
- Media: drag-drop upload (signed Cloudinary), required alt EN (NE optional), crop presets 16:9, 4:5, 1:1.
- Show times in Asia/Kathmandu with BS date optional beside AD.
- Session timeout warning; 2FA prompt for OWNER/MANAGER.
- Every mutation → AuditLog (who, what, before/after).

## Testing
Playwright per role: allowed actions succeed, forbidden ones get 403 from API even if the UI is bypassed.
