---
name: azure-ops
description: >-
  Connect to the Thavalam / Pocket Garage Azure environment and inspect
  App Service resources, hostnames, app setting names, logs, spending limits,
  and monthly Cost Management usage. Use when the user asks about Azure login,
  hosting status, domains, SKUs, env var names, logs, credits, or billing/costs.
---

# Azure Ops (Thavalam / Pocket Garage)

Azure resource constants:
- **Resource group:** `thavalam-rg`
- **App Service Plan:** `thavalam-plan` (Central India)
- **Web App:** `thavalam-app` (Central India)
- **Default hostname:** `https://thavalam-app.azurewebsites.net`
- **Custom domains:** `https://pocketgarage.club`, `https://www.pocketgarage.club` (proxied via Cloudflare)
- **Latest billing snapshot:** [azure.md](../../../docs/billing/azure.md)

## Safety Rules

- **Never print App Setting values** (they hold `DATABASE_URL`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, etc.). Always query names only: `--query "[].name" -o table`.
- **Never commit** subscription IDs, tenant IDs, personal emails, or secret values to the repository.
- **Ask before making mutations** (restarting, scaling, changing settings, or removing spending limits).

## Steps

### 1. Ensure Azure CLI (`az`) is installed and signed in

```bash
az version
az account show --query "{name:name, state:state}" -o json
```

If `az account show` fails (not logged in), start device-code login and share the URL and code with the user:

```bash
az login --use-device-code
```

### 2. Inspect resources, plan SKU, status, hostnames, and setting names

Run the read-only helper script:

```bash
./.agents/skills/azure-ops/scripts/check-azure.sh
```

Or check individual items:
- **Spending limit & offer:**
  ```bash
  SUB_ID=$(az account show --query id -o tsv)
  az rest --method get --url "https://management.azure.com/subscriptions/${SUB_ID}?api-version=2022-12-01" --query "{displayName:displayName, state:state, policies:subscriptionPolicies}" -o json
  ```
- **Live logs:**
  ```bash
  az webapp log tail --name thavalam-app --resource-group thavalam-rg
  ```
- **Deployment logs:**
  ```bash
  az webapp log deployment show --name thavalam-app --resource-group thavalam-rg
  ```

### 3. Check Azure costs / monthly billing

Run the helper script with `--costs` (optional `YYYY-MM-DD` start and end dates; defaults to `2026-01-01` through today):

```bash
./.agents/skills/azure-ops/scripts/check-azure.sh --costs 2026-01-01 2026-12-31
```

Notes:
- If `Microsoft.CostManagement/query` returns HTTP `429 Too Many Requests`, wait a few seconds and retry once (avoid sending parallel Cost Management queries).
- For `MSDN_2014-09-01` (Visual Studio Enterprise) offers, the `Microsoft.Consumption/balances` API returns `Not Found`. Direct the user to **Azure Portal → Subscriptions** or https://www.microsoftazuresponsorships.com/Balance for the exact remaining credit balance.
- When updating the billing record, save the refreshed summary to [azure.md](../../../docs/billing/azure.md) without personal emails, subscription IDs, or secrets.

### 4. Verify output

Confirm the response includes:
- Subscription type and `spendingLimit` status (`On` vs `Off`)
- Resource status (`thavalam-plan` SKU + `thavalam-app` state and `alwaysOn`)
- Missing/expected App Setting names (e.g., `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET`, `NODE_ENV`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`)
- Cost totals in both INR and USD (if `--costs` was requested)
