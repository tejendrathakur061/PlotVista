# Stage 9 — decisions and checks

Date: 2026-12-10

## Recently viewed

- Recorded once, when a listing detail page loads successfully. A card in search,
  on the map, or in the strip records nothing.
- One entry per listing. Opening it again moves it to the front and updates the time.
- Cap: 10 entries. The oldest is dropped when an 11th is opened.
- Guest: kept in the browser under `plotvista:recently-viewed`, with only the
  listing id and the view time. It survives reloads and browser restarts on the
  same browser. It is not shared across devices.
- Buyer: kept on the server (`RecentlyViewed`), one row per buyer and listing.
- Merge: the home page sends the local list to the server once, on load, then
  clears the local copy. The server list is the union, newest first, one row per
  listing, later time wins, capped at 10.
- Clear: one confirmation. It deletes the server list for a buyer and the local
  list for a guest. A later open starts a fresh list.
- Card data is read again from the database on every load, so a new price or
  photo appears straight away.

**Visibility decision: hide, do not prune.** A stored entry whose listing is no
longer Active is left in place but never returned or shown. Entries are only
removed by the 10-item trim or by an explicit clear. Reason: the list is never
silently rewritten, and a listing that becomes Active again returns to its old
place. The rule is applied on the server in `activeCardsById` and in the public
`/api/listings/recent` endpoint, so a client cannot bypass it.

## Home page

The home page used to require a sign-in. Guests could not reach it, so their
recently viewed strip could never show. The home route is now public. A shared
auth source (`AuthProvider`) tells the Navbar and the home page who is signed
in, on public pages too. Before this, public pages showed "Sign in" to a
signed-in visitor.

## Area-unit toggle (Stage 7 deferred item)

The unit switch already existed in the area filter. Stage 9 confirms it:

- The chosen unit is in the URL as `area_unit` (`sqft` or `sqm`) and only when an
  area range is set.
- A listing matches only when its stored unit equals the selected unit. Numbers
  are not converted, and no stored area is changed. No migration.
- Default unit when the URL has none: square feet. The server falls back to
  `sqft`, and the filter shows "sq ft", so label and results agree.

Verified against the demo data: `area_min=50&area_max=100&area_unit=sqm` returns
Harbor Studio (62 sqm). The same range in `sqft` returns nothing.

## Device and session screens (final pass)

- The session list shows a readable device name, the sign-in time, the
  last-active time, the current device, and one revoke button per device.
- Revoke was tested end to end: a second session (a separate curl session) was
  removed from the list, and its next request to `/api/auth/me` returned 401.
- Wrong-password lockout and inactivity auto-logout were not changed in Stage 9.

## Rehearsal gaps fixed in Stage 9

The nine-step phase rehearsal (see `REHEARSAL.md`) found three gaps from earlier
stages. All three are fixed:

- Admin agent approval did not exist. Added the list and decide endpoints and the
  `/admin/agents` page.
- A draft saved before the location step was rejected by the `2dsphere` index.
  The geo twin is now removed when a listing has no point yet.
- The reminder email link could not renew a listing that was still Active. An
  Active listing inside the 7-day reminder window now renews by moving
  `expires_at` forward and keeping its stage. Stale links still refuse.

## Other deferred items

The only cross-stage item marked "resolve in Stage 9" was the area-unit toggle.
Nothing else was left open from Stages 1–8. Items deferred to Phase 2 or Phase 3
stay deferred.

## Checks run

- `cd Client && npm run build` — passes.
- `cd Server && node --test tests/*.test.js` — 111 tests pass, including
  `recentlyViewed.test.js` and the renewal cases `AC18` and `AC18b`.
- Guest: open two listings, reload, strip shows both newest first; clear hides it;
  opening one listing afterwards shows one card.
- Buyer: local entries merged into the server list on load, local copy cleared,
  strip shows the union.
- Non-Active: `/api/listings/recent` returns nothing for withdrawn, expired,
  sold, draft, pending review, and under-offer ids; recording such an id returns
  404.
