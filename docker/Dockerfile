FROM node:24-bookworm-slim

WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates && rm -rf /var/lib/apt/lists/*
RUN npm install --global pnpm@12.30.1
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/database/package.json ./packages/database/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/ui/package.json ./packages/ui/
COPY packages/validation/package.json ./packages/validation/
COPY prisma ./prisma
RUN --mount=type=cache,id=cinema-pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY apps ./apps
COPY packages ./packages
COPY docker ./docker
COPY tsconfig.base.json eslint.config.mjs ./
RUN pnpm db:generate && pnpm build:packages
RUN pnpm --filter @cinema/api build
ARG NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN pnpm --filter @cinema/web build

EXPOSE 4000 4001
