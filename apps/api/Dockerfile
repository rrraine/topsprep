# Production image for the NestJS backend (apps/api). Build context is the REPO ROOT, since the
# API depends on the @topsprep/db and @topsprep/types workspace packages:
#
#   docker build -f apps/api/Dockerfile -t topsprep-api .
#
# Normally built through infra/docker-compose.prod.yml — see
# docs/instructions/PRODUCTION-DEPLOYMENT.md. No secrets are baked in; every env var is injected
# at runtime.

# ---- base ---------------------------------------------------------------------------------------
FROM node:22-bookworm-slim AS base
# pnpm version comes from the root package.json "packageManager" field via Corepack.
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    CI=true \
    HUSKY=0
RUN corepack enable
WORKDIR /app

# ---- build --------------------------------------------------------------------------------------
# Full dev dependencies + Prisma generate + build of types → db → api. This stage is also the
# image the one-off `migrate` service runs, since `prisma migrate deploy` needs the Prisma CLI
# (a devDependency of packages/db).
FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile --filter "api..." --filter "@topsprep/db"
RUN pnpm turbo run build --filter=api

# Drop devDependencies for the runtime image (dist/ and the generated Prisma client stay put).
# --ignore-scripts: native deps (bcrypt) were already built above, and the root `prepare` script
# would otherwise call husky, a devDependency that's just been removed.
FROM build AS prune
RUN pnpm install --frozen-lockfile --prod --filter "api..." --ignore-scripts

# ---- runtime ------------------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prune --chown=node:node /app/node_modules ./node_modules
COPY --from=prune --chown=node:node /app/packages/types ./packages/types
COPY --from=prune --chown=node:node /app/packages/db ./packages/db
COPY --from=prune --chown=node:node /app/apps/api ./apps/api
USER node
WORKDIR /app/apps/api
EXPOSE 3333
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3333)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main"]
