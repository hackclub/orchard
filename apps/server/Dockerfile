# syntax=docker/dockerfile:1
# Build this Dockerfile from the project root directory, not from apps/server/
# Example: docker build -f apps/server/Dockerfile -t server .
# The build context must be the root to access pnpm-workspace.yaml and other root files
#
# Requires BuildKit (default on Docker 23+ / Docker Desktop). If your `docker build`
# fails to parse `--mount=type=cache`, run with `DOCKER_BUILDKIT=1 docker build ...`
# or install buildx.

# orchardctl, the host commands. Built here rather than shipped as shell so it
# can grow: one binary, one command registry, and no yq gymnastics for the
# values file. Both architectures, because the host picks the one that matches
# it out of the image.
FROM golang:1.26-bookworm@sha256:dc40a13b61304647ed7e5d581d246b86413dfc29d63c6d018310feb93cd98fc0 AS hostctl
WORKDIR /src
COPY apps/server/hostctl/go.mod apps/server/hostctl/go.sum ./
RUN go mod download
COPY apps/server/hostctl ./
ARG VERSION=""
ARG REQUIRE_SIGNED=false
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w -X github.com/hackclub/orchard/orchardctl/internal/release.Version=${VERSION}" -o /out/orchardctl-linux-amd64 . \
 && CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -trimpath -ldflags="-s -w -X github.com/hackclub/orchard/orchardctl/internal/release.Version=${VERSION}" -o /out/orchardctl-linux-arm64 .

# The only step that sees the signing key, and it runs nothing but the signer.
COPY apps/server/hostbin/orchard-sync-commands /out/
RUN go build -o /usr/local/bin/signhostbin ./cmd/signhostbin
RUN --mount=type=secret,id=hostctl_signing_key,required=false \
    signhostbin -dir /out -version "${VERSION}" -key /run/secrets/hostctl_signing_key -require="${REQUIRE_SIGNED}"

FROM node:24.23.0-alpine AS base

RUN apk add --no-cache openssl ca-certificates

RUN corepack enable && corepack prepare pnpm@11.11.0 --activate

FROM base AS deps
WORKDIR /app

# Copy only package files first for better layer caching
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/server/package.json ./apps/server/

# Use BuildKit cache mount for pnpm store to speed up rebuilds
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    --mount=type=cache,id=pnpm-metadata,target=/root/.cache/pnpm \
    pnpm install --frozen-lockfile

FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/server/node_modules ./apps/server/node_modules

# Copy source files
COPY apps/server ./apps/server
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./

WORKDIR /app/apps/server
RUN pnpm prisma:generate
RUN pnpm build

FROM base AS prod-deps
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/server/package.json ./apps/server/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    --mount=type=cache,id=pnpm-metadata,target=/root/.cache/pnpm \
    pnpm install --frozen-lockfile --prod --filter server

FROM prod-deps AS runner
LABEL org.opencontainers.image.source="https://github.com/hackclub/orchard"

ENV NODE_ENV=production
ENV NO_PROXY=localhost,127.0.0.1
ENV no_proxy=localhost,127.0.0.1
ENV CHECKPOINT_DISABLE=1

COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/apps/server/prisma ./apps/server/prisma
COPY packages/contracts/openapi.json packages/contracts/agent-spec.json ./packages/contracts/

WORKDIR /app/apps/server
RUN node_modules/.bin/prisma generate && node_modules/.bin/prisma version > /dev/null

# Host commands for self-hosted installs. They live in the image so that
# `orchardctl update` can refresh them from whatever release it just deployed,
# instead of drifting until someone re-runs the installer. Kept under
# apps/server so a change to them counts as a server change: release-please
# only cuts releases per package, and images only publish on a release, so
# anywhere else they would never reach a published image.
COPY apps/server/hostbin /app/hostbin
COPY --from=hostctl /out/orchardctl-linux-amd64 /out/orchardctl-linux-arm64 /out/hostbin.* /app/hostbin/
COPY LICENSE apps/server/THIRD_PARTY_NOTICES.txt /app/

COPY apps/server/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
              /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
              /usr/local/bin/pnpm /usr/local/bin/pnpx /usr/local/bin/yarn /usr/local/bin/yarnpkg \
              /root/.cache/node /root/.local/share/pnpm

EXPOSE 3001

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

