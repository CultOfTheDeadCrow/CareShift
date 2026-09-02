#!/usr/bin/env bash
set -euo pipefail

# Re-runnable acceptance probe for the Phase 2 `entries` collection
# (pb_migrations/1756400900_create_entries.js).
#
# Same discipline as scripts/verify-auth-lock.sh: authenticate as the PocketBase
# superuser, then curl the running instance and assert the collection's shape,
# its five API rules, the bare-"YYYY-MM-DD" date round-trip, and that every
# unauthenticated verb is refused. Proves, live, the two 02-RESEARCH.md ASSUMED
# items:
#   A1 — the plain-object `relation` field form is accepted by a v0.40.1 JS
#        migration (child / parent come back as real relation fields).
#   A2 — a bare "YYYY-MM-DD" string written to a *required* `date` column is
#        stored and read back with the same first ten characters.
#
# Required environment:
#   PB_SUPERUSER_EMAIL / PB_SUPERUSER_PASSWORD — a PocketBase superuser on the
#     target instance. For local dev, mint one with:
#       ./pocketbase superuser upsert <email> <password>
#   PB_URL — defaults to http://127.0.0.1:8090
#
# No credential is ever a literal in this file — all come from the environment.
# The probe creates its own throwaway `users` record (household-account role)
# and its own throwaway `entries` row, and deletes both before it exits.

PB_URL="${PB_URL:-http://127.0.0.1:8090}"
CHILDREN_COLLECTION_ID="pbc_3789154723"
PARENTS_COLLECTION_ID="pbc_1812161152"
AUTH_EXPR='@request.auth.id != ""'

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

# --- superuser auth --------------------------------------------------------
su_login="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/_superusers/auth-with-password" \
  -H 'Content-Type: application/json' \
  -d "{\"identity\":\"${PB_SUPERUSER_EMAIL}\",\"password\":\"${PB_SUPERUSER_PASSWORD}\"}")"
su_token="$(jget "$su_login" 'd.get("token","")')"
[ -n "$su_token" ] || fail "could not authenticate as superuser at ${PB_URL}"

schema="$(curl -s --max-time 10 "${PB_URL}/api/collections/entries" -H "Authorization: ${su_token}")"
[ "$(jget "$schema" 'd.get("name","")')" = "entries" ] \
  || fail "entries collection not found — is the migration applied? (${schema})"
pass "entries collection exists"

# --- (a) relation fields (A1 resolution) ----------------------------------
field_expr='next(f for f in d["fields"] if f["name"]=='
child_type="$(jget "$schema" "${field_expr}\"child\")[\"type\"]")"
parent_type="$(jget "$schema" "${field_expr}\"parent\")[\"type\"]")"
child_target="$(jget "$schema" "${field_expr}\"child\")[\"collectionId\"]")"
parent_target="$(jget "$schema" "${field_expr}\"parent\")[\"collectionId\"]")"
child_cascade="$(jget "$schema" "${field_expr}\"child\")[\"cascadeDelete\"]")"
parent_cascade="$(jget "$schema" "${field_expr}\"parent\")[\"cascadeDelete\"]")"

[ "$child_type" = "relation" ] || fail "child field type is '${child_type}', expected relation"
[ "$parent_type" = "relation" ] || fail "parent field type is '${parent_type}', expected relation"
[ "$child_target" = "$CHILDREN_COLLECTION_ID" ] || fail "child relation targets '${child_target}', expected ${CHILDREN_COLLECTION_ID}"
[ "$parent_target" = "$PARENTS_COLLECTION_ID" ] || fail "parent relation targets '${parent_target}', expected ${PARENTS_COLLECTION_ID}"
[ "$child_cascade" = "False" ] || fail "child relation cascadeDelete is '${child_cascade}', expected false"
[ "$parent_cascade" = "False" ] || fail "parent relation cascadeDelete is '${parent_cascade}', expected false"
pass "child / parent are relation fields → children / parents, cascadeDelete off (A1)"

# --- (b) all five rules = the authenticated-user expression --------------
for rule in listRule viewRule createRule updateRule deleteRule; do
  value="$(jget "$schema" "d.get(\"${rule}\") or ''")"
  [ -n "$value" ] || fail "${rule} is null or empty — every rule must be assigned"
  [ "$value" = "$AUTH_EXPR" ] || fail "${rule} is '${value}', expected '${AUTH_EXPR}'"
done
pass "all five rules (incl. deleteRule) equal ${AUTH_EXPR}"

# --- throwaway household user --------------------------------------------
throwaway_email="entries-probe-$(date +%s)@careshift.test"
throwaway_pw="entries-probe-password-123"
create_user="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/users/records" \
  -H 'Content-Type: application/json' \
  -H "Authorization: ${su_token}" \
  -d "{\"email\":\"${throwaway_email}\",\"password\":\"${throwaway_pw}\",\"passwordConfirm\":\"${throwaway_pw}\"}")"
throwaway_user_id="$(jget "$create_user" 'd.get("id","")')"
[ -n "$throwaway_user_id" ] || fail "superuser could not create throwaway users record: ${create_user}"

throwaway_entry_id=""
cleanup() {
  if [ -n "$throwaway_entry_id" ]; then
    curl -s -o /dev/null --max-time 10 \
      -X DELETE "${PB_URL}/api/collections/entries/records/${throwaway_entry_id}" \
      -H "Authorization: ${su_token}" || true
  fi
  curl -s -o /dev/null --max-time 10 \
    -X DELETE "${PB_URL}/api/collections/users/records/${throwaway_user_id}" \
    -H "Authorization: ${su_token}" || true
}
trap cleanup EXIT

user_login="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/users/auth-with-password" \
  -H 'Content-Type: application/json' \
  -d "{\"identity\":\"${throwaway_email}\",\"password\":\"${throwaway_pw}\"}")"
user_token="$(jget "$user_login" 'd.get("token","")')"
[ -n "$user_token" ] || fail "throwaway users record could not sign in"

children_page="$(curl -s --max-time 10 "${PB_URL}/api/collections/children/records?perPage=1" \
  -H "Authorization: ${user_token}")"
child_id="$(jget "$children_page" 'd["items"][0]["id"] if d.get("items") else ""')"
[ -n "$child_id" ] || fail "no children row to reference — seed a child first"

# --- (c) bare YYYY-MM-DD round-trip (A2 resolution) ---------------------
sent_start="2026-03-04"
sent_end="2026-03-06"
create_entry="$(curl -s --max-time 10 \
  -X POST "${PB_URL}/api/collections/entries/records" \
  -H 'Content-Type: application/json' \
  -H "Authorization: ${user_token}" \
  -d "{\"child\":\"${child_id}\",\"parent\":\"parent000000001\",\"start_date\":\"${sent_start}\",\"end_date\":\"${sent_end}\",\"note_status\":\"pending\",\"submission_status\":\"not_submitted\"}")"
throwaway_entry_id="$(jget "$create_entry" 'd.get("id","")')"
[ -n "$throwaway_entry_id" ] || fail "authenticated create of an entry with bare date strings failed: ${create_entry}"

read_entry="$(curl -s --max-time 10 "${PB_URL}/api/collections/entries/records/${throwaway_entry_id}" \
  -H "Authorization: ${user_token}")"
got_start="$(jget "$read_entry" 'd["start_date"]')"
got_end="$(jget "$read_entry" 'd["end_date"]')"
[ "${got_start:0:10}" = "$sent_start" ] || fail "start_date round-trip drifted: sent ${sent_start}, got ${got_start}"
[ "${got_end:0:10}" = "$sent_end" ] || fail "end_date round-trip drifted: sent ${sent_end}, got ${got_end}"
pass "bare \"YYYY-MM-DD\" written to a required date column reads back byte-identical in the first 10 chars (A2): '${got_start}'"

# --- (d) no unauthenticated request can read or mutate a real record ---
# NOTE on GET: PocketBase applies a non-null `listRule` as a row FILTER, so an
# unauthenticated LIST returns HTTP 200 with an empty `items` array rather than
# a 4xx — identical to the `children` collection. The security property to prove
# is therefore "an unauthenticated caller sees zero real rows and cannot fetch a
# known record id", not a bare non-2xx on the list endpoint. POST / PATCH /
# DELETE are hard-refused (4xx).
records="${PB_URL}/api/collections/entries/records"

unauth_list="$(curl -s --max-time 10 "${records}")"
list_count="$(jget "$unauth_list" 'len(d.get("items", []))')"
[ "$list_count" = "0" ] || fail "unauthenticated LIST leaked ${list_count} entries row(s): ${unauth_list}"
unauth_view_code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "${records}/${throwaway_entry_id}")"
case "$unauth_view_code" in
  2*) fail "unauthenticated GET of a known entry id returned ${unauth_view_code} — the row is readable" ;;
esac
pass "unauthenticated GET is refused (list returns 0 rows; view of a known id is HTTP ${unauth_view_code})"

for verb in POST PATCH DELETE; do
  case "$verb" in
    POST)   code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -X POST "${records}" -H 'Content-Type: application/json' -d '{}')" ;;
    PATCH)  code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -X PATCH "${records}/${throwaway_entry_id}" -H 'Content-Type: application/json' -d '{}')" ;;
    DELETE) code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -X DELETE "${records}/${throwaway_entry_id}")" ;;
  esac
  case "$code" in
    2*) fail "unauthenticated ${verb} on entries returned ${code} — the collection is not locked" ;;
  esac
  printf 'PASS  unauthenticated %s refused (HTTP %s)\n' "$verb" "$code"
done

# --- (e) delete the throwaway record and confirm it is gone -----------
del_code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
  -X DELETE "${records}/${throwaway_entry_id}" -H "Authorization: ${user_token}")"
[ "$del_code" = "204" ] || fail "authenticated delete of the throwaway entry returned ${del_code}, expected 204 (deleteRule granted?)"
gone_code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 \
  "${records}/${throwaway_entry_id}" -H "Authorization: ${user_token}")"
[ "$gone_code" = "404" ] || fail "throwaway entry still present after delete (HTTP ${gone_code})"
throwaway_entry_id=""
pass "authenticated delete removes the row (204), follow-up GET is 404"

echo "ALL CHECKS PASSED"
