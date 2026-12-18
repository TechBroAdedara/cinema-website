# Heritage Cinema Platform

Production-oriented cinema management and online ticketing platform. The supplied `Heritage_Cinema_Development_Specification.docx` is the source of truth.

## Current status

Phase 1 foundation is being implemented. Only features recorded as checked in [docs/IMPLEMENTATION_CHECKLIST.md](docs/IMPLEMENTATION_CHECKLIST.md) are complete.

Planning and design documents:

- [Technical execution plan](docs/implementation-plan.md)
- [Database design](docs/database-design.md)
- [Decision log](docs/decision-log.md)
- [Implementation checklist](docs/IMPLEMENTATION_CHECKLIST.md)

## Prerequisites

- Node.js 22+
- Corepack enabled (`corepack enable`)
- Docker Desktop with Compose

## Local setup

```powershell
corepack pnpm install
corepack pnpm db:generate
docker compose up -d
corepack pnpm db:migrate
corepack pnpm db:seed
corepack pnpm build:packages
corepack pnpm dev
```

The API runs on `http://localhost:4000`, OpenAPI docs on `http://localhost:4000/api/docs`, and the web app on `http://localhost:3000`.

Copy `.env.example` to `.env` and replace every placeholder before using non-development environments. Never commit real credentials.

## Verification

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
```

Integration tests require PostgreSQL and Redis from Docker Compose. `docker/postgres/init/01-create-test-db.sql` creates the `cinema_test` database on first volume initialization. The test suite loads `.env.test`.

## Architecture

The platform is a pnpm workspace containing:

- `apps/api` — NestJS modular monolith with versioned REST API
- `apps/web` — Next.js public website and administration client
- `packages/validation` — shared Zod schemas
- `packages/shared-types` — shared TypeScript contracts
- `packages/ui` — shared design system components and tokens
- `packages/database` — generated Prisma client and singleton

PostgreSQL is the authoritative source for booking, payment, and seat inventory state. Redis accelerates locks and background work but is never authoritative.
