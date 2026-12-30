# Partner Portal & OEM Verified Service Sync — Design & Technical Proposal

Status: **Draft for revisit — interactive zero-DB demo live at `/partners`**  
Last updated: **2026-12-30**  
Scope: Letting OEM authorized dealerships (e.g., Honda, Toyota) and third-party providers (FNG mechanics, detailing studios, wash centres, tyre shops) register on Pocket Garage and push verified service bills straight into the owner's vehicle timeline — starting as a demo and evolving into cross-integrations.

---

## 1. Executive Summary

Today, Pocket Garage users manually upload or scan receipts into their garage. This proposal defines a **two-sided ingestion loop** where service providers send bills directly to a vehicle so owners see verified records with zero effort.

- **Now (Phase 0 — Demo):** A 100% browser-only interactive sandbox at `/partners` (`localStorage`, zero DB changes) showing **Partner Side** and **Customer Side** live, side by side.
- **Next (Phases 1–3 — Production):** Add **normalized number-plate matching** paired with **strict ownership verification** (so a typed plate never leaks PII or lets strangers hijack bills), a lightweight partner portal, and a signed REST webhook for OEM Dealer Management Systems (DMS).

> [!IMPORTANT]
> **Key design principle:** The **number plate** is the universal join key across OEMs, FNGs, detailing studios, and wash centres — **but typing a plate never grants verified ownership**. Every vehicle separates `unverified` (private user entry) from `verified` (eligible for partner bill routing and exclusive active ownership).

---

## 2. Why Each Side Benefits

| Stakeholder | Core Pain Today | How Pocket Garage Solves It |
| --- | --- | --- |
| **Customers (Owners)** | Scanning/typing bills, faded thermal receipts, fragmented history across brand apps | Zero-effort verified bills, higher resale value, one multi-brand garage, wash/detailing logged **without resetting oil interval**, full consent control |
| **OEMs & Dealers (Honda, Toyota)** | Post-warranty customer drop-off, low engagement with single-brand apps, invoice re-send requests, warranty/CPO disputes | One-time DMS webhook stays visible inside the app owners already open across all their cars; tamper-evident service history strengthens CPO & warranty audits |
| **Local Partners (FNG, Detailing, Wash, Tyre)** | Losing credibility on paperwork vs. authorized dealers; repeated *"send last bill PDF"* WhatsApp requests | Instant **Verified Partner** digital invoice in 20 seconds; permanent brand recall on the vehicle timeline (including for the next buyer) |

### Addressing the #1 OEM Objection
> *"Why wouldn't we keep this strictly inside our own brand app (e.g., MyHonda / Toyota Connect)?"*

Because single-brand apps rarely cover a household's full garage (multiple brands, insurance, PUC, fuel, detailing, tyres, FNG visits) and go largely unopened between annual services. Syncing a closed repair order into Pocket Garage keeps the dealer's verified brand permanently in front of the owner **without competing with the OEM's DMS or booking flow** — and creates a future deep-link opportunity (*"Book next service at Apex Honda"*).

---

## 3. Phase 0 Demo (Available Now)

- **Route:** `/partners` (run locally via `npm run dev:client` → `http://localhost:5000/partners`)
- **Files:**
  - `client/src/lib/partner-demo-data.ts` — sample providers (Honda, Toyota, TorqueWorks FNG, GlossLab Detailing, Foam & Go Wash), two vehicles (`City ZX` `KA 03 MN 4829`, `Hyryder` `KA 01 HT 2024`), bill presets, QR pass helper, `localStorage` persistence
  - `client/src/pages/partners-demo.tsx` — interactive **Side by Side / Partner View / Customer View** demo
  - `client/src/App.tsx` — registers `<Route path="/partners" component={PartnersDemo} />`
- **Database impact:** None (`0` migrations, `0` server changes).
- **Demo highlights:**
  - Switch between OEMs and local shops or register a new shop live
  - Upload a real local PDF/image (browser `URL.createObjectURL` preview only) or pick a preset bill
  - Simulated `/api/parse-entry` auto-fill button
  - Live **OEM API / DMS** webhook JSON preview + **Simulate DMS Push** (`202 Accepted`)
  - Customer consent flow: linked shops auto-add silently; unlinked shops trigger **Approve once / Approve & always trust / Decline**
  - Smart `resetsInterval` default (`true` for periodic service, `false` for wash/detailing/tyre)

---

## 4. Core Identity Model: Number Plate + Ownership Verification

### 4.1 Normalization (Format-Insensitive)
Every shop already captures the number plate on job cards, invoices, and gate registers. Store two fields on `vehicles` (both **optional** so users aren't blocked during onboarding):

- `registrationNumber`: display string as entered (e.g., `KA 03 MN 4829`)
- `registrationKey`: normalized uppercase alphanumeric string (`KA03MN4829`, regex strip `/[^A-Z0-9]/g`, length `4–15`)

> Avoid enforcing a single Indian state regex — BH-series (`22 BH 1234 AA`), temporary registrations, vintage plates, and non-Indian formats all need to work cleanly.

### 4.2 Blind Lookup (DPDP & Privacy Protection)
Anyone can photograph a parked car's plate. Therefore, a partner typing a plate into the portal must **never** see the owner's name, email, phone, or service history:

- **Unlinked plate lookup returns only:** `"Vehicle found on Pocket Garage · 2022 Honda City"` (or queues blindly if unregistered).
- **Linked / trusted partner:** sees minimal confirmation (e.g., vehicle nickname / initials) and routes directly per the owner's trust setting.
- **Typo safety:** a 1-digit mistype (`4828` vs `4829`) never alters another owner's odometer or schedule — it lands in a consent-gated approval prompt.

### 4.3 Ownership Verification Ladder (Free → Gold Standard)

A vehicle starts as `unverified` when a user simply types a plate. Partner bill routing **only** unlocks once ownership is proven via one of these tiers:

| Tier | Method | Spoof Resistance | Target Stage |
| --- | --- | --- | --- |
| **1** | **Invoice / Job Card Challenge** (Free) — match last 4 chars of invoice #, exact bill amount, or 6-digit code sent to the phone on the dealer's invoice | High (stranger doesn't have the bill/SMS) | Demo & Day 1 |
| **2** | **Document Cross-Match** (Free) — reuse `POST /api/parse-entry` on uploaded **Insurance / PUC / RC** to match `plate + masked VIN/chassis last 5 + owner name` | High (matches multiple private fields) | Early Launch |
| **3** | **DigiLocker RC Pull** (Official India flow) — user consents to pull their own RC directly from Parivahan via DigiLocker / API Setu | Very High (govt-backed, DPDP-friendly) | Public Launch |
| **4** | **OEM Delivery / DMS Verification** — OEM already KYC'd buyer's phone/email at sale; webhook includes SHA-256 hashed phone/email or triggers a dealer SMS claim link | Very High (reuses existing OEM KYC) | OEM Pilots |

*(Alternative for instant paid checks in India: Cashfree / Surepass / Signzy RC verification APIs.)*

### 4.4 Edge Cases Handled Automatically
- **Squatter protection:** Unverified plates do **not** reserve the plate globally and do **not** block the real owner from verifying it.
- **Pre-signup bills (Growth loop):** Bills pushed for a `registrationKey` with no verified owner sit in a `pending_plate_bills` queue. The owner sees only a locked notice (*"1 verified bill waiting — verify ownership to unlock"*) until they prove ownership.
- **Used-car sales (Ownership transfer):** Enforce uniqueness only on **`verified` + `status = 'owned'`** records. When a new buyer verifies the same plate via fresh RC/DigiLocker, the previous owner's vehicle automatically moves to `sold` — keeping their **old** history read-only and blocking access to the **new** owner's future bills.

```mermaid
flowchart TD
  Shop["Partner / OEM submits bill for plate KA03MN4829"] --> Norm["Normalize -> registrationKey: KA03MN4829"]
  Norm --> Check{"Verified active owner exists?"}
  Check -- "No" --> Hold["Store in pending_plate_bills (locked, no PII exposed)"]
  Hold --> Claim["Owner signs up & verifies (Invoice # / RC / DigiLocker)"]
  Claim --> Deliver
  Check -- "Yes" --> Link{"Provider trusted/linked?"}
  Link -- "Yes (auto_accept)" --> Deliver["Insert accepted service_record + push notification"]
  Link -- "No / first-time" --> Pending["Pending approval card (Approve once / Trust / Decline)"]
  Pending -- "Approved" --> Deliver
  Pending -- "Declined" --> Drop["Mark declined (odo & schedule untouched)"]
```

---

## 5. Proposed Production Data Model (Additive Drizzle Changes)

> Not yet implemented. All changes are additive and preserve existing `vehicles` and `service_records` rows.

### 5.1 Columns to add to `vehicles`
- `registrationNumber`: `text` (nullable, display value)
- `registrationKey`: `text` (nullable, normalized uppercase alphanumeric, indexed; partial unique index where `status = 'owned' AND registrationVerifiedAt IS NOT NULL`)
- `registrationVerifiedAt`: `timestamp` (nullable)
- `registrationVerificationMethod`: `text` (nullable: `"invoice_challenge" | "document_match" | "digilocker" | "oem_claim" | "counter_otp"`)
- `vinMasked`: `text` (nullable, e.g., `MAKGM667•N4•••829` — never expose full VIN publicly)
- `vinHash`: `text` (nullable, SHA-256 of normalized VIN for OEM DMS matching without storing raw VIN if not desired)

### 5.2 Columns to add to `service_records`
- `providerId`: `varchar` nullable FK → `service_providers.id` (`onDelete: "set null"`)
- `source`: `text` not null default `"user"` (`"user" | "partner_portal" | "oem_api"`)
- `verificationStatus`: `text` not null default `"self_logged"` (`"self_logged" | "pending" | "accepted" | "declined"`)
- `externalInvoiceId`: `text` nullable (unique per `providerId` for idempotency)
- `verifiedAt`: `timestamp` nullable

### 5.3 New Tables

| Table | Purpose | Key Columns |
| --- | --- | --- |
| `service_providers` | Registered OEMs & third-party shops | `id`, `name`, `category` (`oem \| fng \| detailing \| wash \| tyre`), `city`, `gstin`, `contactEmail`, `verified`, `apiKeyHash`, `webhookSecretHash`, `status` (`pending \| active \| suspended`), `createdAt` |
| `provider_members` | Staff logins for a partner shop | `id`, `providerId`, `userId`, `role` (`owner \| advisor`), `createdAt` |
| `vehicle_provider_links` | Per-vehicle consent & trust policy | `id`, `vehicleId`, `providerId`, `trustMode` (`auto_accept \| ask_each_time \| blocked`), `linkedVia` (`qr \| invoice_challenge \| oem_sync \| manual`), `linkedAt` |
| `pending_plate_bills` | Bills sent before plate is registered/verified | `id`, `providerId`, `registrationKey`, `externalInvoiceId`, `payloadJson`, `filePath`, `claimChallengeHash`, `expiresAt`, `claimedByVehicleId`, `createdAt` |

---

## 6. Proposed API Surface

### Partner Portal (Authenticated `provider_members`)
- `POST /api/partners/register` — submit new shop registration (starts `verified: false`, `status: 'pending'` or sandbox-active in pilot)
- `GET /api/partners/lookup?plate=KA03MN4829` — blind lookup returning only link status + minimal vehicle hint (rate-limited strictly against scraping)
- `POST /api/partners/bills` — multipart upload (reuses private Supabase `vehicle-documents` bucket + optional `/api/parse-entry` auto-fill)
- `GET /api/partners/bills` — audit log of submitted bills and their delivery status (`pending | accepted | declined`)

### OEM / DMS Webhook API (API Key + HMAC Signature)
- `POST /api/partners/v1/service-records`
  - Headers: `Authorization: Bearer pg_live_...`, `X-PG-Signature` (HMAC-SHA256), `Idempotency-Key`
  - Body: `registration_number`, optional `vin_hash`, `external_invoice_id`, `service_date`, `odometer_km`, `title`, `category`, `total_amount_inr`, `resets_service_interval`, `line_items`, optional `invoice_pdf_base64` or presigned upload token
  - Response: `202 Accepted` with `{ record_id, delivery_status, matched_via }`

### Customer Consent & Verification Endpoints
- `PATCH /api/vehicles/:vehicleId/registration` — add/edit optional plate number (sets `unverified` if changed)
- `POST /api/vehicles/:vehicleId/verify-ownership` — verify via invoice challenge, uploaded document match, counter OTP, or DigiLocker callback
- `GET /api/vehicles/:vehicleId/pending-bills` — bills awaiting approval or ownership claim
- `POST /api/vehicles/:vehicleId/pending-bills/:id/decision` — `approve_once` | `approve_and_trust` | `decline`
- `PUT /api/vehicles/:vehicleId/provider-links/:providerId` — change `auto_accept` / `ask_each_time` / `blocked`

### Security & Storage Guardrails
- Reuse existing **private Supabase bucket** (`vehicle-documents`) + short-lived signed URLs (`300s`).
- Never send PDFs or line items to unverified plates.
- Enforce **idempotency** on `(providerId, externalInvoiceId)` so DMS retries never duplicate records.
- Apply tight rate limiting on `lookup` (prevent plate enumeration) and strict MIME/magic-byte checks on invoice uploads (already implemented in `server/routes.ts`).
- Log metadata only (no full VINs, phones, or invoice bodies in app logs).

---

## 7. Phased Rollout Roadmap

| Phase | Target | Deliverable | Exit Criterion |
| --- | --- | --- | --- |
| **Phase 0 (Done)** | Demo | Zero-DB `/partners` sandbox on localhost | Used in initial shop & OEM pitch meetings |
| **Phase 1** | Foundation | Optional `registrationNumber` / `registrationKey` on `vehicles` + UI field + basic `document_match` / `invoice_challenge` verification | Existing users can safely attach & verify plates |
| **Phase 2** | Local Shop Pilot | Real DB-backed Partner Portal with 2–5 local FNG / detailing / wash centres in Bengaluru | Live bills + mobile push notifications working end-to-end |
| **Phase 3** | OEM DMS Pilot | Signed `POST /api/partners/v1/service-records` webhook + API key management + sandbox environment for 1 Honda/Toyota dealer group | Real closed RO automatically synced into test customer garage |
| **Phase 4** | Scale & Trust | DigiLocker RC integration, ownership transfer flow, verified resale PDF export, *"Book next service"* back-link | Self-serve partner onboarding + revenue experiments |

---

## 8. Open Questions to Revisit

1. **Number plate privacy in demo:** Should we update `/partners` to make **Number Plate** the primary lookup (with blind lookup mode for unlinked shops and QR kept secondary)?
2. **Demo verification step:** Add an interactive *"Unverified → Verify via Invoice # / DigiLocker"* step to `/partners` before OEM pitches?
3. **Shop verification policy:** Who marks a local FNG/detailing studio as `verified` in production (manual review + GSTIN check vs. DigiLocker/Udyam)?
4. **Monetization / pricing:** Free for local shops during growth, paid OEM DMS integration / booking referrals, or freemium verified shop badge?
5. **Category schedule rules:** Confirm which categories can ever default `resetsInterval = true` (`oem` periodic service & major `fng` service only; never `wash`, `detailing`, or `tyre`).
6. **Consent notifications:** Push notification copy when a bill arrives on an unverified plate (strictly generic with zero cost/shop-detail leak vs. showing shop name only).
7. **Retention & DPDP compliance:** Expiry window for unclaimed `pending_plate_bills` (e.g., 180 days) and account-deletion handling (retain anonymized audit hash vs. hard delete).
