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
COPY --from=builder /app/src/generated ./src/generated
COPY --from=builder /app/public ./public
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/tsconfig.json ./tsconfig.json

EXPOSE 3000

# Step 2 will insert `npm run db:seed` between migrate deploy and start.
CMD ["sh", "-c", "npx prisma migrate deploy && npm run seed:placeholder && npm run start"]
