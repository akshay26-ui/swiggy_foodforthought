# syntax=docker/dockerfile:1

# Build from monorepo root: docker build -t campuspulse-api .
FROM node:22-alpine AS builder
WORKDIR /app

# Copy workspace manifests first for layer caching
COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN npm ci

# Copy shared and api source files
COPY tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

# Build shared contracts, fail production build if SIMULATED label audit fails,
# then compile the API (including dist/db/migrate.js).
RUN npm run build --workspace=@campuspulse/shared \
  && npm run test:simulated --workspace=@campuspulse/api \
  && npm run build --workspace=@campuspulse/api

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN npm ci --omit=dev && npm cache clean --force

# Copy compiled output and Drizzle SQL migrations needed at container start
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/src/db/migrations ./apps/api/src/db/migrations

USER node
WORKDIR /app/apps/api

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-4000}/health/db" || exit 1

# Run Drizzle migrations against DATABASE_URL on start, then boot the API server.
CMD ["sh", "-c", "node dist/db/migrate.js && node dist/index.js"]
