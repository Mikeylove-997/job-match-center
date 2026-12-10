# ---- build stage: deps + prisma client + next build ----
FROM node:22-alpine AS builder
WORKDIR /app

# prisma.config.ts + schema must exist before npm ci so the
# postinstall script (`prisma generate`) can run.
COPY package.json package-lock.json ./
COPY prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npm run build

# ---- runtime stage ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# node_modules keeps devDependencies because the startup command
# runs `prisma migrate deploy` (the CLI is a devDependency).
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
# Full src: the startup seed (via tsx) imports src/lib/scoring.ts at runtime.
COPY --from=builder /app/src ./src
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json

EXPOSE 3000

# Seed is best-effort: a seed failure must never stop the app from
# starting (it would leave the container crash-looping). Migrate deploy
# stays a hard failure on purpose — a half-migrated schema must not serve.
# Seeds only when every table is empty (guard inside prisma/seed.ts).
CMD ["sh", "-c", "npx prisma migrate deploy && (npm run db:seed || echo 'Seed failed — starting app anyway; check the seed output above.') && npm run start"]
