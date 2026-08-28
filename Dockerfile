# Alpine-derived PocketBase server image, per pocketbase.io/docs/going-to-production/.
#
# PB_VERSION is pinned to the release verified current at execution time
# (2026-08-28): https://github.com/pocketbase/pocketbase/releases/v0.40.1
# Re-verify this pin before rebuilding if more than ~2 weeks have passed,
# per 01-RESEARCH.md's stated freshness window for PocketBase-specific facts.
FROM alpine:3.20 AS build
ARG PB_VERSION=0.40.1

RUN apk add --no-cache unzip ca-certificates

ADD https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip /tmp/pb.zip
RUN unzip /tmp/pb.zip -d /pb/

FROM alpine:3.20
RUN apk add --no-cache ca-certificates
COPY --from=build /pb/pocketbase /pb/pocketbase
COPY ./pb_migrations /pb/pb_migrations

EXPOSE 8090
# pb_data must be a persisted volume (see deploy/careshift-pocketbase.container) —
# it holds every application row AND the applied-migrations ledger (Pitfall C).
CMD ["/pb/pocketbase", "serve", "--http=0.0.0.0:8090"]
