# Alpine-derived PocketBase server image, per pocketbase.io/docs/going-to-production/.
# Also builds the React SPA and bakes it into pb_public/, which PocketBase serves at `/`
# same-origin alongside its own /api and /_/ — see PROJECT.md 2026-09-08 (drop Cloudflare
# Pages).
#
# PB_VERSION is pinned to the release verified current at execution time
# (2026-10-30): https://github.com/pocketbase/pocketbase/releases/v0.40.6 — bumped from 0.40.1
# for Go 1.27.3 / golang.org/x/net security fixes flagged by hetzner-deployment's Trivy scan.
# Re-verify this pin before rebuilding if more than ~2 weeks have passed,
# per 01-RESEARCH.md's stated freshness window for PocketBase-specific facts.

# --- Frontend build ---
# VITE_PB_URL must be an absolute https:// URL at build time (src/platform/env.ts fails
# fast on anything else) — same-origin doesn't mean "unset", Vite inlines this literal
# value into the built JS. hetzner-deployment's CI dispatch never sees this repo's build
# step, so it's supplied here via build-args in .github/workflows/deploy.yml, not in a
# runtime env var on the deployed container.
FROM node:22-alpine AS frontend-build
ARG VITE_PB_URL
ENV VITE_PB_URL=${VITE_PB_URL}
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# --- PocketBase binary ---
FROM alpine:3.20 AS pb-build
ARG PB_VERSION=0.40.6

RUN apk add --no-cache unzip ca-certificates

ADD https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip /tmp/pb.zip
RUN unzip /tmp/pb.zip -d /pb/

# --- Runtime ---
FROM alpine:3.20
# alpine:3.20 can lag Alpine security fixes (e.g. musl CVE-2026-107891); upgrade on build.
RUN apk upgrade --no-cache && apk add --no-cache ca-certificates
WORKDIR /pb
COPY --from=pb-build /pb/pocketbase ./pocketbase
COPY ./pb_migrations ./pb_migrations
COPY --from=frontend-build /app/dist ./pb_public
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x ./pocketbase /usr/local/bin/docker-entrypoint.sh

EXPOSE 8090
# pb_data must be a persisted volume (see hetzner-deployment/compose/careshift.yml) —
# it holds every application row AND the applied-migrations ledger (Pitfall C).
VOLUME /pb/pb_data
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
