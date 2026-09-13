#!/usr/bin/env bash
set -euo pipefail

# Re-runnable acceptance probe for the two write paths this plan (03-05) added
# on top of the `parents` and `year_configs` collections
# (pb_migrations/1756400200_create_parents.js,
# pb_migrations/1756400300_create_year_configs.js).
#
# Same discipline as scripts/verify-entries-collection.sh: authenticate as the
# PocketBase superuser to set up a throwaway household `users` record, then
# exercise the two collections AS THAT AUTHENTICATED HOUSEHOLD SESSION (not the
# superuser — superuser tokens bypass API rules entirely, so only a genuine
# `users` session actually exercises `updateRule`/`createRule`/`deleteRule`).
# Proves, live, the two 03-RESEARCH.md ASSUMED items `upsertYearConfig` and
# `renameParent` depend on:
#
#   A5 — pb.collection('parents').update(id, { display_name }) succeeds for an
#        authenticated (non-superuser) session (parents.updateRule).
#   A4 — a second `year_configs` row for a year that already has one is
#        rejected, and the rejection's HTTP status + field-error code match
#        the shape `isDuplicateField(err, 'year')` checks for.
#
# Also confirms the withheld year_configs.deleteRule refuses an authenticated
# household delete (D-15/T-03-19), which the write seam's guard test only
# checks statically (no SDK delete call exists) — this probe checks it live.
#
# Required environment:
#   PB_SUPERUSER_EMAIL / PB_SUPERUSER_PASSWORD — a PocketBase superuser on the
#     target instance. For local dev, mint one with:
#       ./pocketbase superuser upsert <email> <password>
#   PB_URL — defaults to http://127.0.0.1:8090
#
# No credential is ever a literal in this file — all come from the environment.
# The probe restores the parents row's display_name it changes, and both
# year_configs assertions are rejections that mutate nothing — a re-run is
# idempotent.

PB_URL="${PB_URL:-http://127.0.0.1:8090}"
PARENT_ID="parent000000001"

pass() { printf 'PASS  %s\n' "$1"; }
fail() { printf 'FAIL  %s\n' "$1"; exit 1; }

need() {
  if [ -z "${!1:-}" ]; then
    fail "environment variable $1 is not set — see the header of this script"
  fi
}
need PB_SUPERUSER_EMAIL
need PB_SUPERUSER_PASSWORD
command -v python3 >/dev/null 2>&1 || fail "python3 is required (JSON parsing)"

# jget <json> <python-expression-over-`d`>
jget() {
  printf '%s' "$1" | python3 -c 'import json,sys
d=json.load(sys.stdin)
print(eval(sys.argv[1]))' "$2"
}

# jbody_str <key1> <value1> [<key2> <value2> ...] -> a JSON object literal
# with every value safely escaped via python3's json.dumps (WR-04), instead
# of raw `"...${var}..."` string interpolation — which breaks (or, in the
# restore-PATCH case, silently fails to restore the original value) if any
# value ever contains a `"` or `\` (e.g. a display_name like `O"Brien`).
jbody_str() {
  python3 -c 'import json,sys
args = sys.argv[1:]
print(json.dumps(dict(zip(args[0::2], args[1::2]))))' "$@"
}

# --- superuser auth --------------------------------------------------------
su_login="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/_superusers/auth-with-password" \
  -H 'Content-Type: application/json' \
  -d "$(jbody_str identity "${PB_SUPERUSER_EMAIL}" password "${PB_SUPERUSER_PASSWORD}")")"
su_token="$(jget "$su_login" 'd.get("token","")')"
[ -n "$su_token" ] || fail "could not authenticate as superuser at ${PB_URL}"

# --- throwaway household user (the session under test) ---------------------
throwaway_email="config-writes-probe-$(date +%s)@careshift.test"
throwaway_pw="config-writes-probe-password-123"
create_user="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/users/records" \
  -H 'Content-Type: application/json' \
  -H "Authorization: ${su_token}" \
  -d "$(jbody_str email "${throwaway_email}" password "${throwaway_pw}" passwordConfirm "${throwaway_pw}")")"
throwaway_user_id="$(jget "$create_user" 'd.get("id","")')"
[ -n "$throwaway_user_id" ] || fail "superuser could not create throwaway users record: ${create_user}"

cleanup() {
  curl -s -o /dev/null --max-time 10 \
    -X DELETE "${PB_URL}/api/collections/users/records/${throwaway_user_id}" \
    -H "Authorization: ${su_token}" || true
}
trap cleanup EXIT

user_login="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/users/auth-with-password" \
  -H 'Content-Type: application/json' \
  -d "$(jbody_str identity "${throwaway_email}" password "${throwaway_pw}")")"
user_token="$(jget "$user_login" 'd.get("token","")')"
[ -n "$user_token" ] || fail "throwaway users record could not sign in"

# --- (a) parents.display_name update as an authenticated household session
#         (A5 resolution) ---------------------------------------------------
before_record="$(curl -s --max-time 10 "${PB_URL}/api/collections/parents/records/${PARENT_ID}" \
  -H "Authorization: ${user_token}")"
original_name="$(jget "$before_record" 'd.get("display_name","")')"
[ -n "$original_name" ] || fail "could not read ${PARENT_ID}'s current display_name: ${before_record}"

temp_name="config-writes-probe-$(date +%s)"
update_code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
  -X PATCH "${PB_URL}/api/collections/parents/records/${PARENT_ID}" \
  -H 'Content-Type: application/json' \
  -H "Authorization: ${user_token}" \
  -d "$(jbody_str display_name "${temp_name}")")"
[ "$update_code" = "200" ] || fail "authenticated display_name update returned ${update_code}, expected 200 (A5: parents.updateRule)"

after_record="$(curl -s --max-time 10 "${PB_URL}/api/collections/parents/records/${PARENT_ID}" \
  -H "Authorization: ${user_token}")"
after_name="$(jget "$after_record" 'd.get("display_name","")')"
[ "$after_name" = "$temp_name" ] || fail "display_name after update was '${after_name}', expected '${temp_name}'"

restore_code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
  -X PATCH "${PB_URL}/api/collections/parents/records/${PARENT_ID}" \
  -H 'Content-Type: application/json' \
  -H "Authorization: ${user_token}" \
  -d "$(jbody_str display_name "${original_name}")")"
[ "$restore_code" = "200" ] || fail "could not restore ${PARENT_ID}'s original display_name '${original_name}' (HTTP ${restore_code}) — MANUAL FIXUP NEEDED"
pass "authenticated (non-superuser) display_name update on parents succeeds and round-trips (A5): HTTP ${update_code}, restored to '${original_name}'"

# --- (b) a second year_configs row for an existing year is rejected
#         (A4 resolution) ---------------------------------------------------
existing_year_configs="$(curl -s --max-time 10 \
  "${PB_URL}/api/collections/year_configs/records?perPage=1&sort=year" \
  -H "Authorization: ${user_token}")"
target_year="$(jget "$existing_year_configs" 'd["items"][0]["year"] if d.get("items") else ""')"
[ -n "$target_year" ] || fail "no year_configs row to duplicate against — seed a year first: ${existing_year_configs}"

dup_body="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/year_configs/records" \
  -H 'Content-Type: application/json' \
  -H "Authorization: ${user_token}" \
  -d "$(python3 -c 'import json,sys
print(json.dumps({"year": int(sys.argv[1]), "per_child_limit": 1, "per_parent_cap": 1}))' "${target_year}")")"
dup_id="$(jget "$dup_body" 'd.get("id","")')"
if [ -n "$dup_id" ]; then
  # Clean up immediately — a create actually succeeded, which contradicts A4.
  curl -s -o /dev/null --max-time 10 \
    -X DELETE "${PB_URL}/api/collections/year_configs/records/${dup_id}" \
    -H "Authorization: ${su_token}" || true
  fail "creating a second year_configs row for year ${target_year} SUCCEEDED (id ${dup_id}, now deleted via superuser) — the unique year index is not enforced, or the household session can bypass it. This contradicts A4 and CONF-02; upsertYearConfig's create-then-recover path would silently write duplicate rows."
fi
dup_status="$(jget "$dup_body" 'd.get("status","")')"
dup_year_code="$(jget "$dup_body" 'd.get("data",{}).get("year",{}).get("code","")')"
[ -n "$dup_year_code" ] || fail "duplicate-year create was rejected but carried no data.year.code — observed body: ${dup_body}"
pass "creating a second year_configs row for year ${target_year} is rejected (A4): HTTP status field ${dup_status}, data.year.code = '${dup_year_code}'"

if [ "$dup_year_code" != "validation_not_unique" ]; then
  printf 'NOTE  observed data.year.code is "%s", not the assumed "validation_not_unique" — isDuplicateField(err, "year") still matches (it only checks that data.year is present), so no code change is required, but the exact string differs from 03-RESEARCH A4.\n' "$dup_year_code"
fi

# --- (c) an authenticated household session cannot delete a year_configs row
#         (deleteRule withheld, D-15/T-03-19) -------------------------------
target_row="$(jget "$existing_year_configs" 'd["items"][0]["id"] if d.get("items") else ""')"
[ -n "$target_row" ] || fail "no year_configs row id to attempt delete against"

del_code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
  -X DELETE "${PB_URL}/api/collections/year_configs/records/${target_row}" \
  -H "Authorization: ${user_token}")"
case "$del_code" in
  2*) fail "authenticated household DELETE of a year_configs row returned ${del_code} — deleteRule is NOT withheld; a year's saved limits can be removed from the app" ;;
esac

still_there="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
  "${PB_URL}/api/collections/year_configs/records/${target_row}" \
  -H "Authorization: ${user_token}")"
[ "$still_there" = "200" ] || fail "year_configs row ${target_row} unexpectedly gone after the refused delete (HTTP ${still_there})"
pass "authenticated household DELETE of a year_configs row is refused (HTTP ${del_code}), row still present (D-15)"

echo "ALL CHECKS PASSED"
