# syntax=docker/dockerfile:1
# Build off the production VPS where possible. Runtime images deliberately retain
# workspace dependencies for reliable pnpm/Medusa resolution; optimize after validation.
# Current maintained Java 11 runtime for the vendor fiscal SDK's secp256k1 support.
FROM eclipse-temurin:11-jre-jammy AS fiscal-java
FROM node:22-bookworm-slim AS workspace
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN npm install --global pnpm@10.28.2
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY patches ./patches
COPY packages ./packages
COPY apps ./apps
COPY tools ./tools
RUN pnpm install --frozen-lockfile
ENV NEXT_TELEMETRY_DISABLED=1

FROM workspace AS backend-build
# Non-secret compile placeholders only. Real runtime configuration is never baked in.
RUN NODE_ENV=production DATABASE_URL=postgres://build:build@127.0.0.1:5432/build \
    STORE_CORS=https://store.invalid ADMIN_CORS=https://admin.invalid \
    AUTH_CORS=https://store.invalid,https://admin.invalid \
    JWT_SECRET=compile-placeholder-not-a-runtime-secret \
    COOKIE_SECRET=compile-placeholder-not-a-runtime-secret \
    MEDIA_STORAGE=s3 S3_FILE_URL=https://media.invalid S3_BUCKET=compile-only \
    S3_REGION=us-east-1 S3_ACCESS_KEY_ID=compile-only S3_SECRET_ACCESS_KEY=compile-only \
    pnpm --filter @bubbles/backend build

FROM backend-build AS backend
COPY --from=fiscal-java /opt/java/openjdk /opt/java/openjdk
# PKIX verification of public ZATCA production certificate chains. No private keys on disk.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app/apps/backend/.medusa/server
RUN mkdir -p /app/apps/backend/.medusa/server/static /app/apps/backend/.medusa/server/private-uploads && chown -R node:node /app
USER node
EXPOSE 9000
CMD ["node", "/app/apps/backend/node_modules/@medusajs/cli/cli.js", "start", "--host", "0.0.0.0", "--port", "9000"]

FROM workspace AS storefront-build
# /media rewrite resolves through container DNS; never a browser-facing localhost URL.
RUN MEDUSA_BACKEND_URL=http://backend:9000 pnpm --filter @bubbles/storefront build
FROM storefront-build AS storefront
ENV NODE_ENV=production
ENV MEDUSA_BACKEND_URL=http://backend:9000
WORKDIR /app/apps/storefront
RUN chown -R node:node /app
USER node
EXPOSE 3000
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0", "--port", "3000"]

FROM workspace AS dashboard-build
RUN MEDUSA_BACKEND_URL=http://backend:9000 pnpm --filter @bubbles/dashboard build
FROM dashboard-build AS dashboard
ENV NODE_ENV=production
ENV MEDUSA_BACKEND_URL=http://backend:9000
WORKDIR /app/apps/dashboard
RUN chown -R node:node /app
USER node
EXPOSE 3001
CMD ["node", "node_modules/next/dist/bin/next", "start", "--hostname", "0.0.0.0", "--port", "3001"]
