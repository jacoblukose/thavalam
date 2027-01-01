# Pocket Garage — Security Posture & Hardening Roadmap

**Last updated:** 2027-01-01  
**Baseline audited:** `main` @ `db10f03` (remediations merged in PR #37 & PR #41 / `cec439e`)  
**New since baseline:** Partner Onboarding Phase 1 (`PR #44`, `6a3d64e`) added `service_providers`, `shared_bills`, and `server/partner-routes.ts` — see [Open Follow-Up Items](#4-open-follow-up-items-hardening-roadmap) for its pending RLS & review check.  
**Framework references:** OWASP Top 10:2021, OWASP ASVS 4.0.3, OWASP API Security Top 10:2023, OWASP LLM02:2025 / NIST AI RMF 1.0, OWASP Secrets Management / NIST SP 800-57, SLSA v1.0 / OWASP CI/CD Top 10.

> **Important disclaimer:** This is a living engineering security snapshot, not formal legal advice or a third-party penetration test certificate. Re-verify controls whenever new features, tables, dependencies, or cloud services are introduced.

---

## 1. Plain-Language Summary (What You Can Safely Claim)

- **Encrypted in transit and at rest:** Traffic uses HTTPS/TLS 1.2+; database and private file storage use provider-managed AES-256 encryption at rest.
- **Not end-to-end encrypted (E2EE):** Pocket Garage does **not** use client-side/zero-knowledge encryption. Backend services (and authorized operators with cloud keys) can read stored data so search, expiry alerts, PDF previews, and sharing work. **Do not claim "end-to-end encrypted" or "zero-knowledge."**
- **Manual Upload vs. AI Scan:**
  - **Manual Upload** saves files straight to a **private** Supabase Storage bucket and **never** touches any AI model.
  - **Optional Scan / Auto-fill** sends the file strictly in server memory over HTTPS to **Microsoft Azure OpenAI (`gpt-4.1-mini`)** — not used to train AI models under Microsoft's enterprise DPA.
- **Database locked down:** Row-Level Security (RLS) enabled with zero public policies on the core 11 tables and zero `anon`/`authenticated` Data API grants (re-check the 2 new Phase 1 partner tables after `db:push`).

---

## 2. Architecture & Data Boundaries

```text
Browser / PWA / iOS / Android
        │  HTTPS (TLS 1.2+, Cloudflare -> Azure App Service centralindia)
        ▼
Express 5 API (thavalam-app)
  ├── Auth: Google OAuth (web cookie) / Google & Apple RS256 JWKS -> hashed opaque tokens (mobile)
  ├── Rate limits: 100/min global, 10/min auth, 10/min scan + 4 scans/user/UTC day
  ├── Storage: Supabase Storage (vehicle-documents, public: false) via SUPABASE_SERVICE_KEY
  ├── Database: Supabase PostgreSQL (ap-south-1) via Drizzle ORM (postgres role)
  └── Optional AI Scan: Azure OpenAI (gpt-4.1-mini, GlobalStandard, RAM-only buffer cleared in finally)
```

---

## 3. Controls Already Live & Verified

### Encryption & Transport
| Layer | Status | Implementation |
| --- | --- | --- |
| Browser / mobile ↔ API | **Live** | Azure App Service `httpsOnly: true`, `minTlsVersion: 1.2` |
| API ↔ Azure OpenAI | **Live** | Strictly enforces `https://` (`http://` allowed only for loopback in `server/receipt-parser/openai-compatible-provider.ts`) |
| API ↔ Supabase Storage | **Live** | HTTPS with `SUPABASE_SERVICE_KEY` (never shipped to web/mobile clients) |
| API ↔ Supabase PostgreSQL | **Partial** | TLS enabled for remote hosts (`server/db.ts`); **CA verification pending** (`rejectUnauthorized: false` — see **SEC-006**) |
| Data at rest (DB & files) | **Live** | Provider-managed AES-256 encryption at rest (Supabase / AWS `ap-south-1`) |
| App-level / E2EE | **Not used** | Tradeoff for server-side previews, alerts, sharing, and JSON export |
| Mobile local token storage | **Live** | `expo-secure-store` (iOS Keychain / Android SecureStore) |

### Authentication & Session Management
- **Web:** Google OAuth 2.0 via Passport.js + PostgreSQL sessions (`connect-pg-simple`), session regeneration on login callback, cookie flags: `httpOnly: true`, `secure: true` (production), `sameSite: "lax"`, 30-day TTL (`server/auth.ts`).
- **Mobile:** Native Google & Apple ID token verification using RS256 JWKS (`iss`, `aud`, `exp`, `iat`, key rotation refresh in `server/oauth-verify.ts`). Apple email-based account linking only runs when `email_verified` is true.
- **Mobile tokens (`auth_tokens`):** 256-bit random opaque tokens (`crypto.randomBytes(32)`), stored server-side **only as SHA-256 hashes** (`server/mobile-tokens.ts`), 90-day expiry.
- **Auth coverage:** All `/api/vehicles`, `/api/documents`, `/api/notifications`, `/api/parse-entry`, and owner/account routes require authentication.

### Authorization, Access Control & File Storage
- **Private bucket:** `vehicle-documents` verified `public: false`, 10 MB limit, MIME allowlist (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`).
- **Zero legacy public URLs:** All stored document and service-bill references use private object paths (`<ownerId>/<vehicleId>/...`).
- **Ownership-checked file proxy:** `/file` and `/url` routes verify vehicle access, enforce `isOwnedStoragePath()` prefix checks (`<ownerId>/<vehicleId>/`), and send `Cache-Control: private, no-store`, `Pragma: no-cache`, and `X-Content-Type-Options: nosniff`.
- **Upload hardening (PR #41):**
  - `requireVehicleOwnerMiddleware` runs **before** `upload.single("file")` (blocks unauthorized 10 MB RAM buffering).
  - Multer errors cleanly return `413` (`LIMIT_FILE_SIZE`) or `400` (invalid MIME) instead of `500`.
  - Non-file fields are validated by Zod **before** uploading to Supabase (no orphaned PII files on invalid metadata).
  - Uploaded files are cleaned up on DB failure/404 and when a vehicle or account is deleted.
  - Magic-byte verification runs on uploaded files; stored filenames are randomized; `req.file.buffer` is cleared in `finally`.
- **Mass-assignment fixes (PR #41):**
  - `POST /api/vehicles/:vehicleId/services` explicitly allowlists fields so client-supplied `fileUrl`/`fileName` cannot be injected.
  - `PATCH /api/vehicles/:vehicleId/fuel-logs/:logId` omits `vehicleId` so logs cannot be moved across vehicles/tenants.
  - `parseServiceItemsInput` wraps `JSON.parse()` in `try/catch` with type, length, and count caps.
- **Supabase delete checks (PR #41):** `deleteFromSupabase()` throws on non-404 errors instead of silently succeeding.

### Database Security (Supabase PostgreSQL)
- **RLS enabled (`0` public policies, default-deny):** Verified **11/11** core tables on 2026-12-30 (`users`, `vehicles`, `service_records`, `build_notes`, `vehicle_shares`, `vehicle_documents`, `fuel_logs`, `notifications`, `session`, `auth_tokens`, `push_tokens`).
- **Direct Data API revoked:** `0` privileges granted to `anon`, `authenticated`, or `PUBLIC` on existing `public` tables.
- **Future table protection:** Default ACLs for `postgres` in `public` grant only to `postgres` and `service_role` (no auto-grants to `anon`/`authenticated`).
- **Parameterized queries:** Drizzle ORM parameterized queries throughout; no `sql.raw()` or shell execution.

### AI Scanning Privacy & Cost Protection
- **Provider:** Migrated off Google AI Studio free tier onto **Azure OpenAI (`gpt-4.1-mini`, `GlobalStandard`)** — no model training under Microsoft's enterprise DPA (default 30-day isolated abuse-monitoring policy applies if safety-flagged).
- **Prompt-injection guard:** `UNTRUSTED_INPUT_GUARD` on all 6 category prompts + strict Zod output validation + calendar-date validation + numeric caps (`server/receipt-parser/categories.ts`).
- **PDF trimming:** Only first 2 pages sent by default (`VISION_MAX_PDF_PAGES`, clamped 1–20) without modifying the stored file.
- **Ephemeral memory:** RAM-only upload (`multer.memoryStorage()`), buffer cleared immediately in `finally`.
- **Logging:** Metadata-only `receipt_parse` events (no images, base64, API keys, or extracted text).
- **Cost & abuse controls:**
  - `parseLimiter`: **10 scans/minute** per IP.
  - Per-user UTC daily cap (PR #37): **4 scans/user/UTC day** default (`VISION_DAILY_LIMIT_PER_USER`, `0` disables; manual uploads remain unlimited).
  - Azure OpenAI deployment TPM cap: `50K TPM`.
  - Azure subscription budget alert (`thavalam-monthly-credit-alert`): **₹14,000/month** budget, email alert at **30% actual spend (₹4,200)** covering the whole Visual Studio Enterprise subscription (`spendingLimit: On`).

### Logging, Headers, Secrets & Compliance
- **Security headers:** `helmet` with Content-Security-Policy (`server/index.ts`).
- **Rate limiters:** `100/min` global `/api`, `10/min` auth, `10/min` scan.
- **API logging (PR #37):** Response-body logging removed — logs only `METHOD /api/... STATUS in Xms`.
- **Error sanitization:** Global error handler returns `"Internal Server Error"` for `>= 500` in production.
- **Secrets hygiene:** 0 tracked `.env`/key/keystore files, 0 hardcoded secret patterns in tracked source, 0 `AIzaSy` keys in git history.
- **Dependencies (PR #41):** Non-breaking updates applied (`proxy-addr`, `multer`, `body-parser`, `path-to-regexp`, `ws`, `ip-address`, `lodash`, `qs`, `express-rate-limit`, `express`). `npm audit --omit=dev` reduced from **12** (1 Critical, 9 High, 2 Moderate) to **3** (deferred SemVer-major packages only).
- **Legal & User Rights (PR #37):**
  - Updated Privacy Policy (`/privacy`, incl. `#delete-account`) and Terms of Service (`/terms`) under **PocketGarage** (Dec 30, 2026).
  - Discloses Manual Upload vs. AI Scan, sub-processors (Azure, Supabase, Google, Apple, Expo/APNs/FCM), cross-border processing, 18+ eligibility, sharing, AS IS disclaimer, liability cap, and DPDP Act 2023 grievance contact (`support@pocketgarage.club`, 15-business-day target).
  - In-app **Download My Data (JSON)** and **Delete Account** (cascades DB rows + deletes stored files).
- **CI quality gate:** `npm run test:coverage` enforces **90%+ branch coverage** (last verified run: `97.94%` stmts / `90.41%` branches / `95.83%` funcs / `99.11%` lines).

---

## 4. Open Follow-Up Items (Hardening Roadmap)

### High / Do Soon
1. **Verify RLS on new Partner Phase 1 tables (`PR #44`):**
   - `service_providers` and `shared_bills` were added after the 2026-12-30 RLS pass.
   - Verify both have `ENABLE ROW LEVEL SECURITY` in Supabase (`0` public policies; default ACLs already block `anon`/`authenticated` grants).
2. **Focused security review of `server/partner-routes.ts` (`PR #44`):**
   - Review claim-token entropy/expiry, rate limits on public `GET /api/claims/:token`, upload middleware ordering/error handling, `fileUrl` ownership checks, and orphan cleanup on `shared_bills`.
3. **Manual portal hygiene checks:**
   - Confirm the legacy **Google AI Studio `VISION_API_KEY`** is revoked/deleted.
   - Click **Refresh** in **Supabase Dashboard → Advisors → Security Advisor** to clear old alerts; optionally disable the unused Data API under **Project Settings → API**.
   - Confirm Supabase DPA is accepted in project/org settings.
   - Run one live E2E smoke test: upload → preview → replace → delete on a dummy document at `https://pocketgarage.club`.
4. **Add remaining Azure budget thresholds (optional):**
   - Currently alerts at 30% (`₹4,200`). Consider adding **60% / 80% / 95%** alerts (since `spendingLimit: On` pauses the entire subscription at $0 credit).

### Medium (Planned PRs)
5. **Major dependency upgrades (`SEC-002` remaining 3 advisories):**
   - Upgrade `drizzle-orm` → `0.45.x` (`GHSA-gpj5-g38j-94v9`).
   - Upgrade `zod` → `4.x` (`GHSA-mrhx-c7xc-m3w5`) and `zod-validation-error` → `5.x`.
   - Run full test + build + schema validation on a dedicated branch.
6. **Enable Postgres TLS CA verification (`SEC-006`):**
   - Replace `ssl: { rejectUnauthorized: false }` in `server/db.ts` with Supabase's root CA certificate (e.g., via `DATABASE_SSL_CA`).
7. **CI/CD hardening (`SEC-008`, currently SLSA Build L1):**
   - Add least-privilege `permissions: contents: read` to `.github/workflows/ci.yml` and `.github/workflows/deploy.yml`.
   - Pin GitHub Actions to full commit SHAs instead of mutable `@v3`/`@v4` tags.
   - Add `.github/dependabot.yml` and a CI secret scanner (Gitleaks / TruffleHog).
   - Migrate `AZURE_PUBLISH_PROFILE` secret to **Azure OIDC federated credentials**.
8. **Upload/Scan UI transparency:**
   - Add a calm 1-line helper note directly inside the Scan modal explaining that Manual Upload skips AI while Scan sends the file to Azure OpenAI (not used to train models).

### Low / Nice-to-Have
9. **Remove hardcoded owner preview email from client bundle (`SEC-012`):**
   - Move `client/src/lib/mobile-access.ts` preview flags to server-returned flags on `GET /api/auth/me`.
10. **Conditional `trust proxy` & tighter CSP (`SEC-011`):**
    - Gate `app.set("trust proxy", 1)` on `NODE_ENV === "production"` or `TRUST_PROXY=1`.
    - Remove `'unsafe-inline'` from `scriptSrc` once verified unnecessary for Vite/PWA build.
11. **Rate-limit & reduce email enumeration on sharing (`SEC-009`):**
    - Add a stricter per-user rate limit on `POST /api/vehicles/:vehicleId/shares` (e.g., 10/hour).
12. **Structured security audit logging (`SEC-014`):**
    - Replace raw `console.error(..., error)` calls with structured metadata-only logs; emit audit events for `401`/`403`, account deletion, and sharing changes.
13. **Periodic secret rotation (NIST SP 800-57):**
    - Rotate `SUPABASE_SERVICE_KEY`, `SESSION_SECRET`, and `VISION_API_KEY` periodically (~90 days for API keys) — especially any key previously shared outside Azure.
14. **India-only AI residency (optional):**
    - `gpt-4.1-mini` currently runs on `GlobalStandard` (disclosed in Privacy Policy). Evaluate switching to a regional `centralindia` deployment if strict India-only scan residency is ever required.
15. **Explicit CSRF / CORS middleware (`SEC-015`):**
    - Currently protected by `SameSite=Lax` and same-origin serving; add explicit CORS allowlist + CSRF tokens if expanding across subdomains/origins.

---

## 5. Quick Re-Check Commands

```bash
# Dependency vulnerabilities (production runtime only)
npm audit --omit=dev

# Typecheck, full test suite, and coverage gate
npm run check
npm run test:coverage

# Production build verification
npm run build
```

*(For live Azure checks, use `.agents/skills/azure-ops/SKILL.md`. Never print or commit App Setting values, subscription IDs, tenant IDs, or personal emails.)*
