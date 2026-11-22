# JISMO Learning Platform - production image
#
# Rewritten for T-704 (2026-11-22); fixes KI-016 (the old deps stage installed
# production packages only, so the build had no TypeScript or Tailwind, and it
# copied a public/ folder that does not exist) and KI-019 (Node 20 is past its
# end of life; development uses Node 24).
#
# Targets:
#   runner (default)  the web app: Next.js standalone server, small image
#   tools             full source and packages, for migrations and the admin
#                     and import commands (docker compose run --rm tools ...)
# Guide: docs/DEPLOYMENT.md

# Stage 1: every package, including the build tools
FROM node:24-alpine AS deps
# Fallback for argon2 if no prebuilt binary matches this platform.
RUN apk add --no-cache libc6-compat python3 make g++
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Stage 2: build the app
FROM node:24-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && mkdir -p public

# Stage 3: migrations and command-line tools
FROM node:24-alpine AS tools
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 STORAGE_DIR=/data/storage
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
# Applies pending migrations and the reference data, then exits.
CMD ["npx", "tsx", "src/lib/db/migrate.ts"]

# Stage 4: the web app
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 STORAGE_DIR=/data/storage
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
# Question images live on a volume mounted here; the folder must exist and
# belong to the app user so a fresh volume gets the right owner.
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["node", "server.js"]
