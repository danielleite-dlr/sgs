# Contexto do build: a raiz do monorepo (o preset de marca vive em packages/shared).
# ─── Base ─────────────────────────────────────────────────────────────────────
FROM node:22-alpine AS base
WORKDIR /app
RUN npm install -g pnpm@9

# ─── Dependencies ─────────────────────────────────────────────────────────────
FROM base AS deps
COPY apps/site/package.json ./
RUN pnpm install --no-frozen-lockfile

# ─── Development ──────────────────────────────────────────────────────────────
FROM base AS development
COPY --from=deps /app/node_modules ./node_modules
COPY apps/site/ ./
COPY packages/shared/tailwind-preset.ts /packages/shared/tailwind-preset.ts
EXPOSE 5174
CMD ["pnpm", "dev", "--host", "0.0.0.0"]

# ─── Build ────────────────────────────────────────────────────────────────────
# O preset de marca vive em packages/shared, fora desta pasta: o contexto do
# build é a raiz do monorepo (ver docker-compose.staging.yml).
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY apps/site/ ./
COPY packages/shared/tailwind-preset.ts /packages/shared/tailwind-preset.ts
RUN pnpm build

# ─── Production (nginx) ───────────────────────────────────────────────────────
FROM nginx:alpine AS production
COPY --from=build /app/dist /usr/share/nginx/html
COPY apps/site/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
