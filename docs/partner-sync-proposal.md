# Partner Portal & OEM Verified Service Sync — Design & Technical Proposal

Status: **Active proposal — Phase 0 demo live at `/partnerdemo` (owner-only), Phase 1 partner onboarding merged at `/partners` & `/claim/:token`**  
Last updated: **2027-01-01**  
Scope: Letting OEM authorized dealerships (e.g., Honda, Toyota) and third-party providers (FNG mechanics, detailing studios, wash centres, tyre shops) register on Pocket Garage, maintain their own isolated workshop invoice vault, and — once a customer consents once — auto-sync verified service bills straight into the owner's vehicle timeline.

---

## 1. Executive Summary

Today, Pocket Garage users manually upload or scan receipts into their garage. This proposal defines a **two-sided ingestion loop** where service providers send bills directly to a vehicle so owners see verified records with zero effort.

- **Phase 0 (Done — Demo):** A 100% browser-only interactive sandbox moved to `/partnerdemo` (owner-only, `localStorage`, zero DB changes) showing **Partner Side**, **Customer Side**, Shareable Bill Cards, Reach New mechanics, Guided Tour, Explainer Reel, and printable Dealer Poster.
- **Phase 1 (Merged — Current Production Foundation):** Invite-locked public partner portal at `/partners`, optional `registrationNumber` / `registrationKey` on `vehicles`, multipart uploads to `shared_bills`, `/claim/:token`, and `PendingBillsBanner`. *(Known gap: Phase 1 currently blurs workshop storage and consumer plate-matching inside `shared_bills` — see Section 4A below for the Phase 2 split.)*
- **Phase 2+ (Target Architecture):** Split into **Layer 1 (Partner's Private Vault — Data Processor role)** and **Layer 2 (Consented Customer Sync — Data Fiduciary role)**, backed by **strict ownership verification**, `consent_logs`, and `vehicle_provider_links` so one-time consent unlocks **permanent zero-effort auto-add**.

> [!IMPORTANT]
> **Key design principle:** The **number plate** is the universal join key across OEMs, FNGs, detailing studios, and wash centres — **but typing a plate never grants verified ownership**, and **uploading an invoice to a shop's vault never authorizes consumer-side matching**. Every vehicle separates `unverified` (private user entry) from `verified` (eligible for `auto_accept` routing and exclusive active ownership).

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

## 3. Phase 0 Demo (Moved to `/partnerdemo`)

- **Route:** `/partnerdemo` (owner-only via `canViewPartnerDemo()`) — public production portal now lives at `/partners`
- **Files:**
  - `client/src/lib/partner-demo-data.ts` — sample providers (Honda, Toyota, TorqueWorks FNG, GlossLab Detailing, Foam & Go Wash), two vehicles (`City ZX` `KA 03 MN 4829`, `Hyryder` `KA 01 HT 2024`), bill presets, QR pass helper, `localStorage` persistence
  - `client/src/pages/partners-demo.tsx` — interactive **Side by Side / Partner View / Customer View** demo
  - `client/src/App.tsx` — registers `<Route path="/partnerdemo" ... />` and `<Route path="/partners" ... />`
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
- **Pre-signup bills (Consent-first unlock):** Bills uploaded for a `registrationKey` with no linked owner stay strictly inside that partner's **Layer 1 Private Vault (`provider_invoices`)** — **no consumer-side plate match or `"Awaiting bill"` banner** is shown before consent. Once the customer signs up, taps the partner's opt-in link / QR, and verifies ownership, eligible past bills sync retroactively into their garage.
- **Used-car sales (Ownership transfer):** Enforce uniqueness only on **`verified` + `status = 'owned'`** records. When a new buyer verifies the same plate via fresh RC/DigiLocker, the previous owner's vehicle automatically moves to `sold` — keeping their **old** history read-only and blocking access to the **new** owner's future bills.

```mermaid
flowchart TD
  Shop["Partner / OEM uploads or pushes bill for plate KA03MN4829"] --> Vault["Layer 1: provider_invoices (Isolated Partner Vault — Data Processor)"]
  Vault --> CheckConsent{"Active vehicle_provider_links consent for this plate?"}
  CheckConsent -- "No / blocked" --> Stay["Stay in Layer 1 ONLY (Zero plate match, zero banner, zero PG use)"]
  CheckConsent -- "Customer opts in once (QR / Invoice link / Job Card)" --> Verify{"Ownership verified? (Invoice # / RC / DigiLocker)"}
  Verify -- "No" --> Block["Require verification before Layer 2 sync"]
  Verify -- "Yes" --> ConsentLog["Write consent_logs + set vehicle_provider_links"]
  ConsentLog --> Retro["Retroactively sync eligible past bills from Layer 1"]
  CheckConsent -- "Yes (auto_accept + verified owner)" --> Deliver["Layer 2: Insert service_record + copy PDF + push notification"]
  CheckConsent -- "Yes (ask_each_time)" --> Pending["1-tap approve/decline prompt"]
  Retro --> Deliver
  Pending -- "Approved" --> Deliver
  Pending -- "Declined" --> Stay
```

---

## 4A. Two-Layer Data Privacy & One-Time Consent Architecture (DPDP)

*Product & privacy architecture analysis (not formal legal advice; review final DPA and privacy notice wording with counsel before public launch).*

Uploading invoices into software is **not** automatically a DPDP breach — what determines compliance is **who controls the data and what purpose it is used for**. Asking mechanics to verbally pitch consent to every walk-in customer before storing their own records fails operationally, while silently matching unconsented bills into a consumer app fails legally.

The solution splits Partner Portal data into **two strictly separated layers**:

| Layer | Pocket Garage's Role | Consent Model | What Happens |
| --- | --- | --- | --- |
| **Layer 1: Partner Private Vault** (`provider_invoices`) | **Data Processor** (acting strictly as the shop's own billing/history SaaS, like Tally or garage DMS software) | Covered by **B2B DPA** between Partner & Pocket Garage + Partner's own billing relationship & invoice privacy notice. **No separate consumer-app opt-in required** to store the shop's own invoices. | Partner freely uploads, searches, and manages all shop invoices inside their **isolated tenant**. **Zero visibility, matching, or notifications on the consumer side.** |
| **Layer 2: Consented Customer Sync** (`service_records` via `vehicle_provider_links`) | **Data Fiduciary** (consumer vehicle vault) | **One-time opt-in per customer & vehicle** (recorded immutably in `consent_logs`) | Crossing the wall once **retroactively pulls** that customer's past eligible bills from the shop's Layer 1 vault **and auto-adds every future bill silently** (`auto_accept`). |

### Mandatory Guardrails So Layer 1 Holds Up Legally
Renaming a staging table is not enough — OEM legal teams and regulators require three real boundaries:
1. **Hard technical wall until consent:** Zero plate matching against consumer accounts, zero `"Awaiting bill"` banners, zero push notifications, zero `/claim/` exposure, and zero PG analytics, benchmarks, AI training, or *Reach New* targeting on Layer 1 rows.
2. **Real processor terms + real partner utility:** Every partner accepts a B2B **Data Processing Agreement (DPA)** stating Pocket Garage processes Layer 1 strictly on the partner's instructions (with deletion/export on request), updates their shop/invoice notice to mention software record-keeping vendors, **and** Layer 1 genuinely functions as the partner's own tool (searchable invoice archive, customer history lookup, re-download).
3. **Verified unlock for Layer 2:** Once the customer opts in, ownership must be proven (invoice number / signed link today; DigiLocker / Parivahan RC verification before enabling permanent `auto_accept`) so past and future bills never route silently to someone who merely typed the same plate.

### Visit 1 vs. Visit 2+ (Zero Friction for Both Sides)
- **Visit 1 (one-time opt-in — no verbal pitch required):**
  - *FNGs / small shops:* Append **one static footer link** to the existing WhatsApp invoice (*"Tap once to auto-save past & future bills in Pocket Garage"*) or display a waiting-area QR / outdoor sunpack board. Staff send **no extra messages** and run no separate workflow.
  - *OEMs / dealerships:* One **unchecked checkbox** inside the existing digital job card or brand app at vehicle drop-off.
- **Visit 2+ (true invisible auto-add):**
  - Partner uploads/forwards the bill (Portal, WhatsApp forward, email BCC, or DMS webhook).
  - Backend checks `vehicle_provider_links`:
    - **`auto_accept`** (requires verified ownership) → copies the attachment into `${userId}/${vehicleId}/`, inserts directly into `service_records`, and sends one push (*"New bill added from TorqueWorks"*). **Zero scans, zero clicks, zero extra messages.**
    - **`ask_each_time`** → sends a 1-tap approve/decline prompt without manual data entry.
    - **`blocked` / no link** → bill stays strictly inside **Layer 1 (Private Vault)** only.
- **Easy revocation (DPDP withdrawal right):** In vehicle settings, owners can switch any linked shop between `auto_accept`, `ask_each_time`, and `blocked` anytime. Marking a vehicle `sold` or completing ownership transfer automatically revokes all existing links so future bills never leak to a previous owner.

### Current Gap vs. Phase 1 (`shared_bills`)
In merged Phase 1 (`server/partner-routes.ts`), `POST /api/partners/bills` writes straight to `shared_bills` and immediately exposes plate-matched counts via `GET /api/vehicles/:vehicleId/pending-bills` plus public `/claim/:token` summaries **before** the customer has consented. Phase 2 should replace that single blended flow with isolated `provider_invoices` (Layer 1) + explicit `consent_logs` & `vehicle_provider_links` (Layer 2) before opening the portal beyond the controlled founder pilot.

---

## 5. Proposed Production Data Model (Additive Drizzle Changes)

> Partially implemented in Phase 1 (`vehicles.registrationNumber`, `vehicles.registrationKey`, `service_providers`, `shared_bills`). The tables and columns below represent the **target Phase 2+ two-layer model**. All changes remain additive and preserve existing `vehicles` and `service_records` rows.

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
| `service_providers` | Registered OEMs & third-party shops | `id`, `name`, `category` (`oem \| fng \| detailing \| wash \| tyre`), `city`, `gstin`, `contactEmail`, `verified`, `dpaAcceptedAt`, `dpaVersion`, `apiKeyHash`, `webhookSecretHash`, `status` (`pending \| active \| suspended`), `createdAt` |
| `provider_members` | Staff logins & multi-role access for a partner shop | `id`, `providerId`, `userId`, `role` (`owner \| manager \| advisor`), `createdAt` |
| `provider_invoices` | **Layer 1 (Private Vault)** — partner-isolated invoices; invisible to consumer matching until consent | `id`, `providerId`, `registrationKey`, `externalInvoiceId`, `invoiceNumber`, `serviceDate`, `odometerKm`, `totalAmount`, `payloadJson`, `filePath`, `createdAt` |
| `consent_logs` | Immutable DPDP audit trail of customer opt-in, scope, and revocation | `id`, `userId`, `vehicleId`, `providerId`, `action` (`grant \| change_mode \| revoke \| ownership_transfer_revoke`), `consentVersion`, `channel` (`qr \| invoice_link \| job_card \| app_settings`), `createdAt` |
| `vehicle_provider_links` | **Layer 2** per-vehicle standing consent & trust policy | `id`, `vehicleId`, `providerId`, `trustMode` (`auto_accept \| ask_each_time \| blocked`), `linkedVia` (`qr \| invoice_link \| oem_sync \| manual`), `linkedAt`, `revokedAt` |
| `pending_plate_bills` *(superseded by `provider_invoices` + consent)* | Legacy Phase 1 concept (`shared_bills`) — avoid exposing unconsented plate matches outside controlled pilot | `id`, `providerId`, `registrationKey`, `externalInvoiceId`, `payloadJson`, `filePath`, `claimChallengeHash`, `expiresAt`, `claimedByVehicleId`, `createdAt` |

---

## 6. Proposed API Surface

### Partner Portal (Authenticated `provider_members`)
- `POST /api/partners/register` — submit new shop registration (starts `verified: false`, `status: 'pending'` or sandbox-active in pilot)
- `GET /api/partners/lookup?plate=KA03MN4829` — blind lookup returning only link status + minimal vehicle hint (rate-limited strictly against scraping)
- `POST /api/partners/bills` — saves invoice into **Layer 1 (`provider_invoices`)** isolated to `providerId`; triggers Layer 2 sync **only** if an active, verified `vehicle_provider_links` record exists (reuses private Supabase bucket + optional `/api/parse-entry` auto-fill)
- `GET /api/partners/bills` — partner's own searchable Layer 1 invoice archive + sync status (`vault_only | synced | pending_approval | declined`, never leaking consumer identity for unlinked plates)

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
- `POST /api/vehicles/:vehicleId/provider-links` — records one-time opt-in (`consent_logs` + `vehicle_provider_links`), verifies ownership if required, and retroactively syncs eligible past Layer 1 invoices from that provider
- `PUT /api/vehicles/:vehicleId/provider-links/:providerId` — change `auto_accept` / `ask_each_time` / `blocked` or revoke consent (writes immutable `consent_logs` entry)

### Security & Storage Guardrails
- Reuse existing **private Supabase bucket** (`vehicle-documents`) + short-lived signed URLs (`300s`).
- **Hard Layer 1/Layer 2 isolation:** never query `provider_invoices` from consumer endpoints unless a verified `vehicle_provider_links` grant exists for `(vehicleId, providerId)`.
- **No silent auto-add without verified ownership:** `auto_accept` stays disabled until `registrationVerifiedAt` is set (prevents plate-squatters from silently receiving future bills).
- **Mandatory B2B DPA gate:** require `dpaAcceptedAt` before enabling `POST /api/partners/bills`.
- Enforce **idempotency** on `(providerId, externalInvoiceId)` so DMS retries never duplicate records.
- Apply tight rate limiting on `lookup` (prevent plate enumeration) and strict MIME/magic-byte checks on invoice uploads (already implemented in `server/routes.ts`).
- Log metadata only (no full VINs, phones, or invoice bodies in app logs).

---

## 7. Phased Rollout Roadmap

| Phase | Target | Deliverable | Exit Criterion |
| --- | --- | --- | --- |
| **Phase 0 (Done)** | Demo | Zero-DB `/partnerdemo` sandbox (owner-only) | Used in initial shop & OEM pitch meetings |
| **Phase 1 (Merged)** | Pilot Foundation | Public invite-locked `/partners`, optional `registrationNumber`/`registrationKey` on `vehicles`, `shared_bills`, `/claim/:token`, `PendingBillsBanner` | Founder end-to-end pitch & test flow working |
| **Phase 2** | Two-Layer Vault + Consent | Split `provider_invoices` (Layer 1 isolated vault + B2B DPA) from `consent_logs` & `vehicle_provider_links` (Layer 2 auto-sync + retroactive pull); add `provider_members` multi-role access | Zero unconsented plate matching; 2–5 local pilots running live |
| **Phase 3** | Verification & OEM DMS Pilot | DigiLocker / Parivahan RC ownership verification (unlocking safe `auto_accept`), ownership transfer revocation, signed `POST /api/partners/v1/service-records` webhook | Real closed RO automatically synced into verified owner garage |
| **Phase 4** | Scale & Trust | Inbound WhatsApp/email adapter, verified resale PDF export, *"Book next service"* back-link | Self-serve partner onboarding + revenue experiments |

---

## 8. Open Questions to Revisit

1. **Number plate privacy in demo:** Should we update `/partners` to make **Number Plate** the primary lookup (with blind lookup mode for unlinked shops and QR kept secondary)?
2. **Demo verification step:** Add an interactive *"Unverified → Verify via Invoice # / DigiLocker"* step to `/partners` before OEM pitches?
3. **Shop verification policy:** Who marks a local FNG/detailing studio as `verified` in production (manual review + GSTIN check vs. DigiLocker/Udyam)?
4. **Monetization / pricing:** Free for local shops during growth, paid OEM DMS integration / booking referrals, or freemium verified shop badge?
5. **Category schedule rules:** Confirm which categories can ever default `resetsInterval = true` (`oem` periodic service & major `fng` service only; never `wash`, `detailing`, or `tyre`).
6. **Consent notifications:** Push notification copy when a bill arrives on an unverified plate (strictly generic with zero cost/shop-detail leak vs. showing shop name only).
7. **Retention, DPA & DPDP compliance:** Finalize B2B DPA wording with legal counsel, default retention period for Layer 1 `provider_invoices` (aligned with shop tax/record obligations, e.g., 7 years or partner-controlled deletion), account-deletion behavior (hard-delete consumer Layer 2 copy & revoke `vehicle_provider_links`, retain anonymized `consent_logs` hash as proof of consent/withdrawal), and **never** expose Layer 1 records to consumer matching prior to opt-in.
8. **Retroactive sync window:** When a customer opts in once at a shop, should Layer 2 pull **all** historical bills matching their verified vehicle from that shop, or only the last N months / bills with matching invoice proof?
