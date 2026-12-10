# Stage 9 — Recently viewed + final polish

Phase 1 · final stage · build document for the intern

---

## 1. Stage goal

Stage 9 adds a small "recently viewed" strip to the buyer's home page, closes the deferred
area-unit item from Stage 7, and does a short polish pass on the screens built in Stages 1–8.
It is the last stage of Phase 1 because it ends with a full rehearsal of the nine-step demo
script: that rehearsal, on a clean state, is the definition of "Phase 1 complete".

---

## 2. What it plugs into

**Before (what already exists and is used here):**
- Stage 1: accounts, sessions, the device/session list with per-device revoke, inactivity
  auto-logout, wrong-password lockout, profile screens.
- Stage 2: agent verification and admin approval.
- Stages 3 and 6: the listing stage set (Draft, Pending Review, Active, Withdrawn, Expired,
  Under Offer, Sold/Rented), edit lock, transition records, expiry and reminder jobs.
- Stage 4: the listing detail page and the media gallery.
- Stage 5: completeness score and profanity flag.
- Stage 7: the search page, filters, shareable URLs, pagination, sorting, and the visibility
  rule ("public results show Active listings only").
- Stage 8: the map, clustering, radius search, address autocomplete, tile fallback.

**After (what Phase 2 and Phase 3 consume):**
- A complete, rehearsed Phase 1: every rule is enforced on every screen.
- The recently-viewed list is the seed for Phase 2's saved properties and Phase 3's
  "recommended for you". Phase 2 must be able to read this list; it must not be thrown away.

---

## 3. Build checklist

Work top to bottom. Each numbered item maps to the same number in section 4.

### A. Recently viewed — recording

1. **Record on open, not on sight.** When a buyer (or guest) successfully opens a listing
   detail page, record one entry for that listing: listing id and the time it was opened.
   A listing shown as a card in search results, on the map, or in the strip is **not**
   recorded.
2. **One entry per listing.** Opening the same listing again does not add a second entry. It
   moves that listing to the top and updates its time.
3. **Cap the list.** Keep the last 10 entries. When an 11th is added, drop the oldest. Write
   the cap and the eviction rule in your notes.
4. **Do not record failed opens.** A 404, a listing the viewer may not see, or a page that
   failed to load records nothing.
5. **Do not record the agent's own edit screens.** Only the public listing detail page
   records an entry.

### B. Recently viewed — guests (browser copy)

6. **Local, persisted.** For a guest, keep the list in the browser so it survives a page
   reload and a full browser restart on the same machine and browser profile.
7. **Guest scope.** It does not sync across browsers or devices for guests. Say this in the
   strip's helper text or your notes, so the limit is not mistaken for a bug.
8. **Fresh data on read.** The strip must show the listing's current data (title, price,
   mode and period, cover photo), not a copy frozen at view time. A listing that is no
   longer Active must not appear (see item 12).
9. **Empty state.** With no entries, the strip is not rendered at all. No empty card, no
   "nothing here yet" placeholder.

### C. Recently viewed — logged-in buyers (server copy)

10. **Server list per buyer.** For a logged-in buyer, store the list against the buyer's
    account: listing id, the buyer, last-viewed time, capped at 10, most recent first.
11. **Local merge on login.** When a guest with local entries logs in as a buyer, send the
    local entries to the server once. The result is the union of both lists: no duplicates,
    keep the later time for a listing in both, newest first, capped at 10. A buyer who
    viewed listings as a guest must not see them vanish after login.
12. **Same list, any device.** A listing the buyer opens on one device appears in the strip
    on another device after that device loads the home page. No manual refresh is needed
    beyond a normal page load.
13. **Write-through for buyers.** After login, new opens are written to the server. The local
    copy may stay as a cache, but the server list is the source of truth. Do not let the two
    diverge.

### D. Recently viewed — visibility rule and strip UI

14. **Visibility rule applies.** The strip shows only listings that are Active at the moment
    the strip is built. A viewed listing that is now Withdrawn, Expired, Under Offer,
    Sold, or Rented must not appear. Apply the same rule on the server and in the browser.
15. **Decide: prune or hide.** Choose one behaviour and document it. Recommended: keep the
    stored entry but never show it while it is not Active, and drop entries whose listing no
    longer exists. Do not silently rewrite the whole list on every visit.
16. **Placement.** A strip on the buyer's home page: a heading, the cards in a row, and a
    "Clear" control. It sits after the hero and before the featured listings, so the home
    page still reads as a property search page.
17. **Card content.** Each card shows the cover photo (with a fallback when there is none),
    the title, and the price formatted for sale or rent mode with the rent period. The whole
    card links to the listing detail page.
18. **Order and size.** Most recently viewed first, left to right (or top to bottom on small
    screens). At most 10 cards. Cards scroll horizontally on wide screens instead of
    stretching the page.
19. **Clear control.** One small text button ("Clear") in the strip's header. It asks for one
    confirmation, then clears the list: the server list for a logged-in buyer, the local
    list for a guest. After clearing, the strip hides itself.
20. **Fresh list after clear.** After a clear, the next listing the buyer opens starts a new
    list. Old entries must not come back.
21. **Loading and failure.** While the strip is loading, show nothing or a quiet skeleton; do
    not shift the page. If the request fails, hide the strip. Never show a broken card.

### E. Final pass on the device/session screens (Stage 1)

22. **Labels and times.** Each active session shows a sensible device label (browser and
    operating system, not a raw user-agent string) and a last-active time that updates.
23. **Revoke works.** Revoking another device signs that device out on its next request; the
    revoked device must not keep browsing as the buyer. Revoking the current device signs
    the current device out.
24. **Inactivity auto-logout.** The inactivity limit still signs a session out after the set
    period, with a clear message and a way back to login.
25. **Lockout lifts.** After the wrong-password lockout period, the same account can log in
    again. The remaining wait time is shown while locked.
26. **Polish only.** Fix stale labels, wrong times, or a revoke that does not take effect.
    Do not redesign these screens.

### F. Deferred item — area-unit toggle in search (Stage 7)

27. **Toggle in the filters.** The area filter (min and max) has a unit switch: square feet
    (sq ft) and square metres (sq m). The chosen unit is part of the shareable URL, so a
    shared link opens with the same unit.
28. **Matches stored units.** The filter matches only listings whose stored area unit equals
    the selected unit. Switching the unit does not convert the numbers on screen and does
    not convert stored data. Document this decision in one sentence.
29. **Coherent defaults.** With no unit chosen, the filter uses one documented default unit.
    The result count and the labels must agree: never label a value "sq m" when the query
    used square feet.
30. **No migration.** Changing stored area units for existing listings is out of scope for
    Stage 9. If you believe a migration is needed, stop and raise it as a decision; do not
    edit listing data.

### G. Other deferred items

31. **Gather the list.** Collect every item you marked "resolve in Stage 9" during Stages
    1–8. Put them in one list with the stage they came from.
32. **Close each one.** Resolve each item, or move it with a reason to Phase 2 or Phase 3.
    Items already deferred to Phase 2 or 3 stay there. Do not invent new items.

### H. Final polish

33. **Empty states.** No search results, no recently viewed, no map tiles (the list still
    works), no featured listings, and an empty draft list each have a clear, short message
    and a useful next action.
34. **Loading states.** Search, map load, media upload, and the recently-viewed strip each
    show a state that does not jump the layout and can recover from a failure.
35. **Formatting.** Prices, areas, and dates use one format across cards, the strip, the
    detail page, and the admin screens. A sale price has no rent period. A rent price always
    shows its period. Areas always show their unit.

### I. Final consistency pass

36. **Visibility.** Active-only appears in search, the map, the recently-viewed strip, the
    featured list, and the public listing endpoint. Check each one.
37. **Agent approval.** Submitting a listing re-checks agent approval on the server, and the
    publish path cannot skip it.
38. **Edit lock.** A listing outside Draft cannot be edited, even by calling the API
    directly.
39. **Transition legality.** Every stage change — agent, admin, or system — uses the central
    rules. No screen offers a change the rules reject.
40. **Documented decisions.** For each of these, confirm the note exists and the client and
    server agree: amenities all-vs-any, newest sort field, page reset on filter change, view
    count source, map-drives-list vs list-drives-map, viewport in URL or not, coordinate
    precision, and the Stage 9 choice from item 15 (prune vs hide).

### J. Full Phase 1 rehearsal

41. **Clean state first.** Use a fresh browser profile, a new buyer account, and a new agent
    account. Do not reuse your developer session or an already-approved agent.
42. **Run all nine steps.** Run the demo script in section 7 end to end, in order, without
    manual database edits, manual stage changes, or developer tools.
43. **Write down the result.** For each of the nine steps, record pass or fail, and any gap
    you fixed. A gap belongs to the feature of the stage that owns it; fix it there.
44. **Repeat after fixes.** After any fix, run the whole script again from step 1 on a clean
    state.

---

## 4. Acceptance criteria

1. Opening a listing detail page adds one entry for that listing. Seeing the same listing as
   a card in search results, on the map, or in the strip adds nothing.
2. Opening the same listing twice leaves one entry, at the top, with the newer time.
3. After opening 11 different listings, the list holds exactly 10: the 10 newest. The 11th
   oldest is dropped.
4. A listing that returns 404 or fails to load adds no entry.
5. No entry is created from the agent's own listing edit or wizard screens.
6. A guest opens two listings, reloads the page, closes the browser fully, opens it again,
   and still sees both in the strip on the home page.
7. The strip text or notes state that a guest list is local to this browser and does not
   travel to other devices.
8. A guest views a listing, the agent changes its price, the guest reloads the home page,
   and the strip shows the new price.
9. On a fresh guest browser the strip does not render at all, and the home page shows no gap
   or empty card where it would be.
10. A logged-in buyer who opens listings sees the same entries after a full logout and login,
    and after opening the site on a second device.
11. A guest with local entries logs in as a buyer: the strip shows the union of the local and
    server lists, newest first, with no duplicates, and at most 10 cards. No entry is lost.
12. A listing opened on device A appears in the strip on device B after device B loads the
    home page.
13. Server list is the source of truth for a logged-in buyer: after a clear on one device,
    the other device shows the empty strip on its next load.
14. A listing the buyer viewed that is then Withdrawn, Expired, Under Offer, Sold, or Rented
    does not appear in the strip. It reappears only if it becomes Active again and your
    documented choice allows it.
15. The chosen behaviour (prune or hide) is documented in one short paragraph, and the strip
    behaves exactly as written.
16. The strip is on the home page, below the hero and above the featured listings. It is not a
    separate page.
17. Each strip card shows a cover photo or a photo fallback, the title, and the sale price or
    the rent price with its period. Clicking the card opens the listing detail page.
18. The strip shows at most 10 cards, most recent first. Cards do not widen the page: there is
    no horizontal page scroll at 1280 px or 375 px.
19. The "Clear" control is visible in the strip header without being the loudest element. It
    asks for one confirmation. After confirming, the strip hides.
20. After a clear, opening one listing shows a strip with exactly that one listing.
21. While loading, the strip does not move the page content. On a failed request the strip is
    hidden and the rest of the home page works.
22. Each session row shows a readable device label and a last-active time, and the current
    session is marked as current.
23. Revoking another device ends that device's access on its next request: it lands on login
    and cannot load buyer-only data. Revoking the current device signs out the current device.
24. A session left idle past the limit is signed out with a clear message.
25. After the lockout period, the same account logs in with the correct password. While
    locked, the screen shows the remaining wait.
26–27. In the search filters, the area filter has a sq ft / sq m switch. The selected unit is
    in the URL (`area_unit`), and a copied URL opens with that unit selected and the same
    results.
28. With sq ft selected, only listings stored as square feet can match the area range; with
    sq m selected, only listings stored as square metres match. Numbers typed are taken as the
    selected unit; no conversion is applied.
29. With no unit in the URL, the filter uses one documented default. The results and labels
    agree with it.
30. No listing's stored area or unit is changed by Stage 9. If a migration was proposed, it is
    written down as a decision and is not done here.
31. The deferred-item list exists, with one line per item and its source stage.
32. Every listed item is either closed with a check, or moved to Phase 2 or 3 with a reason.
33. Each empty state from item 33 shows a short message and a working next action.
34. Each loading state from item 34 shows without layout jump, and a failed request shows a
    message the user can act on.
35. One price format, one area format, one date format, used everywhere. A sale price shows no
    period. A rent price always shows one. An area always shows its unit.
36. A listing that is not Active appears in none of: search results, map pins, featured list,
    recently-viewed strip, or the public listing endpoint.
37. A listing cannot be submitted or published by an agent who is not approved, tested by
    calling the API directly.
38. A listing outside Draft cannot be edited, tested by calling the API directly.
39. Every stage change offered by a screen is accepted by the server, and every change the
    rules reject is refused by the server with a clear message.
40. Each of the nine decisions in item 40 has a short written note, and the client and server
    behave the same way.
41–44. The full nine-step demo script passes on a clean state, in order, with no manual
    database edits, no manual stage changes, and no developer tools. The result of each step is
    written down. After the last fix, the script is run again from step 1 and passes.

---

## 5. Edge cases & traps

- ⚠ Trap: recording a view when a card appears. Recently viewed means "opened the listing".
  Record it in the detail page's success path only.
- ⚠ Trap: showing a listing that is no longer Active. Apply the Stage 7 visibility rule in
  the strip, on the server and in the browser. A sold home must not look available.
- ⚠ Trap: building a full page. The strip is a nudge on the home page, not a history page.
- ⚠ Trap: guests get nothing. Guests must see their strip too, kept in the browser.
- ⚠ Trap: losing guest entries at login. Merge local and server entries once, on login.
- ⚠ Trap: no way to clear. The "Clear" control is part of the feature, not an extra.
- ⚠ Trap: the strip takes over the home page. Keep the hero, the search bar, and the featured
  rows. The strip is one added section.
- ⚠ Trap: skipping the rehearsal because each stage passed alone. The nine-step run is the
  point of Stage 9.
- ⚠ Trap: adding features during polish. Polish means empty states, loading states, and
  formatting. New features wait for Phase 2.
- ⚠ Trap: "fixing" the area toggle by rewriting stored areas. That is a migration. The toggle
  matches the stored unit; do not change listing data.
- ⚠ Trap: declaring Phase 1 complete without the nine-step script passing on a clean state.
- Watch out: the guest list is full (10 entries) and a new listing is opened. The oldest entry
  is dropped. Write this rule down; do not grow the list.
- Watch out: a buyer with a full server list logs in with local entries. Merge to 10, newest
  first, then trim. Do not let the merge drop newer local entries in favour of older server
  ones.
- Watch out: the same listing is in both lists with different times. Keep the later time.
- Watch out: one device clears the list while another device has the strip open. The other
  device shows the cleared state on its next load. Do not cache the strip across sessions.
- Watch out: clearing then viewing a new listing. The list starts fresh. Old entries must not
  return from a cached response or from the browser copy.
- Watch out: a listing is deleted. Drop the entry; do not show a broken card.
- Watch out: an area value in the URL with no unit. Fall back to the documented default and
  keep the label and results in agreement.
- Watch out: a listing whose stored unit is missing or unexpected. Treat it as the default
  unit, and note the behaviour. Do not guess per listing.
- Watch out: during the rehearsal you find a gap that belongs to an earlier stage. Fix the
  earlier feature; do not add a Stage 9 feature to route around it.
- Watch out: a revoke that only hides the row in the list. The session must be refused on its
  next request.
- Watch out: the strip requests listing data for entries the viewer may no longer see. The
  endpoint must filter to Active listings, not trust the stored ids.

---

## 6. What to defer

| Tempting in Stage 9 | Goes to |
| --- | --- |
| Saved properties with named collections and public share links | Phase 2 |
| Price-drop and status-change alerts, saved searches with alerts | Phase 2 |
| Messaging, inquiries, appointment scheduler, reviews | Phase 2 |
| Notifications, agent analytics, full moderation console | Phase 2 |
| User ban, duplicate detection, image-reuse detection, report queue | Phase 2 |
| Bulk admin actions, platform analytics, content and config management | Phase 2 |
| Feature flags, announcement banners, verified badges, scam heuristics | Phase 2 |
| Contact and inquiry rate limits | Phase 3 (with inquiries) |
| Offers and counter-offers, rental documents, deal timeline | Phase 3 |
| Comparison, "recommended for you", 2FA, Google OAuth | Phase 3 |
| i18n, SEO and structured data, accessibility hardening | Phase 3 |
| Real-time messaging extras, resumable uploads, orphaned media cleanup | Phase 3 |
| Video, 360° views, floor plans, full audit trail UI | Phase 3 |
| Any change to stored area units (a data migration) | Not planned; raise as a decision |

---

## 7. Stage demo

Run these in order and keep the result of each one.

**Part 1 — Recently viewed, guest**
1. Use a fresh browser profile. Open the site as a guest.
2. Open three different listings from search results, one at a time.
3. Go to the home page. The strip shows the three listings, newest first, with photo, title,
   and price in the correct sale or rent format.
4. Close the browser fully. Open it again and load the home page. The same three listings are
   still in the strip.
5. Click "Clear" and confirm. The strip disappears.

**Part 2 — Recently viewed, buyer**
6. As a guest, open two listings. Then log in as a buyer who already has server-side entries.
7. The strip shows the union of both lists, newest first, no duplicates, at most 10.
8. Open a fourth listing. It moves to the front. Reload the page: the order is unchanged.
9. Clear the list. The strip hides. Open one listing: the strip shows only that listing.

**Part 3 — Visibility**
10. Log in as the agent and withdraw a listing the buyer has in the strip (or let one expire).
11. Reload the buyer's home page. That listing is gone from the strip.

**Part 4 — Area-unit toggle**
12. In search, set an area range in sq ft. Note the results and the URL.
13. Switch to sq m. The URL changes, the label changes, and only listings stored in square
    metres match.
14. Copy the URL, open it in a new tab: the same unit is selected and the same results show.

**Part 5 — Sessions (short)**
15. Sign in on a second browser profile as the same buyer. Revoke that session from the first
    profile. The second profile lands on login on its next action.

**Part 6 — Full rehearsal**
16. Start clean: fresh browser profile, new agent account, new buyer account.
17. Run the nine-step Phase 1 script end to end, in order, and write down pass or fail for
    each step.
18. Fix any gap in the stage that owns it, then run the whole script again from step 1.

---

## 8. Stage Complete checklist

- [ ] Recently-viewed entry is recorded when a listing detail page opens, and only then.
- [ ] One entry per listing; a repeat open moves it to the top with a new time.
- [ ] List capped at 10, oldest dropped, rule written down.
- [ ] Guest list is local, persisted across browser restarts on the same browser.
- [ ] Guest strip renders fresh listing data, never a frozen copy.
- [ ] Empty strip renders nothing at all.
- [ ] Buyer list is stored on the server and appears on a second device.
- [ ] Local and server lists merge once on login: union, newest first, no duplicates, max 10.
- [ ] Strip shows Active listings only, using the Stage 7 visibility rule on both sides.
- [ ] Prune-or-hide choice is documented, and the code matches the note.
- [ ] Strip is on the home page between the hero and featured listings, not a separate page.
- [ ] Strip card shows cover photo or fallback, title, and correctly formatted price.
- [ ] Strip shows at most 10 cards, most recent first, with no horizontal page scroll.
- [ ] "Clear" control is discoverable, asks once, and clears the right list (server or local).
- [ ] After a clear, the next viewed listing starts a fresh list; old entries do not return.
- [ ] Strip has a quiet loading state and hides itself on failure.
- [ ] Session rows show readable device labels, last-active times, and the current session.
- [ ] Per-device revoke signs the other device out on its next request.
- [ ] Inactivity auto-logout still works and shows a clear message.
- [ ] Wrong-password lockout lifts after the cooldown, and the wait time is shown.
- [ ] Area filter has a sq ft / sq m switch, and the unit is in the URL.
- [ ] Area filter matches stored units only; no conversion, no migration.
- [ ] Default unit is documented, and labels agree with results.
- [ ] The deferred-item list from Stages 1–8 exists, and each item is closed or moved with a
      reason.
- [ ] Empty states work: no results, no recently viewed, map tiles down, no featured listings.
- [ ] Loading states work: search, map, media upload, strip. No layout jump.
- [ ] Price, area, and date formats are the same on every screen.
- [ ] Visibility rule holds on search, map, featured list, strip, and the public endpoint.
- [ ] Agent-approval re-check holds at submit and publish, tested by direct API call.
- [ ] Edit lock holds outside Draft, tested by direct API call.
- [ ] Transition legality is enforced by the server for agent, admin, and system changes.
- [ ] All nine earlier decisions are written down and match between client and server.
- [ ] The nine-step demo script passes on a clean state, in order, with no manual database
      edits, no manual stage changes, and no developer tools.
- [ ] The result of each of the nine steps is written down, and the script was re-run after the
      last fix.

When every box is ticked, Stage 9 is done. Phase 1 is complete only after the lead confirms
this checklist.
