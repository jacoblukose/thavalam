# Vision & Document Scanning — Azure Privacy Migration Proposal

Status: **Decision recorded — starting Experiment 1 (Azure OpenAI)**  
Last updated: **2026-12-27**  
Scope: Migrating `POST /api/parse-entry` (mobile receipt & document auto-fill) off Google AI Studio's free tier to **Azure-only, CPU/serverless (no GPU required)** infrastructure within your existing **$150/month Visual Studio Enterprise credit** (`spendingLimit: On`).

---

## 1. Executive Summary

Today, Pocket Garage's mobile app sends scanned receipts, service bills, insurance policies, and PUC certificates to **Google AI Studio's free tier (`gemini-3.5-flash-lite`)**. Under the free tier, submitted documents may be used to improve Google's models (including potential human review).

**Key constraints (confirmed):**
- **100% Azure** — keep everything in `centralindia` alongside `thavalam-app` (no AWS/EC2).
- **No GPU required** — receipt/document scanning is low-volume, bursty, and easily served without dedicated GPU infrastructure.
- **Hard monthly cap ($150/mo VSE credit, `spendingLimit: On`)** — zero out-of-pocket billing.
  - Current spend: **~$11–$12/month** (`thavalam-plan` B1 Linux) → **~$138/month headroom** (see [azure.md](../billing/azure.md)).

> **Critical billing nuance:** On Visual Studio Enterprise subscriptions, `spendingLimit: On` does **not** throttle only the vision service — hitting $0 remaining credit **disables the entire subscription** (taking down `thavalam-app` until the next billing cycle on the 8th). Any option we choose should stay well below ~$5–$20/month and pair with **Azure Budget Alerts** (50% / 80% / 100%) plus **app-level rate/daily caps**.

> **Privacy distinction today:** Only **Scan / Auto-fill** sends files to Google. Manual uploads (**+ Upload Doc**) go straight to your private Supabase `vehicle-documents` bucket and never touch Google.

---

## 2. Current State & Measured Baseline

```mermaid
flowchart LR
  Phone["iPhone App (Compress to 1600px JPEG)"] -->|"HTTPS multipart (<=10 MB)"| Azure["Azure App Service (thavalam-app)"]
  Azure -->|"RAM-only, buffer cleared"| Provider["OpenAiCompatibleReceiptProvider"]
  Provider -->|"HTTPS base64 data URI"| Google["Google AI Studio Free Tier (gemini-3.5-flash-lite)"]
  Google -->|"Structured JSON"| Azure
  Azure -->|"Validated fields + warnings"| Phone
```

### Existing Guardrails Already Live (`main` `8df4309`)

| Layer | Control | Location |
| --- | --- | --- |
| Mobile | On-device downsampling & JPEG compression (`maxWidth`/`maxHeight: 1600`, `compress: 0.72`, HEIC → JPEG) | `mobile/src/utils/receiptPicker.ts` |
| Mobile | Review & edit before saving; Insurance/PUC scans reuse compressed attachment | `FuelTab.tsx`, `ServicesTab.tsx`, `DocumentsTab.tsx` |
| API | `requireAuth` + **10 req/min** rate limiter (`parseLimiter`) | `server/index.ts`, `server/routes.ts` |
| API | **10 MB** max RAM-only upload (`multer.memoryStorage()`), MIME allowlist (`PDF`, `JPEG`, `PNG`, `WebP`), magic-byte check | `server/routes.ts` |
| API | Buffer released immediately in `finally` (`req.file.buffer = undefined`) | `server/routes.ts` |
| Parser | Strict `https://` for remote `VISION_API_BASE_URL` (`http://` allowed only for loopback) | `server/receipt-parser/openai-compatible-provider.ts` |
| Parser | Pluggable `ReceiptParserProvider` + `CategoryParserSpec`, Zod validation, calendar-date check, numeric caps, prompt-injection guard | `server/receipt-parser/` |
| Ops | Clamped timeout (`VISION_TIMEOUT_MS`, 5s–60s), `504` on timeout, no raw upstream error leaks | `server/receipt-parser/index.ts` |
| Logs | Metadata only: `{ event, category, provider, model, durationMs, outcome, status, warningCount }` (zero images, base64, API keys, or extracted text) | `server/receipt-parser/openai-compatible-provider.ts` |

### Measured Baseline (`2026-12-26` E2E Test)

| Category | Sample | Status | Latency | Notes |
| --- | --- | --- | --- | --- |
| Fuel | `dummy-fuel-receipt.png` (49 KB) | `200 OK` | `1.97s` | Exact; `cost` minor units (`135500`) |
| Service | `dummy-service-bill.png` (63 KB) | `200 OK` | `1.92s` | Exact; `amount` major whole units (`4600`), 4 items |
| Pollution (PUC) | `dummy-puc.png` (56 KB) | `200 OK` | `3.57s` | Exact; picked **Valid Upto** over test date |
| Insurance | `dummy-insurance-policy.pdf` (842 B) | `200 OK` | `4.95s` | Exact; picked **Expiry Date** over start date |

Typical mobile scan: **~250–600 KB JPEG**, **~1,100–2,000 input tokens/scan**.

---

## 3. Do We Need a GPU?

**No.** For a receipt/bill/certificate scanning workload (tens to hundreds of scans/month, single-page or short PDFs):
- A dedicated GPU VM burns **$350–$420+/month** — immediately blowing past the $150/month Azure credit.
- Every viable Azure option below runs **either CPU-only (`PaddleOCR PP-OCRv5` scaled to zero) or managed serverless** (Azure OpenAI / Azure AI Document Intelligence) for **$0–$2/month** at personal/small-group scale.

---

## 4. Deep Comparison of Azure-Native Options

All options stay **100% inside your Azure subscription** in `centralindia` (where regional availability allows) and are covered by your **$150/month credit** with `spendingLimit: On`.

| Option | Data Privacy / Training | Est. Monthly Cost (at 500 scans/mo) | Latency / Scan | Accuracy (Messy Bills / PUC / PDFs) | Ops Burden | Code Changes |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Azure Container Apps (CPU, scale-to-zero) + `PaddleOCR PP-OCRv5`** | **100% self-hosted** in your own Docker container; zero third-party AI APIs; zero retention | **$0/mo** (fits inside ACA monthly free grant: 180K vCPU-s, 360K GiB-s, 2M reqs; idle = $0) | **~1–4s/page warm**, **~10–20s cold start** | **Good OCR**, weaker semantic extraction on varied workshop bills/PUC without regex/heuristic tuning | Medium (Docker Python microservice + extractor rules) | New `ReceiptParserProvider` adapter + PDF rasterizer (`pypdfium2`) |
| **B. Azure OpenAI (`gpt-4o-mini` / `gpt-4.1-mini` vision)** | **No training** (Microsoft DPA, tenant-isolated); **caveat:** default 30-day isolated abuse-monitoring store with possible human review if safety-flagged (Modified Abuse Monitoring limited to enterprise accounts and pre-Jan 15, 2027 models) | **~$0.30–$1.20/mo** (`gpt-4o-mini` Regional: $0.165/1M in, $0.66/1M out; `gpt-4.1-mini`: $0.44/$1.76) — covered by $150/mo credit | **~1.5–4s** | **Very High** — best accuracy across fuel, service, insurance, PUC, and skewed photos | **Minimal** (managed service; verify VSE quota eligibility first) | Tiny tweak to `OpenAiCompatibleReceiptProvider` (Azure auth/v1 endpoint + PDF-to-image if needed) |
| **C. Azure AI Document Intelligence (`F0` Free / `S0`)** | **No training, no human review** (Microsoft DPA; async temp store purged within 24h) | **$0/mo** up to **500 pages/mo** (`F0` free tier); `S0` is **$10 / 1,000 pages** prebuilt receipt or **$1.50 / 1,000** Read OCR | **~2–5s** | **High** on receipts/invoices; **weaker** on Indian PUC cards (no prebuilt PUC model) | Low | New `ReceiptParserProvider` adapter (`doc-intelligence-provider.ts`) |
| **D. Azure VM (CPU) + Ollama `qwen2.5vl:3b` (`B4ms`, 4 vCPU / 16 GB)** | **100% self-hosted** | **~$130–$135/mo** (eats nearly entire **$150/mo** credit — **leaves ~$5 headroom!**) | **Slow (~20–90s+)** | Medium | High (OS patching, TLS, monitoring, huge outage risk near credit cap) | Env vars + PDF rasterizer + 60s+ timeout |

> **Why we ruled out Option D (`B4ms` VM):** Total spend would jump to **~$145/mo** (`$12` App Service + `$133` VM + disk), risking **full subscription suspension** every billing cycle while still being slow on CPU for a Vision LLM.  
> **Why we ruled out AWS EC2:** Keeping compute inside Azure `centralindia` avoids split billing, cross-cloud latency, extra VPC/TLS overhead, and uses your existing unused ~$138/month credit.

---

## 5. Recommendation

### Best Overall Path: **Option A** (strict self-hosting) or **Option B** (best accuracy + DPA privacy)

Choose based on which matters most to you:

1. **Want zero external AI models at all (strictest self-hosting, $0/mo)?**  
   → **Option A: Azure Container Apps (Consumption, CPU, `minReplicas: 0`) + `PaddleOCR PP-OCRv5` (Mobile) + `pypdfium2`.**
   - Completely your own container, no GPU, $0 idle, fits comfortably in ACA's monthly free grant.
   - PDFs are rasterized inside the container (in RAM / `/dev/shm` `tmpfs`) and never written to persistent disk.
   - Pairs cleanly with our existing `CategoryParserSpec.normalize()` rules and user-review UX.
   - *(Optional upgrade later: keep `PaddleOCR` for text detection/OCR, and if needed add a tiny managed Azure OpenAI text-only call on extracted text — or keep it 100% deterministic with zero LLM calls.)*

2. **Want best accuracy with minimal maintenance while staying 100% inside Azure's privacy boundary (no training, no third-party sharing)?**  
   → **Option B: Azure OpenAI (`gpt-4o-mini` / `gpt-4.1-mini`, Regional `centralindia`).**
   - Less than **$1/month** at 500 scans/month (~0.5% of your spare Azure credit).
   - Microsoft's enterprise Data Protection Addendum guarantees your prompts, images, and outputs are **never used to train or improve models**.
   - **Check first:** Not all Visual Studio Enterprise subscriptions have immediate Azure OpenAI quota — we can check eligibility in 1 minute via Azure CLI/Portal before committing.

3. **Smart hybrid note on Option C (`F0` Document Intelligence):**  
   - Great zero-cost backup (**500 pages/mo free**), **but `F0` truncates PDFs after page 2 and caps requests at 4 MB**, and needs custom mapping for PUC certificates.

---

## 6. Target Architectures

### Option A — 100% Self-Hosted on Azure Container Apps (No GPU, $0 Idle)

```mermaid
flowchart LR
  Phone["iPhone App (Compressed JPEG / PDF)"] -->|"HTTPS multipart"| Web["Azure App Service (thavalam-app)"]
  Web -->|"HTTPS + Bearer token (RAM-only)"| ACA["Azure Container Apps (scale-to-zero, CPU)"]
  ACA -->|"In-memory / tmpfs"| OCR["FastAPI + PaddleOCR PP-OCRv5 + pypdfium2"]
  OCR -->|"Extracted JSON (no disk write)"| Web
  Web -->|"Normalized fields + warnings"| Phone
```

### Option B — Azure OpenAI (Regional, No Training, Managed)

```mermaid
flowchart LR
  Phone["iPhone App (Compressed JPEG / PDF)"] -->|"HTTPS multipart"| Web["Azure App Service (thavalam-app)"]
  Web -->|"HTTPS + Managed Identity or API key"| AOAI["Azure OpenAI (centralindia, gpt-4o-mini / 4.1-mini)"]
  AOAI -->|"Structured JSON (DPA: no training)"| Web
  Web -->|"Normalized fields + warnings"| Phone
```

> **Note on PDF handling (verified `2026-12-27`):**  
> - **Option B (Azure OpenAI `/openai/v1/chat/completions`):** `image_url` rejects `application/pdf`, **but `{ type: "file", file: { filename, file_data } }` works natively** on `gpt-4.1-mini` — no PDF-to-image rasterizer needed!  
> - **Option A (`PaddleOCR`):** Still requires PDF rasterization (`pypdfium2`) inside the ACA container.  
> - **Option C (Document Intelligence):** Handles PDFs natively (up to 2 pages on `F0`).

---

## 7. Cost-Protection & Throttling Plan (Preventing Subscription Suspension)

Because `spendingLimit: On` shuts down the **entire** subscription when the $150 credit hits $0, add **defense-in-depth** so vision can never exhaust your credit:

1. **Azure Budgets:** Configure an alert on `thavalam-rg` at **50% ($75)**, **80% ($120)**, and **95% ($142)** (email notifications).
2. **Per-resource quota / cap:**
   - **Option A (ACA):** Set `minReplicas: 0`, `maxReplicas: 1`, `cpu: 1.0`, `memory: 2Gi` (strict ceiling; impossible to scale out unexpectedly).
   - **Option B (Azure OpenAI):** Set low **Tokens-Per-Minute (TPM)** deployment quota (e.g., `10K–30K TPM`) so even a runaway bug throttles with `429` instead of draining credits.
   - **Option C (Document Intelligence):** Use `F0` tier — hard Microsoft-enforced cap at **500 pages/month** (`429` after 500, zero billing!).
3. **App-side limits (already partially live):**
   - Keep `parseLimiter` (`10 req/min`) in `server/index.ts`.
   - Add an optional **daily scan cap per user** (e.g., `VISION_DAILY_LIMIT_PER_USER=30`) returning `429` cleanly.
4. **Keep `thavalam-plan` unchanged:** Existing B1 Linux plan stays at ~$11–$12/month.

---

## 8. Security Hardening Checklist

- [ ] **TLS everywhere:** `https://` strictly required between `thavalam-app` and any vision service.
- [ ] **Authentication:** Prefer **Azure Managed Identity** (for Azure OpenAI / Document Intelligence — zero static API keys!) or a 32+ byte bearer token checked in constant time (for Option A ACA).
- [ ] **Network isolation (Option A):** Restrict ACA ingress with bearer auth (or internal environment / VNet if co-located) and limit max concurrent requests.
- [ ] **Zero payload retention:** Disable request/response body logging in FastAPI/Azure Diagnostics; process uploads strictly in RAM (or `/dev/shm` `tmpfs`) and unlink immediately in `finally`.
- [ ] **Container hardening (Option A):** Non-root user, CPU-only `paddlepaddle` wheel, baked-in pinned `PP-OCRv5` weights (no runtime downloads), read-only root FS where possible, `OMP_NUM_THREADS` pinned.
- [ ] **Secret hygiene:** Rotate the previously pasted Google `VISION_API_KEY` and `SUPABASE_SERVICE_KEY`. Remove `VISION_API_KEY` pointing at Google AI Studio once cutover completes.
- [ ] **Data governance note:** Keep operational logs metadata-only (`category`, `provider`, `model`, `durationMs`, `outcome`, `status`, `warningCount`).

---

## 9. Code Changes Required

| File | Option A (`PaddleOCR` on ACA) | Option B (Azure OpenAI) | Option C (Doc Intelligence) |
| --- | --- | --- | --- |
| `server/receipt-parser/types.ts` | No change | No change | No change |
| `server/receipt-parser/categories.ts` | Reuse `normalize()` | No change | Reuse `normalize()` |
| `server/receipt-parser/openai-compatible-provider.ts` | No change | Minor: support `api-key` header / `VISION_API_VERSION` query if not using `/openai/v1/` | No change |
| New provider adapter | `server/receipt-parser/ocr-service-provider.ts` | None | `server/receipt-parser/doc-intelligence-provider.ts` |
| `server/receipt-parser/index.ts` | Add `VISION_PROVIDER=ocr-service` branch | Add Azure host detection (`*.openai.azure.com`) | Add `VISION_PROVIDER=doc-intelligence` branch |
| `server/index.ts` | Optional daily per-user cap | Optional daily per-user cap | Optional daily per-user cap |
| New Azure service | `services/ocr/` (Dockerfile: FastAPI + `PaddleOCR PP-OCRv5` CPU + `pypdfium2` + category extractors) | None (resource created in Azure) | None (resource created in Azure) |
| `mobile/` & `client/` | **No changes required** | **No changes required** | **No changes required** |

---

## 10. Evaluation & Cutover Plan

1. **Test corpus (never commit real PII):**
   - Existing 4 synthetic fixtures: fuel PNG, service bill PNG, PUC PNG (test date vs valid-upto trap), insurance PDF (start vs expiry trap).
   - Redacted real-world photos: faded thermal fuel receipt, skewed workshop invoice, multi-page insurance PDF, glossy PUC card.
2. **Pass criteria:**
   - **Critical fields** (total amount/cost, expiry date, odometer): **>= 85–90%** accuracy before user review.
   - **Unit correctness:** `fuel.cost` in minor units (`× 100`), `service.amount` in whole major units.
   - **Latency:** P50 **<= 5s** warm (P95 within `VISION_TIMEOUT_MS`).
   - **Privacy check:** Confirm logs contain zero extracted text, images, or tokens; confirm zero temp files persist.
3. **Phased rollout:**
   - **Step 0 (Today):** Verify whether Azure OpenAI is enabled on your VSE subscription (read-only check), rotate `SUPABASE_SERVICE_KEY` + Google `VISION_API_KEY`, and decide whether to disable free-tier scanning (`503`) immediately.
   - **Step 1:** Prototype chosen option (Option A ACA container or Option B Azure OpenAI) and benchmark against the 4 dummy + redacted real docs.
   - **Step 2:** Deploy to `thavalam-rg` (`centralindia`) with hard quota/replica caps + Azure Budget alerts.
   - **Step 3:** Cut over Azure App Settings on `thavalam-app`, verify end-to-end on `Jacob’s iPhone`, delete Google AI Studio key. Instant rollback remains changing `VISION_*` settings.
   - **Step 4 (Future):** Optional **on-device Apple Vision Framework OCR** on iOS for instant zero-network extraction.

---

## 11. Experimentation Order & Decision Gates

Because `server/receipt-parser/` uses the pluggable `ReceiptParserProvider` contract, we will run experiments sequentially and only invest in heavier self-hosted infrastructure if the previous step fails privacy, accuracy, or cost gates:

| Order | Experiment | Goal | Exit / Move-Next Gate |
| --- | --- | --- | --- |
| **1 (Current)** | **Azure OpenAI (`gpt-4o-mini` / `gpt-4.1-mini`, Regional)** | Leave Google AI Studio free tier immediately; validate accuracy/latency on real Indian fuel receipts, workshop bills, insurance PDFs, and PUC certificates under Microsoft's **no-training DPA** for **<$1/mo** of existing VSE credit | **Stay** if accuracy >= 90%, cost stays < $2/mo, and default 30-day abuse monitoring is acceptable. **Move to #2** if VSE quota is denied OR strict zero-retention / zero-human-review is required. |
| **2 (Next)** | **Self-hosted `PaddleOCR PP-OCRv5` (Mobile CPU) on Azure Container Apps** | True **zero retention, zero external AI APIs, $0/mo** inside ACA free grant (`minReplicas: 0`, `maxReplicas: 1`, `pypdfium2` PDF rasterization) | **Stay** if critical-field accuracy >= 85% across real redacted docs and cold start (~10–20s) is acceptable. **Consider hybrid** (PaddleOCR → tiny text normalizer) if messy layouts drop below 85%. |
| **3 (Optional Later)** | **On-device Apple Vision Framework OCR (iOS)** | Instant, offline, zero-network extraction directly on iPhone Neural Engine (no bytes ever leave the device) | Worth pursuing if mobile UX/privacy value justifies maintaining a Swift Expo native module and on-device field extractors. |

### Immediate Checklist (Experiment 1)
1. Register `Microsoft.CognitiveServices` and verify `gpt-4o-mini` / `gpt-4.1-mini` availability & quota in `centralindia` (or fallback Azure region).
2. Provision Azure OpenAI resource in `thavalam-rg` with **low TPM quota** (e.g., `10K–30K TPM`) + Azure Budget alerts (50% / 80% / 95%).
3. Update `OpenAiCompatibleReceiptProvider` for Azure OpenAI provider detection (`azure-openai`) and native PDF `{ type: "file" }` content part (no rasterizer needed on `/openai/v1/`).
4. Benchmark against our 4 dummy fixtures + real scans, flip Azure App Settings on `thavalam-app`, and **delete/rotate the Google AI Studio `VISION_API_KEY`** (and rotate `SUPABASE_SERVICE_KEY`).
