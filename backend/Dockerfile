FROM node:24-alpine AS base
WORKDIR /app

FROM base AS build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run generate && npm run build

# Runs once before each deploy. Keeps the Prisma CLI out of the runtime image.
FROM build AS migrate
USER node
CMD ["npx", "prisma", "migrate", "deploy"]

FROM base AS production-deps
COPY package.json package-lock.json ./
# The Prisma CLI is an optional peer of @prisma/client, so --omit=dev alone would keep it.
RUN npm ci --omit=dev --omit=optional --no-audit --no-fund

# One image for both processes; the worker overrides the command.
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
RUN mkdir uploads && chown node:node uploads
USER node
CMD ["node", "dist/main.api.js"]
