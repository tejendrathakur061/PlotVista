# 🏛️ PropVista — System Architecture & Complete Flow

> **Overview:** PropVista is a premium real-estate discovery and transaction platform.  
> **Status:** Phase 1 (Foundation) · Phase 2 (Marketplace) · Phase 3 (Transactions & Global) — **26 Stages Complete**.

---

## 1. 🗺️ Master System Flowchart (Complete 0 → 100)

```mermaid
flowchart TD
    %% ========================================================================
    %% ACTORS
    %% ========================================================================
    subgraph ACTORS["👥 ACTORS"]
        G["🟢 Guest<br/>Browse / Search / Map / Compare"]
        B["🔵 Buyer<br/>Save / Message / Visit / Offer"]
        A["🟠 Agent / Seller<br/>KYC / Listing / Leads / Deals"]
        AD["🔴 Admin<br/>Verify / Moderate / Resolve / Ops"]
        SYS["⚙️ System Robots<br/>Cron Jobs / SSE / Emails"]
    end

    %% ========================================================================
    %% PHASE 1: CORE
    %% ========================================================================
    subgraph P1_CORE["🟩 PHASE 1 — FOUNDATION & LISTING LOOP (Stages 1–6)"]
        AUTH["Stage 1 + P3 S7: Auth & Security<br/>Signup · Email Verify · Login · Sessions<br/>Google OAuth · 2FA TOTP · Password Reset"]
        KYC["Stage 2: Agent Onboarding<br/>Upload License/ID (KYC) → Pending"]
        WIZARD["Stage 3–5 + P3 S6: 7-Step Listing Wizard<br/>Basics → Type Fields → Pricing → Attributes<br/>Media (Photo/Video/360°/Floor) → Location → Review"]
        QUALITY["Quality Gates<br/>Completeness Score + Profanity Flag<br/>+ Scam Price Heuristic (P2 S2)"]
        LIFECYCLE["Stage 6: Listing State Machine<br/>Draft ⇄ Pending ⇄ Active ⇄ Withdrawn/Expired<br/>Under Offer → Sold/Rented · Edit Lock"]
    end

    %% ========================================================================
    %% DISCOVERY
    %% ========================================================================
    subgraph DISCOVERY["🟩🟪 DISCOVERY SURFACE (P1 S7–S9 + P3 S3–S5)"]
        SEARCH["Search & Filters (P1 S7)<br/>Full-Text + Price/Beds/Baths/Area/Type/<br/>Furnishing/Amenities/Age/Verified/Mode<br/>Shareable Normalized URLs"]
        MAP["Map View (P1 S8)<br/>Pins (Active only) · Clusters · Radius<br/>Debounced Pan/Zoom · Autocomplete<br/>Tile Failure Fallback"]
        RECENT["Recently Viewed (P1 S9)<br/>Guest localStorage + Server Sync<br/>Cap 10 · Clear"]
        COMPARE["Comparison (P3 S3)<br/>Up to 4 Listings Side-by-Side<br/>Diff Highlight · Shareable URL"]
        SAVED["Saved Properties & Search (P2 S1 + P3 S4)<br/>Collections · Public Share Token<br/>Saved Searches + Price/New Match Alerts"]
        RECS["Recommended For You (P3 S5)<br/>Rule-Based Heuristic<br/>Saves/Views/Searches/Inquiries<br/>Dismiss Support"]
    end

    %% ========================================================================
    %% PHASE 2: ENGAGEMENT
    %% ========================================================================
    subgraph ENGAGE["🟦 PHASE 2 — MARKETPLACE & ENGAGEMENT (Stages 2–6)"]
        TRUST["Stage 2: Trust & Safety<br/>Verified Agent/Listing Badges<br/>Scam Flags · Rate Limits · Report & Block"]
        MSG["Stage 3 + P3 S7: Messaging<br/>Per-Listing Threads · SSE Real-Time<br/>Read Receipts · Attachments · Typing<br/>Edit/Delete (5m) · Abuse Reports"]
        LEADS["Stage 4: Agent Lead Pipeline<br/>New→Contacted→Viewing→Negotiating→<br/>Closed/Lost · Notes · Lead Reminders"]
        APPT["Stage 5: Appointment Scheduler<br/>Availability (Recurring/Specific/Blackout)<br/>Request/Confirm/Decline/Reschedule<br/>Video Link · Reminders 24h/1h · No-Show"]
        REVIEWS["Stage 6: Reviews & Ratings<br/>Verified-Only (Post-Viewing/Deal)<br/>Agent Response · Aggregates · Moderation"]
    end

    %% ========================================================================
    %% PHASE 3: TRANSACTIONS
    %% ========================================================================
    subgraph TRANSACT["🟪 PHASE 3 — TRANSACTION & CLOSING (Stages 1–2)"]
        OFFER["Stage 1: Offers & Counter-Offers<br/>Submit Offer → Counter Chain<br/>Accept / Reject / Withdraw<br/>Auto-Expiry Job · Rate Limited"]
        DEAL["Stage 2: Deal Completion<br/>Auto-Spawn on Offer Accept<br/>Required Docs Upload (KYC/Contract)<br/>Milestones Timeline + Deposit Tracking<br/>Dispute Flag → Admin Resolution"]
    end

    %% ========================================================================
    %% ADMIN OPS
    %% ========================================================================
    subgraph ADMIN_OPS["🟥 ADMIN & PLATFORM OPS (Phase 2 S7 + Phase 3 S8)"]
        AD_VERIFY["Agent Verification Review<br/>Approve / Reject + Reason"]
        AD_MOD["Unified Moderation Console<br/>Flagged Listings/Reviews · Open Reports<br/>Bulk Actions · Duplicate Detection & Merge"]
        AD_USERS["User Management<br/>Ban / Suspend / Reactivate + Expiry"]
        AD_DEAL["Deal Dispute Resolution<br/>Return to Progress / Cancel"]
        AD_AUDIT["Audit Trail & Decision Log<br/>Unified Query · CSV Export<br/>(Export itself logged)"]
        AD_PLATFORM["Platform Analytics & Controls<br/>Listings/Agents/Lead Funnel/Top<br/>Feature Flags · Announcements · Site Content"]
        AD_ENQ["Enquiry Management<br/>Public Enquiry Inbox · Status Tracking<br/>Search · Delete"]
    end

    %% ========================================================================
    %% SHARED INFRA & GLOBAL
    %% ========================================================================
    subgraph INFRA["⚙️ SHARED INFRA & GLOBAL (P2 S1/S8 + P3 S9)"]
        NOTIF["Notification Service (P2 S1)<br/>Event Config · Per-Event Prefs<br/>In-App Center + Bell + Daily Digest<br/>Email (Brevo HTTP API / SMTP fallback)"]
        ANA_AGENT["Agent Analytics (P2 S8)<br/>Views/Unique/Saves/Inquiries/Appts<br/>7d/30d Trends · Benchmark vs Similar"]
        GLOBAL["Global Polish (P3 S9)<br/>i18n (EN/HI) · Multi-Currency (Static Rates)<br/>WCAG 2.1 AA · SEO Meta/OG/JSON-LD<br/>sitemap.xml (Active only) · robots.txt"]
    end

    %% ========================================================================
    %% SYSTEM JOBS
    %% ========================================================================
    subgraph JOBS["🤖 SYSTEM ROBOTS / CRON JOBS"]
        J_EXP["Listing Expiry Job<br/>(Daily/15m · Idempotent · System Actor)"]
        J_RENEW["Renewal Reminder Job<br/>(7d Lead Time · Once Per Cycle)"]
        J_OFFER["Offer Expiry Job<br/>(Validity Past → Expired)"]
        J_APPT["Appointment Reminder Job<br/>(24h + 1h)"]
        J_LEAD["Lead Reminder Job<br/>(Agent-set Reminders)"]
        J_SSEARCH["Saved Search Alert Job<br/>(New Match / Price Drop · Day Dedup)"]
        J_DIGEST["Notification Digest Job<br/>(Daily Unread Summary)"]
        J_CLEAN["Orphan Media Cleanup Job<br/>(Cloudinary Unreferenced >24h · DryRun Dev)"]
        J_DUP["Duplicate Detection Job<br/>(Weekly · Address+Title Similarity)"]
    end

    %% ========================================================================
    %% FLOW CONNECTIONS
    %% ========================================================================
    G --> AUTH
    B --> AUTH
    A --> AUTH
    AD --> AUTH

    AUTH -->|"Agent role"| KYC
    KYC --> AD_VERIFY
    AD_VERIFY -->|"Approved ✅"| WIZARD
    AD_VERIFY -->|"Rejected ❌"| KYC

    WIZARD --> QUALITY
    QUALITY -->|"Pass ✅"| LIFECYCLE
    QUALITY -->|"Incomplete/Profane"| WIZARD
    LIFECYCLE -->|"Submit → Pending"| AD_MOD
    AD_MOD -->|"Approve → Active<br/>expires_at = now+90d"| LIFECYCLE
    AD_MOD -->|"Reject → Draft"| WIZARD

    LIFECYCLE -->|"ONLY stage = ACTIVE<br/>Visibility Rule Enforced"| SEARCH
    SEARCH --> MAP
    SEARCH --> RECENT
    SEARCH --> COMPARE
    SEARCH --> SAVED
    SEARCH --> RECS

    B --> SEARCH
    G --> SEARCH
    B --> MSG
    MSG -->|"SSE Real-Time"| NOTIF
    B --> APPT
    B --> OFFER
    A --> MSG
    MSG --> LEADS
    A --> APPT
    A --> LEADS

    APPT -->|"Status = Completed<br/>Review Eligibility"| REVIEWS
    B --> REVIEWS
    A -->|"Agent Response"| REVIEWS

    OFFER -->|"Accepted ✅<br/>Auto-Spawn Deal"| DEAL
    A --> OFFER
    DEAL -->|"Dispute"| AD_DEAL
    AD_DEAL -->|"Resolve + Decision Log"| AD_AUDIT
    DEAL -->|"Completed"| REVIEWS

    LIFECYCLE -->|"expires_at < now"| J_EXP
    J_EXP -->|"Flip to Expired<br/>(System Actor Record)"| LIFECYCLE
    J_RENEW -->|"Email + 1-Click Renew"| LIFECYCLE
    LIFECYCLE -->|"Agent Withdraw/Renew"| LIFECYCLE
    AD_MOD -->|"Admin Manual:<br/>Under Offer/Sold/Rented"| LIFECYCLE

    LIFECYCLE --> NOTIF
    OFFER --> NOTIF
    DEAL --> NOTIF
    APPT --> NOTIF
    LEADS --> NOTIF
    REVIEWS --> NOTIF
    SAVED --> NOTIF
    AD_USERS --> NOTIF
    AD_MOD --> NOTIF
    NOTIF -->|"In-App + Email + Digest"| B
    NOTIF -->|"In-App + Email + Digest"| A
    NOTIF -->|"In-App + Email"| AD

    J_OFFER --> NOTIF
    J_APPT --> NOTIF
    J_LEAD --> NOTIF
    J_SSEARCH --> NOTIF
    J_DIGEST --> NOTIF
    J_RENEW --> NOTIF
    J_CLEAN -->|"Cloudinary Cleanup"| WIZARD
    J_DUP --> AD_MOD

    AD --> AD_MOD
    AD --> AD_USERS
    AD --> AD_DEAL
    AD --> AD_AUDIT
    AD --> AD_PLATFORM
    AD_USERS -->|"Ban/Suspend/Reactivate"| AUTH
    AD_USERS -->|"Auto-Withdraw Active Listings"| LIFECYCLE
    AD_MOD -->|"Merge/Remove/Flag"| LIFECYCLE
    AD_MOD -->|"Flag Review"| REVIEWS

    SEARCH -->|"View Event"| ANA_AGENT
    SAVED -->|"Save Signal"| ANA_AGENT
    MSG -->|"Inquiry Signal"| ANA_AGENT
    APPT -->|"Appointment Signal"| ANA_AGENT
    REVIEWS -->|"Rating Aggregate"| SEARCH
    REVIEWS -->|"Rating Aggregate"| ANA_AGENT
    LIFECYCLE -->|"Active Only"| GLOBAL
    GLOBAL -.->|"Meta/JSON-LD/Sitemap"| SEARCH

    %% ========================================================================
    %% STYLING
    %% ========================================================================
    classDef phase1 fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px;
    classDef phase2 fill:#e3f2fd,stroke:#1565c0,stroke-width:2px;
    classDef phase3 fill:#f3e5f5,stroke:#6a1b9a,stroke-width:2px;
    classDef admin fill:#ffebee,stroke:#c62828,stroke-width:2px;
    classDef jobs fill:#fff8e1,stroke:#ef6c00,stroke-width:2px,stroke-dasharray: 5 5;
    classDef actors fill:#f5f5f5,stroke:#424242,stroke-width:2px;

    class AUTH,KYC,WIZARD,QUALITY,LIFECYCLE,SEARCH,MAP,RECENT phase1;
    class TRUST,MSG,LEADS,APPT,REVIEWS,SAVED,RECS,NOTIF,ANA_AGENT phase2;
    class COMPARE,OFFER,DEAL,GLOBAL phase3;
    class AD_VERIFY,AD_MOD,AD_USERS,AD_DEAL,AD_AUDIT,AD_PLATFORM admin;
    class J_EXP,J_RENEW,J_OFFER,J_APPT,J_LEAD,J_SSEARCH,J_DIGEST,J_CLEAN,J_DUP jobs;
    class G,B,A,AD,SYS actors;
```


## 2. 🔄 Listing Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> Draft: Agent creates listing
    Draft --> Draft: Save as Draft
    Draft --> PendingReview: Submit (Quality Gates + Approval)
    PendingReview --> Draft: Admin Reject + Reason
    PendingReview --> Active: Admin Approve (expires_at + 90d)

    Active --> Withdrawn: Agent Withdraw
    Withdrawn --> Active: Agent Renew (fresh expiry)
    Active --> Expired: System Job (past expiry)
    Expired --> Active: Agent Renew (fresh expiry)

    Active --> UnderOffer: Admin Manual
    UnderOffer --> Sold: Admin Manual
    UnderOffer --> Rented: Admin Manual
    UnderOffer --> Active: Admin (Offer Failed)

    Sold --> [*]
    Rented --> [*]

    note right of Active
        PUBLIC VISIBLE ✅
        Search, Map, Compare, Recs, Sitemap
        Edit Lock Enforced
    end note
```

### Visibility Rule
| Stage | Publicly Visible? | Editable? |
|---|:---:|:---:|
| Draft | ❌ | ✅ |
| Pending Review | ❌ | ❌ |
| Active | ✅ | ❌ |
| Withdrawn / Expired | ❌ | ❌ |
| Under Offer / Sold / Rented | ❌ | ❌ |

---

## 3. 🔄 Offer & Deal State Machines

### Offer Lifecycle
```mermaid
stateDiagram-v2
    [*] --> Pending: Buyer submits offer
    Pending --> Accepted: Agent Accept
    Pending --> Rejected: Agent Reject + Reason
    Pending --> Countered: Agent Counter
    Pending --> Withdrawn: Buyer Withdraw
    Pending --> Expired: System Job

    Countered --> Accepted: Buyer Accept Counter
    Countered --> Rejected: Buyer Reject Counter
    Countered --> Withdrawn: Buyer Withdraw
    Countered --> Expired: System Job

    Accepted --> [*]: Auto-spawns Deal
```

### Deal Lifecycle
```mermaid
stateDiagram-v2
    [*] --> DocumentsPending: Offer Accepted
    DocumentsPending --> InProgress: All Required Docs Uploaded
    DocumentsPending --> Cancelled: Buyer/Agent Cancel

    InProgress --> Completed: Both Parties Confirm
    InProgress --> Disputed: Buyer/Agent Dispute
    InProgress --> Cancelled: Buyer/Agent Cancel

    Disputed --> InProgress: Admin Resolve
    Disputed --> Cancelled: Admin Resolve
```

---

## 4. 🎭 Actors & Permissions

| Actor | Key Capabilities |
|---|---|
| **🟢 Guest** | Search, Map, Compare, View Active Listings, Recently Viewed (local). Prompted to login for Save/Contact/Offer. |
| **🔵 Buyer** | Save + Collections, Saved Searches + Alerts, Messaging, Appointments, Offers, Deals, Reviews, Reports/Blocks. |
| **🟠 Agent (Seller)** | KYC, 7-Step Wizard + Rich Media, Withdraw/Renew, Lead Pipeline, Availability, Offers/Counter, Deal Docs, Review Responses, Analytics. |
| **🔴 Admin** | Agent Verification, Listing Moderation, Unified Reports/Duplicates, Ban/Suspend, Dispute Resolution, Audit Log, Feature Flags, Announcements, Site Content, Enquiry Management. |
| **⚙️ System Jobs** | Auto-expiry, Reminders (listing/offer/appointment/lead), Saved Search Alerts, Daily Digest, Orphan Media Cleanup, Duplicate Detection. |

---

## 5. 🤖 Background Jobs Summary

| Job | Frequency | Purpose | Idempotent? |
|---|---|---|---|
| Listing Expiry | Daily / 15m | Active past `expires_at` → Expired | ✅ Atomic |
| Renewal Reminder | Daily | 7d before expiry → 1 email/cycle | ✅ Tracked per cycle |
| Offer Expiry | 15m | Past `validityUntil` → Expired | ✅ |
| Appointment Reminders | 15m | 24h + 1h before viewing | ✅ Flags |
| Lead Reminders | 15m | Agent-set reminders | ✅ |
| Saved Search Alerts | Event + 1h scan | New match / Price drop alerts | ✅ Day-bucket dedup |
| Notification Digest | Daily | Unread 24h summary email | ✅ Per-user/day |
| Orphan Media Cleanup | Daily | Delete Cloudinary assets unreferenced >24h | ✅ Dry-run in dev |
| Duplicate Detection | Weekly | Same address + similar title → Suggestion | ✅ Windowed |

---

## 6. 📧 Email Delivery

All backend email goes through `Server/utils/email.js`.

| Environment | Provider | How it works |
|---|---|---|
| Production | Brevo HTTP API | Uses `BREVO_API_KEY` to POST to `https://api.brevo.com/v3/smtp/email`. Uses `EMAIL_FROM` as the sender. Has a 10 second timeout. |
| Local | Nodemailer SMTP | Used when `BREVO_API_KEY` is empty. Uses the `SMTP_*` and `EMAIL_*` values with 8–10 second timeouts. |

Email variables:

- `BREVO_API_KEY` — Brevo API key. Set it in production. Leave it empty locally to use SMTP.
- `EMAIL_FROM` — Sender address and name, for example `PlotVista <plotvista.app@gmail.com>`.

Render free tier blocks outbound SMTP ports 587 and 465. The Brevo HTTP API avoids this limit.

---

## 7. 📦 Phases & Stages Map (26 Stages)

- **Phase 1 — Foundation (9 Stages):** Auth, Agent Verification, State Machine, Wizard+Media, Completeness+Profanity, Lifecycle+Expiry, Search, Map, Recently Viewed.
- **Phase 2 — Marketplace (8 Stages):** Saved+Notifications, Trust & Safety, Messaging, Lead Pipeline, Appointments, Reviews, Admin Ops, Agent Analytics.
- **Phase 3 — Transactions & Global (9 Stages):** Offers, Deals, Comparison, Saved Searches, Recommendations, Rich Media, Security+Messaging Extras, Platform Ops, i18n/WCAG/Currency/SEO.