# syntax=docker/dockerfile:1
# Build from the project root: docker build -f apps/frontend/Dockerfile -t orchard-frontend .
# Requires BuildKit (default on Docker 23+ / Docker Desktop). Otherwise:
#   DOCKER_BUILDKIT=1 docker build -f apps/frontend/Dockerfile -t orchard-frontend .

FROM node:24.23.0-alpine AS base

RUN corepack enable && corepack prepare pnpm@11.11.0 --activate

FROM base AS deps
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/frontend/package.json ./apps/frontend/
# Cache the pnpm store across builds (massive speedup on dep changes).
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    --mount=type=cache,id=pnpm-metadata,target=/root/.cache/pnpm \
    pnpm install --frozen-lockfile

FROM base AS prod-deps
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/frontend/package.json ./apps/frontend/
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    --mount=type=cache,id=pnpm-metadata,target=/root/.cache/pnpm \
    pnpm install --frozen-lockfile --prod --filter frontend

FROM base AS builder
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/frontend/node_modules ./apps/frontend/node_modules
COPY . .

WORKDIR /app/apps/frontend
ENV NODE_OPTIONS=--max-old-space-size=4096
# Cache Vite's transform output between builds. Persists across CI runs via
# the registry-backed cache (Vite/Rollup re-uses .vite/deps and friends).
RUN --mount=type=cache,id=vite,target=/app/apps/frontend/node_modules/.vite \
    --mount=type=cache,id=svelte-kit,target=/app/apps/frontend/.svelte-kit \
    pnpm build

FROM base AS runner
LABEL org.opencontainers.image.source="https://github.com/hackclub/orchard"
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/apps/frontend/package.json ./apps/frontend/package.json
COPY --from=prod-deps /app/apps/frontend/node_modules ./apps/frontend/node_modules
COPY --from=builder /app/apps/frontend/build ./apps/frontend/build
COPY LICENSE ./LICENSE

RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
           /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
           /usr/local/bin/pnpm /usr/local/bin/pnpx /usr/local/bin/yarn /usr/local/bin/yarnpkg \
           /root/.cache/node /root/.local/share/pnpm

EXPOSE 3000

WORKDIR /app/apps/frontend/build
CMD ["node", "index.js"]

