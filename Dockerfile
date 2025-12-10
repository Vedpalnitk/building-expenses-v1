# syntax=docker/dockerfile:1

# ============ BASE ============
FROM node:20-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Minimal build deps for Next/Prisma on musl
RUN apk add --no-cache libc6-compat python3 make g++

# ============ DEPENDENCIES ============
FROM base AS deps
COPY package*.json ./
RUN npm ci && npm cache clean --force

# ============ BUILD ============
FROM deps AS builder
# Provide a build-time default for Prisma generate (overridable at build time)
ARG DATABASE_URL=postgresql://advtryn:advtryn@localhost:5432/postgres
ENV DATABASE_URL=${DATABASE_URL}
COPY . .
RUN npx prisma generate
RUN npm run build
# Drop dev deps to shrink runtime
RUN npm prune --omit=dev

# ============ RUNTIME ============
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=5003
ENV HOSTNAME=0.0.0.0

# Use non-root user bundled in node image
USER node

# Copy only what we need to run the standalone build
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma

EXPOSE 5003

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5003/ || exit 1

CMD ["node", "server.js"]
