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

### Run everything with Docker Compose

```powershell
docker compose up --build -d
docker compose ps
```

Open the website at http://localhost:4001 and the API documentation at http://localhost:4000/api/docs. Compose runs migrations and seeds the development database when it has no movies. Existing databases are left unseeded.

### Develop with Compose Watch

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml build initialize
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --watch
```

The API, website, and initializer share the development image. It skips production application builds and builds shared packages once during image creation. Shared source changes restart the application containers and rebuild packages when their contents change. Changes to dependencies, Prisma files, and build configuration rebuild the images. Database volumes remain in place. Stop with Ctrl+C, then run `docker compose down` if you want to remove the containers.

Run the command from the repository root. The development overlay must be used with the base Compose file. After adding a Prisma migration, apply it to the local database once the API container has rebuilt:

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml exec api pnpm db:deploy
```

Keep the Watch command running while editing. If you change the Compose files or environment variables, stop Watch and start it again with `--build`.

Run the API test suite in an isolated test database with `docker compose --profile test run --rm test`. Stop the stack with `docker compose down`. This keeps database volumes.

### Public payment callback for local testing

Expose the web port 4001 and API port 4000 with your tunnels. Set these values in the local `.env` using your actual public origins.

```dotenv
APP_URL=https://YOUR-WEB-TUNNEL
API_URL=https://YOUR-API-TUNNEL
NEXT_PUBLIC_API_URL=https://YOUR-API-TUNNEL/api/v1
```

Rebuild with `docker compose up --build -d` after changing the public API URL. Paystack receives `APP_URL/payment/return?booking=BOOKING_REFERENCE` during initialization and adds its payment reference on return. Paystack webhooks are accepted at `POST /api/v1/webhooks/paystack` (signature verified, provider re-verified, deduped by event key) and the reconciliation worker remains as a fallback. Set `PAYSTACK_WEBHOOK_SECRET` when using Paystack's newer webhook signing secret; legacy `x-paystack-signature` + `PAYSTACK_SECRET_KEY` is also supported. Set `TICKET_QR_SECRET` for signed ticket QR tokens.

Use Paystack test credentials for local payment testing. Keep the same web tunnel open throughout the checkout and return.

### Run without application containers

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
# Cart checkout

Review a saved cart at `/cart?step=review` to create a booking and continue to payment. Ticket capacity is held for ten minutes after booking creation. Payment confirmation issues tickets and a concession pickup reference in the same transaction. Confirmation emails include the concession quantities and pickup reference when email delivery is configured.

Concessions support an optional stock limit per item. The limit covers held and sold units from cart bookings. Increase it to restock, or leave it blank for unlimited availability. Cancelled and expired bookings release their holds. Staff pickup management remains future work.

The opt-in checkout integration test uses a migrated PostgreSQL database. Set `PHASE3_DATABASE_URL` to a disposable database with an active location and at least one movie, then run `apps/api/test/cart-checkout.integration.spec.ts` with the API Jest configuration. The test creates and removes its own fixtures.
