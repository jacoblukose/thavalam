# Pocket Garage — iOS App Plan (React Native + Expo)

Created: **2026-12-25**
Scope: **iOS only** (Android deferred until iOS ships to TestFlight / App Store; keep Expo code cross-platform friendly).
Backend: Existing Express 5 + Drizzle + Supabase backend at **`https://pocketgarage.club/api`** (Azure App Service `thavalam-app`, Linux B1, Central India).

---

## Goals & Non-Goals

**In scope (iOS v1):**
- Feature parity with the web app: Auth, Garage, Vehicles, Service Records, Fuel/Charge Logs, Build Notes, Documents (with camera/PDF upload), Sharing, Notifications, Profile/Settings, Data Export, Account Deletion.
- Native iOS essentials: Sign in with Apple, native Google Sign-In, Keychain-backed auth token, camera/photo/PDF picker, native Share Sheet, dark/light mode, push notifications for expiry & sharing alerts.
- TestFlight beta → App Store release.

**Out of scope for v1 (defer):**
- Android build, Play Store setup, FCM.
- Full offline write-sync / local SQLite DB (start with React Query caching + retry).
- Widgets / Siri Shortcuts / Watch app.
- Multi-region backend scaling.

---

## Repository Layout

Keep the existing web app (`client/`, `server/`, `shared/`) untouched and add an Expo app under `mobile/`:

```text
thavalam/
├── client/          # Existing React 19 + Vite web app
├── server/          # Existing Express 5 API
├── shared/          # Drizzle schema + Zod validation (shared/schema.ts)
├── docs/            # Billing & architecture notes
├── .planning/       # Project plans (this file)
└── mobile/          # New Expo (React Native + TypeScript) app (iOS first)
    ├── app/         # Expo Router file-based screens
    ├── src/
    │   ├── api/     # Typed API client pointing at EXPO_PUBLIC_API_URL
    │   ├── auth/    # SecureStore token + Google/Apple sign-in hooks
    │   ├── components/
    │   ├── hooks/
    │   └── theme/
    ├── app.json
    └── package.json
```

> Reuse types & Zod schemas from `shared/schema.ts` (avoid duplicating interfaces across web and mobile).

---

## Phase 0 — Backend & Infra Prerequisites

Before building the iOS client, harden and extend the existing backend so mobile auth and document handling pass security & App Store review:

- [ ] **Set `SUPABASE_SERVICE_KEY` in Azure App Settings** (`thavalam-app`) — currently missing; required by `server/supabase-storage.ts:11-16` for document uploads/deletes.
- [ ] **Enable `alwaysOn: true`** on `thavalam-app` (included in B1 at no extra cost) to eliminate cold starts.
- [ ] **Make Supabase bucket `vehicle-documents` private + add signed URL endpoint** (`server/supabase-storage.ts:42`, see `TODO-PUBLIC-LAUNCH.md` item #2):
  - Add `GET /api/vehicles/:vehicleId/documents/:docId/url` returning a short-lived signed URL (e.g., 5 min) after verifying ownership/share access.
- [ ] **Add Bearer-token auth alongside session cookies** (`server/auth.ts`, `server/routes.ts:62-67`):
  - Keep existing `connect-pg-simple` cookie auth working identically for web.
  - Add opaque DB-backed token (or signed JWT) authentication checked via `Authorization: Bearer <token>` in `requireAuth` and auth endpoints (`/api/auth/me`, `/api/auth/profile`, `/api/auth/data-export`, `/api/auth/account`, `/api/auth/logout`).
- [ ] **Add mobile Google Sign-In endpoint:**
  - `POST /api/auth/mobile/google` — accepts Google ID token from iOS, verifies it server-side against Google's token audience, upserts user in `users`, returns `{ token, user }`.
  - Add an **iOS OAuth 2.0 Client ID** in Google Cloud Console project `563955314513` (separate from the Web Client ID).
- [ ] **Add Sign in with Apple (mandatory per App Store Guideline 4.8):**
  - Add nullable `apple_id` column (unique) to `users` in `shared/schema.ts` (and make `google_id` nullable so Apple-only users can sign up).
  - Add `POST /api/auth/mobile/apple` — verifies Apple `identityToken` JWT against Apple's JWKS, upserts user, returns `{ token, user }`.
  - Handle Apple's private-relay email and first-sign-in-only name payload.
- [ ] **Verify account deletion compliance** (`DELETE /api/auth/account` in `server/auth.ts:249`):
  - Confirm it cascades all DB rows, removes uploaded files from Supabase Storage, revokes tokens/sessions, and works with Bearer auth.
- [ ] **Add `push_tokens` table & endpoints** (for Phase 3 push alerts):
  - `POST /api/notifications/push-token` and `DELETE /api/notifications/push-token` storing Expo Push Token per user/device.
- [ ] **Optional local-dev fix:** Make SSL conditional on non-local hosts in `server/db.ts:8-12` so local Postgres works without TLS.

**Done when:** Existing web app tests (`npm test`) and type checks (`npm run check`) pass, and new mobile auth endpoints work via `curl` with a Bearer token.

---

## Phase 1 — Local Toolchain & Expo Scaffold

- [ ] **Update macOS & Xcode** (machine is currently on macOS 14 / Xcode 15.0.1; App Store submissions require a recent Xcode/iOS SDK release).
- [ ] **Enroll in Apple Developer Program** ($99/year) — can be done during Phase 1/2, required for device testing of Sign in with Apple, APNs push, TestFlight, and App Store.
- [ ] **Scaffold `mobile/`** with Expo + TypeScript + Expo Router.
- [ ] **Core dependencies:**
  - Navigation & state: `expo-router`, `@tanstack/react-query`
  - Secure storage & auth: `expo-secure-store`, `expo-apple-authentication`, `@react-native-google-signin/google-signin` *(requires Expo dev build, not Expo Go)*
  - Media & files: `expo-image-picker`, `expo-document-picker`, `expo-file-system`, `expo-sharing`
  - Notifications & feel: `expo-notifications`, `expo-haptics`, `react-native-safe-area-context`
- [ ] **App identity:**
  - Name: `Pocket Garage`
  - Bundle ID: `club.pocketgarage.app` *(confirm before first build)*
  - URL scheme: `pocketgarage`
  - Env config: `EXPO_PUBLIC_API_URL=https://pocketgarage.club/api`
- [ ] **API client (`mobile/src/api/`):**
  - Mirror `client/src/lib/api.ts` endpoints with configurable `API_BASE`, automatic `Authorization: Bearer <token>` header from `expo-secure-store`, and 401 → sign-out handling.

**Done when:** App boots in the iOS Simulator (dev build), loads config, and hits `GET /api/auth/me` cleanly.

---

## Phase 2 — iOS MVP Screens (Feature Parity)

Mirror all existing routes and workflows (`shared/schema.ts`, `server/routes.ts`):

1. **Auth Screen**
   - Sign in with Apple button (prominent, Guideline 4.8 compliant)
   - Sign in with Google button
   - Links to Privacy Policy (`https://pocketgarage.club/privacy`) and Terms (`https://pocketgarage.club/terms`)
2. **Garage (Home Tab)**
   - Vehicle selector / cards (owned + shared badge)
   - Health / next-service summary & upcoming document expiry alerts
   - Create / edit / delete vehicle (nickname, model, year, odo, service interval km/months, location, status, fuel type, tank capacity, tags)
3. **Vehicle Detail (Tabbed / Segmented)**
   - **Services:** list, add, edit, delete service records (title, date, odometer, amount, workshop, items)
   - **Fuel / Charge:** list, add, edit, delete logs (date, amount, cost, odo, fullTank, station, notes) + efficiency display
   - **Build Notes:** key-value specs (date, cost, notes), add/edit/delete
   - **Documents:** insurance & PUC list with expiry badges, **Camera scan / Photo Library / PDF picker** upload (`multipart/form-data`), in-app preview via signed URL, delete
   - **Sharing (owner only):** list shares, share by email, remove share
4. **Notifications Tab / Bell**
   - List notifications, mark single read, mark all read, clear all
5. **Profile & Settings Tab**
   - Alias & avatar color display
   - Currency (`INR`, `USD`, `EUR`, `GBP`, `AED`, `AUD`, `CAD`, `SGD`, `JPY`) & timezone pickers (matching `server/auth.ts:189-194`)
   - Download my data → native iOS Share Sheet (`expo-file-system` + `expo-sharing`)
   - Delete account (explicit two-step confirmation)
   - Sign out

**Done when:** All core CRUD flows work end-to-end on a real iPhone against production (or staging) with both Apple and Google sign-in.

---

## Phase 3 — Native Polish & Push Notifications

- [ ] **Push notifications (APNs via Expo Push):**
  - Register APNs key in Apple Developer / Expo.
  - Notify on: vehicle shared with you, upcoming insurance/PUC expiry, upcoming service due.
- [ ] **UX polish:**
  - Pull-to-refresh on all lists, haptics on saves/deletes, keyboard avoidance on forms, dark mode default + light mode toggle, empty states, error banners.
- [ ] **Optional v1.1:** Face ID / passcode lock (`expo-local-authentication`) before opening sensitive vehicle documents.
- [ ] **Basic crash/error reporting** (e.g., Sentry free tier) before external beta.

---

## Phase 4 — TestFlight & App Store Launch

- [ ] **Apple Developer setup:** App ID (`club.pocketgarage.app`), enable *Sign in with Apple* + *Push Notifications*, configure APNs key.
- [ ] **App Store Connect:**
  - 1024×1024 app icon & splash screen
  - iPhone screenshots (6.9" and/or 6.5" required sizes)
  - Privacy Nutrition Labels (contact info, user content/documents, identifiers)
  - Privacy Policy URL: `https://pocketgarage.club/privacy`
  - Support URL / email: `support@pocketgarage.club` (ensure mail/page is active)
  - App Review notes explaining Sign in with Apple / Google and test credentials if needed
- [ ] **Build & submit:** EAS Build (or local Xcode archive) → **Internal TestFlight** → **External TestFlight** → **App Store Review**.

---

## Cost Estimate (iOS Only)

| Item | Cost | Notes |
| :--- | :--- | :--- |
| Apple Developer Program | **$99 / year** (~₹8.5k–₹9.5k/yr) | Required for device capabilities, TestFlight & App Store |
| Azure App Service (`thavalam-plan` B1) | **$0 out-of-pocket** | ~$11.50/mo covered by VS Enterprise credit (`spendingLimit: On`) |
| Supabase | **$0** Free *(or $25/mo Pro)* | Sufficient until >500 MB DB / 1 GB storage / 5 GB egress |
| Expo / EAS Build | **$0** Free tier | Plus free local builds on your Mac |
| Push notifications (APNs / Expo Push) | **$0** | Free at early/mid scale |
| Hardware (Mac) | **$0** | Already owned *(plan macOS + Xcode upgrade)* |
| **Total new cash outlay** | **$99 / year** | Before any future Supabase upgrade |

---

## Open Decisions Before Starting (with Recommendations)

Lock these in before implementing Phase 0 / Phase 1:

| # | Decision | Options | Recommended Default | Why |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **iOS Bundle ID** | `club.pocketgarage.app` vs custom | `club.pocketgarage.app` | Matches canonical domain `pocketgarage.club` in reverse-DNS format; permanent once submitted to App Store Connect. |
| 2 | **Mobile auth token format** | DB-backed opaque random token vs JWT + refresh token | **DB-backed opaque token** | Instant server-side revocation on logout / account deletion, no signing-key rotation or refresh race conditions, and you already have PostgreSQL via Drizzle. |
| 3 | **Google Sign-In library** | `@react-native-google-signin/google-signin` vs `expo-auth-session` | **`@react-native-google-signin/google-signin`** | Best native iOS sheet UX; note it requires an Expo dev build (not Expo Go) and an iOS OAuth Client ID in Google Cloud project `563955314513`. |
| 4 | **Styling approach** | `StyleSheet` + theme tokens vs NativeWind | **`StyleSheet` + theme tokens** | Avoids Tailwind/Metro bundler version friction on Expo/React Native upgrades and keeps dark/light tokens explicit; pick NativeWind if you strongly prefer utility classes matching `client/`. |
| 5 | **macOS / Xcode upgrade timing** | Upgrade before Phase 1 vs before TestFlight | Upgrade before Phase 1 dev builds | Machine is currently on macOS 14 / Xcode 15.0.1; recent iOS SDKs are required for App Store submissions and newer Expo SDK versions. |
| 6 | **Repo layout** | `mobile/` inside this monorepo vs separate repo | **`mobile/` in this monorepo** | Shares `shared/schema.ts` directly and keeps web + API + mobile changes in sync. |

---

## Resume Context (for Next Session)

- **Branch / latest pushed commit:** `main` (`15eada0` — Azure billing doc + `azure-ops` skill added).
- **This plan file:** `.planning/ios-expo-plan.md` (uncommitted — commit when ready).
- **Existing references to read first when resuming:**
  - `docs/billing/azure.md` (Azure snapshot: `thavalam-app` Linux B1, `spendingLimit: On`, ~$11.50/mo covered by VS Enterprise credit)
  - `.agents/skills/azure-ops/SKILL.md` (Azure CLI helper: `./.agents/skills/azure-ops/scripts/check-azure.sh`)
  - `shared/schema.ts`, `server/auth.ts`, `server/routes.ts`, `server/supabase-storage.ts`, `server/db.ts`
  - `TODO-PUBLIC-LAUNCH.md` (item #2 covers private Supabase bucket + signed URLs)
- **Known live gaps to address first in Phase 0:**
  1. `SUPABASE_SERVICE_KEY` is missing from Azure `thavalam-app` App Settings.
  2. `alwaysOn` is `false` on `thavalam-app` (supported on B1 at no extra cost).
  3. `vehicle-documents` Supabase bucket currently returns public URLs (`/object/public/...`).
  4. Local dev needs `node_modules/` (`npm install`), `.env`, reachable TLS Postgres (or conditional SSL in `server/db.ts`), and `PORT=5001` (macOS AirPlay occupies port `5000`).
- **First step when resuming:** Confirm decisions #1–#6 above, then begin **Phase 0** (backend & infra prep).
