# Pocket Garage — Prospective Revenue Model (B2C + B2B + OEM)

Status: **Draft strategy — revisit after Phase 1 pilot data**  
Last updated: **2027-01-02**  
Companion doc: [partner-sync-proposal.md](./partner-sync-proposal.md)

---

## 1. Core Pricing Principle

> **Keep the daily habit free; monetize high-stakes trust, proven revenue, and enterprise brand control.**

- **Never charge** casual owners just to store basic bills or log fuel — that kills adoption and starves the vehicle data graph.
- **Never charge** small workshops just to send a customer's bill — that kills cold-start supply.
- **Never charge per bill or per API call** — that punishes partners for sending more data; charge for automation, multi-branch control, proven ROI, and brand control.
- **Never sell** raw personal data (names, phones, plates). Every partner acquisition channel stays **anonymous & opt-in only**.

---

## 2. Revenue from Customers (B2C — Owners & Buyers)

| Stream | Free Tier | Paid Option (Indicative INR) | Why Owners Actually Pay |
| --- | --- | --- | --- |
| **Core Garage & Reminders** | Free forever (cars & bikes, manual/scan logs, renewal alerts, bill vault) | — | Acquisition & weekly habit |
| **AI Bill / Doc Scans** | Generous daily free cap | **Pocket Garage Plus** — ₹99/mo or ₹799/yr | Higher/unlimited AI scans, multi-vehicle household analytics, PDF export vault |
| **Verified Resale Passport** *(Transaction fee)* | Basic timeline share | **₹299–₹499 one-time** per car/bike sale | Tamper-evident, timestamped service + odometer + bill bundle that boosts buyer trust & resale price |
| **Pre-Purchase Inspection (PPI)** *(Marketplace)* | — | **₹999–₹2,499** per inspection (revenue share w/ partnered FNG/detailer) | Huge anxiety on OLX/used-market deals; brings **brand-new paying buyers** into partner bays |
| **Insurance / Warranty / Renewal Affiliate** | Unbiased expiry reminders | Standard commission / referral fee on renewal | Zero extra cost to owner; monetizes an errand they already have to pay every year |
| **DigiLocker RC Verification** | Optional basic garage | Bundled in Resale Passport / Plus (absorbs any low KYC API cost if non-DigiLocker fallback is used) | Required to unlock verified owner status & resale stamp |

> [!TIP]
> **Best early B2C money maker:** **One-time transaction fees** (**Resale Passport** + **PPI**) convert far faster in India than monthly subscriptions for a car logbook.

---

## 3. Revenue from Local Partners (B2B — FNGs, Detailing, Wash, Tyre)

| Tier | Indicative Pricing | What's Included | What Drives Upgrade |
| --- | --- | --- | --- |
| **Starter (Free)** | **₹0 / mo** | Standard Sage & Honey UI, Shareable Bill Card PNG, `/claim/:token` links, basic armed next-visit hook, **unlimited manual/structured entries** (soft monthly cap on AI auto-parse). **Pilot bonus (currently tagged Free — future gating TBD):** multi-firm registration & switcher, team role sharing (`owner / manager / advisor`), and self-serve firm delete. | Removes all friction to adopt & build vehicle density |
| **Growth / Pro Shop** | **₹999–₹2,499 / mo / branch** | Expanded multi-branch & team seat controls *(once moved out of free pilot)*, **Light Co-Brand** (shop logo + 1 accent bar on PNG card & `/claim/` page), automated WhatsApp / Email BCC ingestion, higher AI auto-parse quota, **Google Review booster**, **monthly attribution report** (*"19 cars booked back · ₹1.18L revenue"*) | Pays for itself with **1 recovered service visit/month** |
| **Lead & Bay-Fill Fees** *(Performance)* | **₹150–₹400 per opted-in booking** *(or small % on PPI/group drops)* | **Idle-Bay Flash Drops**, **Service-Due Matches**, **Free Inspection Camps**, **Apartment/Club Group Drops** (strictly anonymous until owner opts in) | Zero wasted ad spend; partner pays only for high-intent local bookings |

> [!IMPORTANT]
> **Anti-poaching promise:** When a partner brings a customer into Pocket Garage, we do **not** target that customer with rival workshop offers from that visit — essential for trust with independent garages and dealers alike.

---

## 4. Revenue from OEMs & Enterprise Dealer Groups (B2B2C / White-Label)

| Stream | Indicative Pricing *(INR)* | What's Included | Why OEMs Pay |
| --- | --- | --- | --- |
| **DMS Sync / Verified Partner API** | **₹50,000–₹1.5L one-time setup** + **₹1.5L–₹5L / yr per dealer group** *(~₹2,500–₹5,000/mo/rooftop; custom at OEM HQ)* | Webhook wiring, sandbox testing, staff onboarding, signed `POST /api/partners/v1/service-records` API, multi-branch `provider_members`, verified OEM badge, post-warranty retention analytics, CPO/trade-in provenance | Winning back just **2–3 lost post-warranty services/month** pays for the year; setup fee filters out tire-kickers |
| **Full White-Label Branded Edition** *(e.g. Porsche Edition preview)* | **₹5L–₹15L one-time setup** + **₹10L–₹50L+ / yr license** *(scales by rooftop / active vehicle count)* | Strict OEM brand palette, custom studio backdrop, approved OEM logo & domain (`brand.pocketgarage.club`), bespoke copy, DPDP & security review, DMS connector, dedicated SLA | Protects strict CI/brand identity while giving owners a museum-grade digital archive without building from scratch |
| **Anonymous Service-Campaign Reach** | Per-campaign / seat bundle | Recall/camp notifications & service-due offers to matching **anonymous** model cohorts (0 PII leaked) | Beats ignored robocalls & generic SMS blasts |

### 4A. Founding Partner Pilot Offer (Pitch Anchor)

Do **not** pitch pilots as *"it's free"* — always anchor standard commercial pricing and waive it for a bounded window:

> *"Standard integration pricing is **₹1,999/month per branch** (or **₹2.5L/year per dealer group** with DMS sync). For our first 5 Founding Partners, we're waiving the fee for a **90-day pilot** — if it hits agreed claim-rate and repeat-booking targets, we convert; if not, you walk away."*

- Keeps pricing credible from Day 1 while removing procurement friction during pilots.
- Ties pilot conversion to measurable outcomes (bill-card claim rate, armed follow-ups, repeat visits).

---

## 5. Phased Monetization Sequence

1. **Phase 0–1 (Now — Pilot & Density):** **₹0** for both owners and pilot partners. Focus strictly on bill-card claim rate (`target ≥ 30–40%`), repeat bookings, and outdoor/sunpack QR acquisition (`?ref=location`).
2. **Phase 2 (Local Density in 1 City):** Turn on **Pro Shop subscriptions** (multi-staff + Light Co-Brand + attribution digest) and test **PPI / Idle-Bay Drops**.
3. **Phase 3 (Data Moat & Resale):** Launch **₹299–₹499 Verified Resale Passport** and **insurance renewal referrals**.
4. **Phase 4 (OEM Leverage):** Walk into Honda / Toyota / Royal Enfield / Porsche dealer groups with real city rider/owner density + claim-rate proof → close **DMS API** & **White-Label Edition** contracts.

---

## 6. Metrics to Track Before Charging

- **Share card → Claim rate:** % of issued `shared_bills` claimed into a real garage
- **Repeat attribution:** % of claimed bills generating a return visit / Book Again click within 6–12 months
- **Location QR conversion:** signups per sunpack board / counter poster (`?ref=<slug>`)
- **Weekly owner opens:** active engagement driven by renewal radar, benchmarks, or garage insights
- **Unit cost guardrails:** structured DMS/webhook pushes cost near zero, while **AI PDF/image parsing costs per bill** — keep structured uploads unlimited and apply a soft monthly AI auto-parse cap on Starter so free shops don't inflate `thavalam-openai` spend; keep Azure App Service (`~$11–12/mo`) and KYC/DigiLocker fees well below ARPU (see [azure.md](./billing/azure.md)).

---

## 7. Open Pricing Questions to Revisit

1. Should **Light Co-Brand** (shop logo + accent on bill card PNG) be free in pilot to speed up FNG/detailer adoption, or gated to Pro Shop?
2. For **PPI marketplace**, flat fee (`₹999` bikes / `₹1,999` cars) with 80/20 split to the inspecting shop?
3. Should **Resale Passport** be priced per-export (`₹299–₹499`) or bundled inside Pocket Garage Plus?
4. **White-label subdomain vs in-app edition:** Do OEMs prefer `brand.pocketgarage.club` or a standalone app wrapper?
5. **Multi-firm & team seat limits:** Right now **multiple firms**, **firm switcher**, **self-serve delete**, and **team roles (`owner / manager / advisor`)** are all tagged **Free** during pilot. After pilot data, decide free cap (e.g., 1 firm / 1 owner vs. Pro per extra branch & extra staff seats).
