#!/usr/bin/env bash
set -euo pipefail

OIDC=$(curl -fsS -H "Authorization: Bearer $ACTIONS_ID_TOKEN_REQUEST_TOKEN" \
  "$ACTIONS_ID_TOKEN_REQUEST_URL&audience=$BILLING_API" | jq -r .value)
echo "::add-mask::$OIDC"
KEY=$(curl -fsS -X POST "$BILLING_API/oidc/github/token" \
  -H "Authorization: Bearer $OIDC" -H "content-type: application/json" \
  -d "{\"project_id\":\"$BILLING_PROJECT\"}" | jq -r .key)
echo "::add-mask::$KEY"
[[ "$KEY" == temp_ab_* ]] || { echo "::error::assistant-billing refused the key exchange"; exit 1; }
echo "key=$KEY" >> "$GITHUB_OUTPUT"
