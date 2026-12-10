# Phase 1 rehearsal — nine steps

Date: 2026-12-10
Server: local API on `127.0.0.1:5000`, client on `127.0.0.1:5173`, local SMTP sink.
No database edit was made inside the flow. Two fixtures were prepared before it:
an admin account (`Server/scripts/createAdmin.js`) and, only for the expiry step,
a listing due date moved close (see step 8).

Accounts used:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `rehearsal-admin@plotvista.test` | `RehearsalAdmin1!` |
| Agent | `stage9.seller5@plotvista.test` | `RehearseSeller1!` |
| Buyer | `stage9.buyer@plotvista.test` | `RehearseBuyer1!` |

## Results

| Step | Result | Evidence |
| --- | --- | --- |
| 1. Agent signup, email verify, licence upload | Pass | signup 201, token from the email verified 200, login 200, verification submitted 201 with a Cloudinary URL |
| 2. Admin approves the agent | Pass | pending list showed the agent, `PATCH .../admin/seller-verifications/:id` 200 `approved`, second decision 409 |
| 3. Draft saved, browser closed, restored, submitted | Pass, after a fix | draft 201, `GET /api/properties/:id` 200 after the reload (`wizardLastStep` kept), submit 200 `pending_review` |
| 4. Admin approves the listing | Pass | approve 200 `active`, `expires_at` set 90 days ahead, public detail 200, search finds it |
| 5. Buyer signup, search, share URL, map, listing open | Pass | buyer signup 201, verify 200, `/search?q=Rehearsal` returned the listing, detail page rendered with the map |
| 6. Recently viewed strip | Pass | strip on the home page showed "Stage 9 Rehearsal House"; `viewedAt` moved forward after the browser open |
| 7. Revoke another device | Pass | second session removed, its next `/api/auth/me` returned 401 |
| 8. Expiry, reminder, one-click renew | Pass, after a fix | expiry job flipped 1 listing to `expired`; detail 404 and search empty; reminder email sent, renew page confirmed, success page showed the new expiry |
| 9. No manual database edits during the run | Pass | all steps used the UI and the public or admin API |

Transition log of the rehearsal listing (from `propertytransitions`):

```
null -> draft            (agent)
draft -> pending_review  (agent)
pending_review -> active (admin)
active -> expired        (system)
expired -> active        (agent, renewal link)
```

## Problems found and fixed

1. **Admin could not approve an agent.** Stage 2 shipped the agent document
   upload and the pending state, but no admin screen or endpoint to decide it, so
   step 2 was impossible. Added `GET`/`PATCH /api/users/admin/seller-verifications`
   and the `/admin/agents` page, with a menu entry. A re-submission resets the
   record to pending.
2. **A draft could not be saved before the location step.** A property draft with
   no coordinates was rejected by the `2dsphere` index (`Point must be an array or
   object`), so saving at wizard step 1 returned 500. The geo twin is now removed
   when there is no point; the index then skips the draft.
3. **The reminder email link could not renew.** The link is sent 7 days before
   expiry, but renewal was refused while the listing was still Active. An Active
   listing inside the reminder window can now renew: it keeps its stage and only
   moves `expires_at` forward. An old link (listing still far from expiry) is
   still refused, as AC18 requires. The renewal page now says "still active"
   instead of "is withdrawn" for that case.
4. **Renewal page copy** showed "is withdrawn" for an Active listing, and called
   the current date "previous expiry". Both lines now follow the real stage.

## Offline checks

- `cd Client && npm run build` — passes.
- `cd Server && node --test tests/*.test.js` — 111 tests pass.
- The area-unit toggle and session revoke checks from the Stage 9 build still
  hold.
