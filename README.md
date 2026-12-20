<div align="center">

# 🏛️ PlotVista

## 🗺️ Architecture & System Flow
Complete Phase 1–3 flow (Mermaid diagrams + state machines): [ARCHITECTURE.md](./ARCHITECTURE.md)

### *Curated Living. Quiet Luxury. Real Connections.*

A premium real-estate discovery and advisory platform that connects discerning buyers with distinctive homes — and helps sellers present their properties with care and discretion.

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-20+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-5-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

[![License](https://img.shields.io/badge/License-Private-red?style=for-the-badge)](./LICENSE)
[![Status](https://img.shields.io/badge/Status-Stage%204%20In%20Progress-yellow?style=for-the-badge)]()
[![Tests](https://img.shields.io/badge/Tests-38%20Passing-brightgreen?style=for-the-badge&logo=jest&logoColor=white)]()

</div>

---

## 📖 Table of Contents

- [🎯 Project Goal](#-project-goal)
- [✨ Vision & Brand](#-vision--brand)
- [🧩 Key Features](#-key-features)
- [🛠️ Tech Stack](#️-tech-stack)
- [🏗️ Architecture](#️-architecture)
- [📊 Project Progress](#-project-progress)
- [🚀 Getting Started](#-getting-started)
- [📁 Project Structure](#-project-structure)
- [🔐 Environment Variables](#-environment-variables)
- [🧪 Testing](#-testing)
- [🗺️ Roadmap](#️-roadmap)
- [🤝 Contributing](#-contributing)
- [📚 Documentation](#-documentation)
- [📄 License](#-license)

---

## 🎯 Project Goal

**PlotVista** is a **luxury real-estate discovery and advisor concept** built for buyers who value curation over volume. Unlike crowded listing marketplaces, PlotVista delivers a calm, editorial, image-led experience — helping buyers find distinctive homes, connect with knowledgeable advisors, and giving sellers a discreet, professional stage to market their properties.

### Why PlotVista?

| Traditional Marketplaces | PlotVista |
|---|---|
| 🏘️ Volume-driven | 🎨 Curation-driven |
| 📊 Spreadsheet-feel | 📖 Editorial feel |
| 🤖 Algorithmic noise | 👤 Advisor-led guidance |
| 🔓 Public exposure | 🔒 Discreet marketing |

### Core Objectives

1. **Discover** — Help buyers find distinctive, high-end homes through a curated discovery experience.
2. **Connect** — Bridge serious buyers with trusted, verified advisors.
3. **Empower Sellers** — Provide sellers a professional, guided listing workflow with quality controls.
4. **Preserve Trust** — Enforce verification, approval gates, and quality checkpoints at every stage.

---

## ✨ Vision & Brand

> **"Your home deserves a quiet stage."**

- **Brand Position:** Premium, editorial, discreet, personal, selective
- **Audience:** High-end buyers, sellers, and advisors/agents
- **Visual Language:** Generous whitespace, large photography, dark neutral overlays, monochrome controls, editorial serif headings
- **Typography:** Inter (body), Playfair Display (headings), Geist Variable (UI)
- **Copy Tone:** Calm, confident, understated

---

## 🧩 Key Features

### ✅ Implemented

<table>
<tr>
<td width="50%">

**🔐 Authentication & Accounts**
- Email + password signup/login
- Email verification flow
- Password recovery & reset
- HttpOnly JWT cookie sessions
- Multi-device session management

**👤 User Profiles**
- Personal details editing
- Buyer search preferences
- Avatar upload with crop
- Signed-in device list + revoke

</td>
<td width="50%">

**🏡 Seller Listing Workflow**
- Draft → Pending Review → Active stages
- Seller verification submission
- Image upload (Cloudinary)
- Admin approval API
- Rejection with reason
- Withdraw & Save-as-Draft

**🛡️ Admin Panel**
- Pending listings queue
- Approve/reject actions (API complete, UI partial)
- Email notification feedback

</td>
</tr>
</table>

### 🚧 In Progress (Stage 4)

- Multi-step listing creation wizard (7 steps)
- Structured pricing (sale / rent — no free-text price)
- Type-specific fields (config-driven)
- Amenities multi-select
- **Media pipeline** — client compression + server WebP variants
- Drag-reorder photos, cover, captions
- Location with autocomplete + draggable map pin
- Local browser backup with conflict resolution
- Read-only mode outside Draft
- Blocked-submission UI (unapproved agents)

### 🔮 Planned

- Completeness score + profanity filter (Stage 5)
- Listing expiry & lifecycle automation (Stage 6)
- Public search with price/attribute filters (Stage 7)
- Map view & clustering (Stage 8)
- Recently viewed + polish (Stage 9)
- Video, 360° embeds, floor plans (Phase 3)

---

## 🛠️ Tech Stack

### 🎨 Frontend

<div align="center">

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | ![React](https://img.shields.io/badge/-React-61DAFB?logo=react&logoColor=black&style=flat-square) | 19 |
| Build Tool | ![Vite](https://img.shields.io/badge/-Vite-646CFF?logo=vite&logoColor=white&style=flat-square) | 7 |
| Styling | ![Tailwind](https://img.shields.io/badge/-Tailwind_4-06B6D4?logo=tailwindcss&logoColor=white&style=flat-square) | 4 |
| Routing | ![React Router](https://img.shields.io/badge/-React_Router-CA4245?logo=reactrouter&logoColor=white&style=flat-square) | 7 |
| HTTP Client | ![Axios](https://img.shields.io/badge/-Axios-5A29E4?logo=axios&logoColor=white&style=flat-square) | Latest |
| Icons | ![Lucide](https://img.shields.io/badge/-Lucide-F56565?logo=lucide&logoColor=white&style=flat-square) | Latest |
| UI Primitives | ![shadcn](https://img.shields.io/badge/-shadcn/ui-000000?logo=shadcnui&logoColor=white&style=flat-square) | Latest |

</div>

### ⚙️ Backend

<div align="center">

| Layer | Technology | Version |
|-------|-----------|---------|
| Runtime | ![Node.js](https://img.shields.io/badge/-Node.js-339933?logo=nodedotjs&logoColor=white&style=flat-square) | 20+ |
| Framework | ![Express](https://img.shields.io/badge/-Express_5-000000?logo=express&logoColor=white&style=flat-square) | 5 |
| Database | ![MongoDB](https://img.shields.io/badge/-MongoDB-47A248?logo=mongodb&logoColor=white&style=flat-square) | 7 |
| ODM | ![Mongoose](https://img.shields.io/badge/-Mongoose-880000?logo=mongoose&logoColor=white&style=flat-square) | 8 |
| Auth | ![JWT](https://img.shields.io/badge/-JWT-000000?logo=jsonwebtokens&logoColor=white&style=flat-square) | HttpOnly Cookies |
| Hashing | ![bcrypt](https://img.shields.io/badge/-bcrypt-338033?style=flat-square) | — |
| Media | ![Cloudinary](https://img.shields.io/badge/-Cloudinary-3448C5?logo=cloudinary&logoColor=white&style=flat-square) | — |
| Uploads | ![Multer](https://img.shields.io/badge/-Multer-FF6600?style=flat-square) | — |
| Email | ![Nodemailer](https://img.shields.io/badge/-Nodemailer-30B980?style=flat-square) | — |
| Image Processing | ![Sharp](https://img.shields.io/badge/-Sharp-99CC00?style=flat-square) | *(Stage 4)* |

</div>

### 🧪 DevOps & Tools

<div align="center">

![Git](https://img.shields.io/badge/-Git-F05032?logo=git&logoColor=white&style=flat-square)
![GitHub](https://img.shields.io/badge/-GitHub-181717?logo=github&logoColor=white&style=flat-square)
![ESLint](https://img.shields.io/badge/-ESLint-4B32C3?logo=eslint&logoColor=white&style=flat-square)
![Jest](https://img.shields.io/badge/-Jest-C21325?logo=jest&logoColor=white&style=flat-square)
![Postman](https://img.shields.io/badge/-Postman-FF6C37?logo=postman&logoColor=white&style=flat-square)

</div>

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT (React 19 + Vite)                 │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐    │
│  │ Auth Pages   │  │  Listings    │  │  Admin Panel       │    │
│  │ /login       │  │  /my-listings│  │  /admin/listings   │    │
│  │ /signup      │  │  /listings/* │  │                    │    │
│  └──────────────┘  └──────────────┘  └────────────────────┘    │
│           │                │                    │               │
│           └────────────────┼────────────────────┘               │
│                            ▼                                    │
│                    Axios API Client (cookies)                   │
└─────────────────────────────┬───────────────────────────────────┘
                              │ HTTPS + HttpOnly Cookie
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    SERVER (Express 5 + Node.js)                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  Routes → Middleware (auth, ownership, rate-limit)      │   │
│  │       → Controllers → Models (Mongoose)                 │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Services:  JWT · bcrypt · Nodemailer · Cloudinary · Multer    │
└─────────────────────────────┬───────────────────────────────────┘
                              │
              ┌───────────────┼───────────────┐
              ▼               ▼               ▼
        ┌──────────┐   ┌──────────┐   ┌────────────┐
        │ MongoDB  │   │Cloudinary│   │  SMTP      │
        │ (data)   │   │ (images) │   │  (email)   │
        └──────────┘   └──────────┘   └────────────┘
```

---

## 📊 Project Progress

### 🎯 Overall Completion

```
Phase 1 — Foundation & Listing Journey  ████████░░  80%
Phase 2 — Discovery & Marketplace        ░░░░░░░░░░   0%
Phase 3 — Rich Media & Transactions      ░░░░░░░░░░   0%
```

### 📍 Stage Tracker

| Stage | Feature | Status | Progress |
|:-----:|---------|:------:|:--------:|
| **1** | Agent Identity & Auth | ✅ Done | 100% |
| **2** | Agent Verification & Approval | 🟡 Partial | 70% |
| **3** | Listing Journey & Edit Lock | ✅ Done | 100% |
| **4** | **Listing Creation Form + Media** | 🟡 **In Progress** | **0%** |
| 5 | Completeness Score + Profanity Filter | ⏳ Planned | 0% |
| 6 | Lifecycle (Expiry, Withdraw, Under Offer) | ⏳ Planned | 0% |
| 7 | Search & Filters | ⏳ Planned | 0% |
| 8 | Map View & Clustering | ⏳ Planned | 0% |
| 9 | Recently Viewed + Polish | ⏳ Planned | 0% |

**Legend:** ✅ Done · 🟡 In Progress · ⏳ Planned · ❌ Blocked

### 🧪 Test Coverage

| Suite | Tests | Status |
|-------|:-----:|:------:|
| Listing lifecycle transitions | 10+ | ✅ |
| Seller-verification gating | 6+ | ✅ |
| Admin authorization | 5+ | ✅ |
| Avatar upload & error handling | 4+ | ✅ |
| Profile updates | 5+ | ✅ |
| Device sessions | 8+ | ✅ |
| **Total** | **38** | ✅ **All Passing** |

> ⚠️ Backend tests use local stubs for Cloudinary/MongoDB. Live integration tests are documented in `Server/TESTING.txt`.

### 🔍 Known Gaps (Tracked)

- [ ] `POST /api/properties` bypasses seller-verification check
- [ ] Admin verification review API/UI missing
- [ ] Verification response omits `status` + `rejectionReason`
- [ ] `propertyImagesController` response still references stale `publishedAt`
- [ ] `/properties` and `/journal` navbar links → 404
- [ ] `/agents` page is placeholder only
- [ ] No public listing discovery API

---

## 🚀 Getting Started

### Prerequisites

```bash
✅ Node.js >= 20.x
✅ npm >= 10.x
✅ MongoDB (local or Atlas)
✅ Cloudinary account
✅ SMTP credentials (Gmail App Password or transactional provider)
```

### 1️⃣ Clone the Repository

```bash
git clone https://github.com/tejendrathakur061/PlotVista plotvista
cd plotvista
```

### 2️⃣ Backend Setup

```bash
cd Server
npm install
cp .env.example .env      # then edit .env with your credentials
npm run dev               # starts on http://localhost:5000
```

### 3️⃣ Frontend Setup

```bash
cd ../Client
npm install
npm run dev               # starts on http://localhost:5173
```

### 4️⃣ Create Initial Admin

Public signup does not allow admin creation. Insert directly into MongoDB:

```js
// In MongoDB shell or Compass
db.users.updateOne(
  { email: "admin@plotvista.com" },
  { $set: { role: "admin", emailVerified: true } }
)
```

### 5️⃣ Verify Setup

| Check | URL |
|-------|-----|
| Frontend | http://localhost:5173 |
| Backend health | http://localhost:5000/api/auth/me |
| MongoDB | Check connection log in terminal |

---

## 📁 Project Structure

```
plotvista/
│
├── 📂 Client/                          # React + Vite frontend
│   ├── src/
│   │   ├── components/                 # Shared UI components
│   │   │   ├── layout/                 # Navbar, Footer
│   │   │   └── ui/                     # Button, Input, Label
│   │   ├── config/                     # 🆕 Stage 4 configs
│   │   │   ├── propertyTypes.js        # Property type fields
│   │   │   └── amenities.js            # Amenity list
│   │   ├── data/
│   │   │   └── properties.js           # 🚧 Static demo data
│   │   ├── lib/
│   │   │   └── api.js                  # Axios instance
│   │   ├── pages/
│   │   │   ├── ListingWizard/          # 🆕 Stage 4 wizard
│   │   │   │   ├── steps/              # 7 step components
│   │   │   │   ├── components/         # Uploader, Map, Grid
│   │   │   │   └── useWizardDraft.js   # Local backup
│   │   │   ├── Admin/
│   │   │   ├── Auth/
│   │   │   └── Profile/
│   │   ├── App.jsx                     # Route registry
│   │   └── index.css                   # Tailwind + fonts
│   └── package.json
│
├── 📂 Server/                          # Express + Mongoose backend
│   ├── config/                         # 🆕 Stage 4 configs
│   │   ├── propertyTypes.js
│   │   └── amenities.js
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── propertyController.js
│   │   ├── propertyImagesController.js
│   │   └── userController.js
│   ├── middleware/
│   │   ├── auth.js
│   │   └── rateLimiter.js
│   ├── models/
│   │   ├── User.js
│   │   ├── UserSession.js
│   │   ├── Property.js
│   │   ├── SellerVerification.js
│   │   ├── EmailVerification.js
│   │   └── PasswordReset.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── userRoutes.js
│   │   └── propertyRoutes.js
│   ├── tests/                          # Jest test suite
│   ├── TESTING.txt                     # Manual testing guide
│   ├── DEVICE_SESSIONS.txt             # Session behavior doc
│   └── package.json
│
├── 📄 PLOTVISTA_PROJECT_HANDOFF.txt    # Project snapshot
├── 📄 Stage4_Spec.txt                  # Stage 4 spec
└── 📄 README.md                        # ← you are here
```

---

## 🔐 Environment Variables

Create `Server/.env` — **never commit this file**.

```env
# ─── Server ────────────────────────────────
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173

# ─── Database ──────────────────────────────
MONGO_URI=mongodb://localhost:27017/plotvista

# ─── Auth ──────────────────────────────────
JWT_SECRET=replace_with_strong_random_string
JWT_EXPIRES_IN=7d

# ─── Email (SMTP) ──────────────────────────
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
EMAIL_FROM="PlotVista <noreply@plotvista.com>"

# ─── Cloudinary ────────────────────────────
CLOUDINARY_CLOUD_NAME=your_cloud
CLOUDINARY_API_KEY=your_key
CLOUDINARY_API_SECRET=your_secret
```

Frontend `Client/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

> 🚨 **Security:** Never commit `.env`, secrets, cookies, DB URIs, or API keys. Use `.gitignore`.

---

## 🧪 Testing

### Backend

```bash
cd Server
npm test                              # run full suite
npm run migrate:token-retention       # token cleanup migration
```

### Frontend

```bash
cd Client
npm run lint                          # ESLint
npm run build                         # production build check
```

### Manual Testing

Detailed manual + API test guide: **`Server/TESTING.txt`**

> ⚠️ Do **not** use production data for testing. Always use disposable dev resources.

---

## 🗺️ Roadmap

```
Phase 1 ▸ Foundation & Listing Journey
├─ ✅ Stage 1 — Agent Identity & Auth
├─ 🟡 Stage 2 — Verification & Approval
├─ ✅ Stage 3 — Listing Journey + Edit Lock
└─ 🟡 Stage 4 — Listing Creation Form + Media   ◀── You are here

Phase 2 ▸ Discovery & Marketplace
├─ ⏳ Stage 5 — Completeness Score + Profanity Filter
├─ ⏳ Stage 6 — Lifecycle Automation
├─ ⏳ Stage 7 — Public Search & Filters
└─ ⏳ Stage 8 — Map View & Clustering

Phase 3 ▸ Rich Media & Transactions
├─ ⏳ Stage 9 — Polish & Recently Viewed
├─ ⏳ Video / 360° / Floor Plans
└─ ⏳ Offers & Transactions
```

### Next Immediate Steps

1. ✅ Expose verification `status` to frontend
2. ✅ Expand Property schema for Stage 4 fields
3. ✅ Build 7-step listing wizard
4. ✅ Media pipeline (compression + WebP variants)
5. ✅ Local backup with conflict resolution
6. ✅ Read-only + submit-guard UI
7. 🔜 Admin verification review API/UI
8. 🔜 Fix verification bypass on `POST /api/properties`

---

## 🤝 Contributing

### Branch Strategy

```
main            ← production
  └── develop   ← integration
        └── feat/stage4-wizard
        └── fix/verification-bypass
        └── chore/update-readme
```

### Commit Convention

```
feat(stage4): add media pipeline with Sharp
fix(auth): enforce verification on POST /properties
docs(readme): update tech stack
chore(deps): bump mongoose to 8.x
```

### Pre-PR Checklist

- [ ] `npm test` passes (server)
- [ ] `npm run build` passes (client)
- [ ] `npm run lint` clean
- [ ] No secrets in diff
- [ ] Tests added for new behavior
- [ ] README updated if API changed

### Code Review Rules

- **Server is the guard** — client-side validation never trusted alone
- **One listing per session** — wizard updates same draft, never creates new
- **Never touch Stage 3 journey** — transitions, edit lock, submit stay intact
- **Config over hardcoding** — type fields, amenities live in config files

---

## 📚 Documentation

| Document | Purpose |
|----------|---------|
| 📄 [`Server/TESTING.txt`](./Server/TESTING.txt) | Backend setup + manual/API testing |
| 📄 [`Server/DEVICE_SESSIONS.txt`](./Server/DEVICE_SESSIONS.txt) | Session behavior & revocation |
| 📄 [`PLOTVISTA_PROJECT_HANDOFF.txt`](./PLOTVISTA_PROJECT_HANDOFF.txt) | Project snapshot for new devs |
| 📄 `Stage4_Spec.txt` | Current stage requirements |

---

## 📄 License

**Private & Proprietary.** All rights reserved.

This project is not open-source. Unauthorized use, distribution, or reproduction is prohibited without explicit permission.

---

<div align="center">

### 🏛️ PlotVista

*"Find a home that defines you."*

Built with care for those who value quiet luxury.

[⬆ Back to Top](#️-plotvista)

</div>
