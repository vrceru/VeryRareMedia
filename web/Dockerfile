# Multi-stage build producing a minimal runtime image via Next's
# `output: "standalone"` trace (see next.config.ts). Node 20+ is required
# (Next.js 16 minimum).

FROM node:20-alpine AS deps
WORKDIR /app
# Needed for some native npm dependencies on Alpine's musl libc.
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Only NEXT_PUBLIC_* values need to exist at build time; everything else
# (JELLYFIN_URL, SESSION_SECRET, etc.) is read from process.env at request
# time and is supplied to the container at `docker run`/compose time instead
# — the same built image can be promoted across environments.
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# /app/data is this app's writable data root (per-account wishlist data,
# auto-derived genre categorization — see src/lib/games/wishlist.ts and
# src/lib/games/genreOverrides.ts). Pre-create and chown it before switching
# to the non-root user, so the named volume mounted here in
# docker-compose.yml inherits this ownership on first start instead of being
# created root-owned and unwritable by nextjs. Individual subdirectories
# (wishlist/, genre-cache/) are created lazily at runtime by the app itself.
RUN mkdir -p /app/data && chown -R nextjs:nodejs /app/data

USER nextjs
EXPOSE 3000

# The session store, rate limiter, and Watch/Listen Together rooms are all
# in-memory (see HANDOFF.md) — this image must run as a single replica.
# Horizontal scaling would need those moved to a shared backend first.
CMD ["node", "server.js"]
