# CareShift

## What This Is

CareShift is an installable web app (PWA) for two parents sharing one household to
track their German *Kinderkrankentage* — the paid days off work each parent may take
per child per year to care for a sick child. Parents log each sick day (child, which
parent, dates, doctor's-note status, insurance-submission status) under one shared
login and see, at a glance, how many days each parent has used and has left per child.

## Core Value

At any moment, each parent can see how many Kinderkrankentage they have left — per
child and against their overall per-parent cap — so they never unknowingly exceed the
entitlement and can decide which parent claims a given sick day.

## Requirements

### Validated

- ✓ Combined overview screen: per child, per parent, days used vs. remaining — Phase 3
- ✓ Enforce/display the 15-days-per-child-per-parent limit (display + warn, never block) — Phase 3
- ✓ Track a configurable per-parent overall cap across all children (default 35), stored per calendar year — Phase 3
- ✓ Alert when a parent approaches the 15-day limit for a child — Phase 3
- ✓ Alert when a parent approaches the per-parent overall cap — Phase 3
- ✓ Reminder when a logged sick day has no doctor's note or is not yet submitted — Phase 3 (needs-attention list)
- ✓ Annual reset — counts are scoped to a calendar year (no destructive reset) — Phase 3

### Active

- [ ] Two parents share a single login and see the same data
- [ ] Log a sick day: child, which parent, start/end date
- [ ] Track doctor's-note (Kinderkrankenschein) status per sick day
- [ ] Track insurance/employer submission status per sick day
- [ ] Each logged day counts as one day (no working-day or holiday calculation)
- [ ] Backfill sick days already taken earlier in the current year
- [ ] Manage children (add/edit/remove; optional birthdate)
- [ ] Installable on a phone home screen and usable offline for viewing
- [ ] Quick-log: two-tap sick-day entry from the home screen, defaults to today
- [ ] Export / summary: per-child list of claimed days + paperwork status

### Out of Scope

- Native iOS/Android app — a polished PWA is enough for a two-person household;
  Capacitor remains an escape hatch if App Store presence is wanted later
- Working-day / weekend / public-holiday math — user chose to count every logged day
- Automatic public-holiday exclusion by Bundesland — not worth the complexity now
- Separate accounts / per-user auth / co-parents across two households — single
  shared login only
- Additional caregivers (grandparents, nanny) — only the two parents are counted
- Day transfers between parents (with employer consent) — real in German law but a
  rare edge case; defer
- Half-day logging — user did not need it
- Integration with employer HR or Krankenkasse systems — manual status flags only
- Fairness/"whose turn" balancing — this is quota tracking, not load balancing
- Automatic age-12 aging-out (excluding days after the 12th birthday, notices) —
  deferred to v2; v1 only stores an optional birthdate
- Offline writes / mutation queue / sync engine — v1 is offline-for-viewing only;
  writes require connectivity
- Web push notifications — v1 alerts are in-app "needs attention" state only

## Context

- **Domain:** German *Kinderkrankentage* (§45 SGB V). Each parent is generally
  entitled to 15 working days off per child per year (as of the 2024 change, up from
  10), capped per parent at 35 days across all children; single parents get 30 per
  child / 70 total. Eligibility applies while the child is under 12. The day count and
  cap have changed repeatedly in recent years (COVID-era temporary increases), so
  these numbers must be easy to configure rather than hard-coded.
- A paid claim normally requires a doctor's certificate (Kinderkrankenschein) and is
  filed with the Krankenkasse / employer — hence the two status flags per entry.
- **Users:** the two parents in one household. They are fine sharing one login. Both
  may use their own phones, so data lives server-side and syncs.
- **Prior work:** none — greenfield.

## Constraints

- **Platform**: Installable PWA (works on any phone, no app store) — user preference;
  build with a SPA framework and a clean API layer so a Capacitor wrapper stays cheap
  if wanted later. Keep it a pure static SPA (no SSR), call the backend over absolute
  HTTPS URLs from env vars, isolate browser-only APIs behind a `platform/` module.
- **Data residency**: Kids' sick-day data is GDPR Art. 9 special-category data —
  backend must be EU-hosted. Chosen: self-hosted PocketBase on the user's existing
  Hetzner VPS (EU-owned infra, no third-party BaaS company in the data path).
- **Data**: Shared server-side data behind one account so both phones stay in sync.
- **Scope**: Single household, two parents — no multi-tenant or per-user auth needs
  beyond one shared login.
- **Legal numbers**: Day limits and per-parent cap must be configurable **and stored
  per calendar year** (the 15/35 rule is temporary and reverts to 10/25 in 2027);
  the app does not give legal advice.
- **Dates**: Store dates as dates, never timestamps. Derive all quota counts on read.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| PWA, not native | Two-person quota tracker doesn't need App Store; Capacitor is a later escape hatch | — Pending |
| One shared login, no per-user auth | Both parents are fine sharing; removes all account-management complexity | — Pending |
| Count every logged day as one (no working-day math) | User explicitly chose simplicity over legal precision | — Pending |
| Ignore public holidays | Not worth per-Bundesland complexity for this household | — Pending |
| Configurable limits (15/child, 35/parent), stored per year | German rules change frequently; 15/35 reverts to 10/25 in 2027 | — Pending |
| Track doctor's-note + submission status per illness episode | One Muster 21 covers a whole episode; per-day would be needless clicking | — Pending |
| Backend: self-hosted PocketBase on existing Hetzner VPS (superseded Appwrite Cloud) | Appwrite Cloud rejected 2026-08-28: Appwrite Inc. is US-incorporated (Delaware) — data would be Frankfurt-hosted but the company is subject to the US CLOUD Act, same as Supabase/AWS/GCP. Self-hosting removes any third-party company from the jurisdiction question entirely. PocketBase (single Go binary + embedded SQLite) chosen over self-hosted Appwrite because the VPS is the smallest Hetzner tier and already runs Foundry VTT — Appwrite's multi-container Docker stack (MariaDB, Redis, etc., 4GB+ RAM recommended) risks resource contention; PocketBase's minimal footprint does not. | Decided |
| Frontend: React 19 + Vite + vite-plugin-pwa + TanStack Query | Standard 2026 PWA stack; framework-portable data layer for later Capacitor | — Pending |
| Warn but don't block on over-limit entries | Backfill and legal edge cases need to be recordable | — Pending |
| Sick day entered as a date range (episode) | Matches real illness; days derived from the range | — Pending |
| Shared account has one recovery email | Only viable reset path for a no-personal-identity shared login | — Pending |
| Phase 1 dev proceeds local-first against a local PocketBase instance; VPS deploy (Traefik/Podman/DNS) and the public frontend publish deferred to a follow-up plan | Hetzner VPS DNS record and non-interactive SSH were not set up yet at Phase 1 kickoff, and blocked all coding work behind infra provisioning. PocketBase's single-binary nature makes local dev fully viable for schema/auth/UI work; the real Traefik/Podman/public-HTTPS/cross-device proof is real work that still must happen before Phase 1 can be verified done, since the ROADMAP goal requires two real phones over the public internet. | Decided |
| Frontend served from PocketBase `pb_public/` on the same Hetzner VPS — supersedes Cloudflare Pages (2026-09-08) | Self-hosting the backend removed the original reason for a separate static host. Serving the SPA from the same origin as the API means browser CORS disappears entirely (no `--origins` list to maintain; the T-01-04 CORS threat closes by elimination), no third-party US company (Cloudflare Inc.) sits in front of the app — consistent with the reason Appwrite Cloud was rejected — and there is one fewer service to operate. The lost Cloudflare Pages conveniences (global CDN, push-to-deploy) are immaterial for two users in Germany hitting a German VPS; deploy becomes a short GitHub Action that ships `dist/` into `pb_public/`. Cloudflare's proxy must never front the PocketBase API — that would TLS-terminate GDPR Art. 9 data at a US edge. | Decided |
| Per-parent overall cap counts a distinct calendar date once, even when two children are both sick on that same date — not once per child per date | Phase 3's engine (`usedDaysForParent`) was built on a "distinct-date union across children" reading of QUOTA-02; flagged as an assumption needing explicit household confirmation (03-01/03-RESEARCH A1) rather than assumed silently. Confirmed by the household during Phase 3 UAT (2026-09-13). | Decided |
| Three-tier quota-state escalation: plain "near" text, a filled "at limit" pill, a filled "+N over" pill — never a red/green pass-fail badge | Keeps the grid informational rather than alarming; matches D-11's warn-don't-block product stance and the no-blame-framing prohibition (confirmed no violation in Phase 3 UAT). | Decided |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-09-13 after Phase 3 (Quota Overview, Limits & Alerts)*
