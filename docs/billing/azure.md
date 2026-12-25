# Azure Billing & Infrastructure Snapshot

Last checked: **2026-12-25**

## Subscription & Credit Protection

- **Subscription type:** Visual Studio Enterprise Subscription (`quotaId: MSDN_2014-09-01`)
- **Spending limit:** `On` — Azure suspends resources instead of charging out-of-pocket if monthly credits are exhausted.
- **Included credits:** Visual Studio Enterprise typically includes **$150/month** in recurring Azure credit (verify your exact remaining balance in the Azure Portal under **Subscriptions → Visual Studio Enterprise Subscription**, or at https://www.microsoftazuresponsorships.com/Balance — the CLI `balances` endpoint returns `Not Found` for MSDN offers).
- **Billing cycle:** 8th to 7th of each month (e.g., `2026-12-08` to `2027-01-07`).

> **Note:** Supabase and domain/Cloudflare costs are billed separately outside Azure.

## Active Azure Resources

All resources live in resource group **`thavalam-rg`** (`centralindia`):

| Resource | Type / SKU | Status & Key Settings |
| :--- | :--- | :--- |
| `thavalam-plan` | `Microsoft.Web/serverFarms` — Linux **B1 (Basic)**, capacity `1` | `Succeeded` |
| `thavalam-app` | `Microsoft.Web/sites` — `NODE\|20-lts`, `httpsOnly: true`, `alwaysOn: false` | `Running` |

- **Verified hostnames:** `pocketgarage.club`, `www.pocketgarage.club`, `thavalam-app.azurewebsites.net`
- **CDN/Proxy:** Cloudflare fronts `pocketgarage.club` and `www.pocketgarage.club` before Azure App Service.
- **App setting names present:** `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, `NODE_ENV`, `SUPABASE_URL`

### Open Items Spotted

1. **`SUPABASE_SERVICE_KEY` is not set** in `thavalam-app` App Settings — `server/supabase-storage.ts` requires it for uploading/deleting vehicle document files.
2. **`alwaysOn` is `false`** — B1 includes Always On at no extra cost if you want to prevent cold starts.

## Monthly Azure Cost History (Mar–Dec 2026)

First repository commit: `2026-03-08`. Costs are queried from `Microsoft.CostManagement/query` (`ActualCost`, grouped by `ResourceGroupName` and `ServiceName`).

| Month | App Service (INR) | Bandwidth (INR) | Total (INR) | Total (USD) |
| :--- | ---: | ---: | ---: | ---: |
| 2026-03 | ₹0.23 | ₹2.07 | **₹2.30** | **$0.03** |
| 2026-04 | ₹811.65 | ₹0.54 | **₹812.19** | **$8.58** |
| 2026-05 | ₹1,111.15 | ₹0.84 | **₹1,111.98** | **$11.75** |
| 2026-06 | ₹1,076.71 | ₹0.71 | **₹1,077.42** | **$11.30** |
| 2026-07 | ₹1,111.15 | ₹1.12 | **₹1,112.27** | **$11.74** |
| 2026-08 | ₹1,111.15 | ₹1.01 | **₹1,112.16** | **$11.67** |
| 2026-09 | ₹1,073.71 | ₹1.28 | **₹1,074.99** | **$11.25** |
| 2026-10 | ₹1,111.15 | ₹0.89 | **₹1,112.04** | **$11.60** |
| 2026-11 | ₹1,073.71 | ₹1.23 | **₹1,074.94** | **$11.26** |
| 2026-12 *(to Dec 25)* | ₹876.04 | ₹0.69 | **₹876.73** | **$9.36** |
| **Total** | **₹9,356.63** | **₹10.38** | **₹9,367.01** | **$98.53** |

At **~$11.25–$11.75/month**, Azure usage is under **8%** of a typical $150/month Visual Studio Enterprise credit, with `spendingLimit: On`.

## Refreshing This Snapshot

Use the workspace skill `.agents/skills/azure-ops/` or run:

```bash
./.agents/skills/azure-ops/scripts/check-azure.sh --costs 2026-01-01 2026-12-31
```
