#!/usr/bin/env bash
set -euo pipefail

# Re-runnable acceptance probe for the CR-01 auth lock.
#
# `.continue-here.md` records the rule: "any phase that touches PocketBase auth
# must run the unauthenticated registration probe as an acceptance check". This
# script is that rule made executable, so the follow-up VPS/Cloudflare plan can
# run the identical check against production instead of a one-off shell paste.
#
#   Check A (always): an unauthenticated POST to the users records endpoint
#     must NOT succeed — the HTTP status must not be 200 or 201.
#
#   Check B (only when PB_SUPERUSER_EMAIL and PB_SUPERUSER_PASSWORD are both
#     set): a superuser creates a throwaway `users` record, that record signs
#     in and successfully GETs the children list (proving the rule pin caused
#     no household regression), then the throwaway record is deleted.
#
# No credential is ever a literal in this file — all come from the environment.

PB_URL="${PB_URL:-http://127.0.0.1:8090}"

pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; exit 1; }

json_value() {
  # extract the first "key":"value" string value for the given key
  grep -o "\"$1\":\"[^\"]*\"" | head -1 | sed "s/\"$1\":\"//;s/\"$//"
}

# --- Check A -----------------------------------------------------------------
reg_status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
  -X POST "${PB_URL}/api/collections/users/records" \
  -H 'Content-Type: application/json' \
  -d '{"email":"probe@careshift.test","password":"probe-password-123","passwordConfirm":"probe-password-123"}')"

if [ "$reg_status" = "200" ] || [ "$reg_status" = "201" ]; then
  fail "anonymous registration returned ${reg_status} — users.createRule is open"
fi
pass "anonymous registration refused (HTTP ${reg_status})"

# --- Check B -----------------------------------------------------------------
if [ -z "${PB_SUPERUSER_EMAIL:-}" ] || [ -z "${PB_SUPERUSER_PASSWORD:-}" ]; then
  echo "SKIP  check B (PB_SUPERUSER_EMAIL / PB_SUPERUSER_PASSWORD not set)"
  exit 0
fi

su_token="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/_superusers/auth-with-password" \
  -H 'Content-Type: application/json' \
  -d "{\"identity\":\"${PB_SUPERUSER_EMAIL}\",\"password\":\"${PB_SUPERUSER_PASSWORD}\"}" \
  | json_value token)"
[ -n "$su_token" ] || fail "could not authenticate as superuser"

throwaway_email="throwaway-$(date +%s)@careshift.test"
throwaway_pw="throwaway-password-123"

create_body="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/users/records" \
  -H 'Content-Type: application/json' \
  -H "Authorization: ${su_token}" \
  -d "{\"email\":\"${throwaway_email}\",\"password\":\"${throwaway_pw}\",\"passwordConfirm\":\"${throwaway_pw}\"}")"
throwaway_id="$(printf '%s' "$create_body" | json_value id)"
[ -n "$throwaway_id" ] || fail "superuser could not create throwaway users record: ${create_body}"

cleanup() {
  curl -s -o /dev/null --max-time 10 \
    -X DELETE "${PB_URL}/api/collections/users/records/${throwaway_id}" \
    -H "Authorization: ${su_token}" || true
}
trap cleanup EXIT

user_token="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/users/auth-with-password" \
  -H 'Content-Type: application/json' \
  -d "{\"identity\":\"${throwaway_email}\",\"password\":\"${throwaway_pw}\"}" \
  | json_value token)"
[ -n "$user_token" ] || fail "throwaway users record could not sign in"

children_status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
  "${PB_URL}/api/collections/children/records?perPage=1" \
  -H "Authorization: ${user_token}")"
[ "$children_status" = "200" ] || fail "authenticated users record got ${children_status} on children list — rule pin regressed the household"
pass "authenticated users record reads children list (HTTP ${children_status})"
