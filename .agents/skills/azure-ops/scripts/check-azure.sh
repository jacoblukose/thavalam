#!/usr/bin/env bash
set -euo pipefail

RG="thavalam-rg"
PLAN="thavalam-plan"
APP="thavalam-app"

SHOW_COSTS=false
FROM_DATE=""
TO_DATE=""

if [[ "${1:-}" == "--costs" ]]; then
  SHOW_COSTS=true
  FROM_DATE="${2:-2026-01-01}"
  TO_DATE="${3:-$(date -u +%Y-%m-%d)}"
fi

if ! command -v az >/dev/null 2>&1; then
  echo "Error: Azure CLI (az) is not installed." >&2
  exit 1
fi

if ! SUB_ID="$(az account show --query id -o tsv 2>/dev/null)"; then
  echo "Not logged in to Azure. Run: az login --use-device-code" >&2
  exit 1
fi

echo "=== SUBSCRIPTION ==="
az rest --method get \
  --url "https://management.azure.com/subscriptions/${SUB_ID}?api-version=2022-12-01" \
  --query "{displayName:displayName, state:state, quotaId:subscriptionPolicies.quotaId, spendingLimit:subscriptionPolicies.spendingLimit}" \
  -o json

echo "=== RESOURCES ==="
az resource list --resource-group "$RG" -o table

echo "=== APP SERVICE PLAN ($PLAN) ==="
az appservice plan show --name "$PLAN" --resource-group "$RG" \
  --query "{name:name, location:location, kind:kind, sku:sku}" \
  -o json

echo "=== WEB APP ($APP) ==="
az webapp show --name "$APP" --resource-group "$RG" \
  --query "{name:name, state:state, defaultHostName:defaultHostName, httpsOnly:httpsOnly, alwaysOn:siteConfig.alwaysOn, linuxFxVersion:siteConfig.linuxFxVersion, lastModifiedTimeUtc:lastModifiedTimeUtc}" \
  -o json

echo "=== HOSTNAMES ==="
az webapp config hostname list --webapp-name "$APP" --resource-group "$RG" -o table

echo "=== APP SETTING NAMES (values omitted) ==="
az webapp config appsettings list --name "$APP" --resource-group "$RG" \
  --query "[].name" -o table

if [[ "$SHOW_COSTS" == true ]]; then
  echo "=== MONTHLY COSTS ($FROM_DATE to $TO_DATE) ==="
  BODY="{\"type\":\"ActualCost\",\"timeframe\":\"Custom\",\"timePeriod\":{\"from\":\"${FROM_DATE}T00:00:00Z\",\"to\":\"${TO_DATE}T23:59:59Z\"},\"dataset\":{\"granularity\":\"Monthly\",\"aggregation\":{\"totalCost\":{\"name\":\"Cost\",\"function\":\"Sum\"},\"totalCostUSD\":{\"name\":\"CostUSD\",\"function\":\"Sum\"}},\"grouping\":[{\"type\":\"Dimension\",\"name\":\"ResourceGroupName\"},{\"type\":\"Dimension\",\"name\":\"ServiceName\"}]}}"

  COST_JSON=""
  for attempt in 1 2 3; do
    if COST_JSON="$(az rest --method post \
      --url "https://management.azure.com/subscriptions/${SUB_ID}/providers/Microsoft.CostManagement/query?api-version=2023-11-01" \
      --body "$BODY" -o json 2>&1)"; then
      break
    fi
    if [[ "$COST_JSON" == *"429"* || "$COST_JSON" == *"Too Many Requests"* ]] && [[ "$attempt" -lt 3 ]]; then
      echo "Rate-limited by Azure Cost Management (HTTP 429); retrying in $((attempt * 5))s..." >&2
      sleep $((attempt * 5))
      COST_JSON=""
    else
      echo "Failed to fetch Azure costs: $COST_JSON" >&2
      exit 1
    fi
  done

  printf '%s' "$COST_JSON" | python3 -c '
import json, sys
data = json.load(sys.stdin)
rows = data.get("properties", {}).get("rows", [])
if not rows:
    print("No cost rows returned for this period.")
    sys.exit(0)
by_month = {}
tot_inr = 0.0
tot_usd = 0.0
currency = rows[0][5] if len(rows[0]) > 5 else "INR"
for row in rows:
    cost, usd, month, rg, svc = row[0], row[1], row[2][:7], row[3], row[4]
    entry = by_month.setdefault(month, [0.0, 0.0, {}])
    entry[0] += cost
    entry[1] += usd
    entry[2][svc] = entry[2].get(svc, 0.0) + cost
    tot_inr += cost
    tot_usd += usd
for m in sorted(by_month):
    cost, usd, svcs = by_month[m]
    breakdown = ", ".join(f"{k}: {v:.2f}" for k, v in sorted(svcs.items()))
    print(f"  {m}: {currency} {cost:.2f} (USD {usd:.2f}) [{breakdown}]")
print(f"  TOTAL: {currency} {tot_inr:.2f} (USD {tot_usd:.2f})")
'
fi
