-- CreateEnum
CREATE TYPE "ShowtimeStatus" AS ENUM ('SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ScreeningSeatState" AS ENUM ('AVAILABLE', 'HELD', 'SOLD', 'BLOCKED');

-- CreateTable
CREATE TABLE "Showtime" (
    "id" UUID NOT NULL,
    "movieId" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "screenId" UUID NOT NULL,
    "layoutVersionId" UUID NOT NULL,
    "startsAt" TIMESTAMPTZ(6) NOT NULL,
    "endsAt" TIMESTAMPTZ(6) NOT NULL,
    "bufferBeforeMinutes" INTEGER NOT NULL DEFAULT 15,
    "bufferAfterMinutes" INTEGER NOT NULL DEFAULT 15,
    "status" "ShowtimeStatus" NOT NULL DEFAULT 'SCHEDULED',
    "cancellationReason" TEXT,
    "cancelledAt" TIMESTAMPTZ(6),
    "createdById" UUID,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "Showtime_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShowtimePrice" (
    "id" UUID NOT NULL,
    "showtimeId" UUID NOT NULL,
    "seatCategory" "SeatCategory" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'NGN',
    "isOverride" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ShowtimePrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DefaultPrice" (
    "id" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "seatCategory" "SeatCategory" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'NGN',
    "effectiveFrom" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" TIMESTAMPTZ(6),
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "DefaultPrice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ScreeningSeat" (
    "id" UUID NOT NULL,
    "showtimeId" UUID NOT NULL,
    "seatId" UUID NOT NULL,
    "layoutVersionId" UUID NOT NULL,
    "state" "ScreeningSeatState" NOT NULL DEFAULT 'AVAILABLE',
    "activeHoldId" UUID,
    "soldAt" TIMESTAMPTZ(6),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ScreeningSeat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Showtime_locationId_startsAt_status_idx" ON "Showtime"("locationId", "startsAt", "status");

-- CreateIndex
CREATE INDEX "Showtime_screenId_startsAt_idx" ON "Showtime"("screenId", "startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "ShowtimePrice_showtimeId_seatCategory_key" ON "ShowtimePrice"("showtimeId", "seatCategory");

-- CreateIndex
CREATE INDEX "DefaultPrice_locationId_seatCategory_effectiveFrom_idx" ON "DefaultPrice"("locationId", "seatCategory", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "DefaultPrice_locationId_seatCategory_effectiveFrom_key" ON "DefaultPrice"("locationId", "seatCategory", "effectiveFrom");

-- CreateIndex
CREATE INDEX "ScreeningSeat_showtimeId_state_idx" ON "ScreeningSeat"("showtimeId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "ScreeningSeat_showtimeId_seatId_key" ON "ScreeningSeat"("showtimeId", "seatId");

-- AddForeignKey
ALTER TABLE "PromotionShowtime" ADD CONSTRAINT "PromotionShowtime_showtimeId_fkey" FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Showtime" ADD CONSTRAINT "Showtime_movieId_fkey" FOREIGN KEY ("movieId") REFERENCES "Movie"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Showtime" ADD CONSTRAINT "Showtime_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Showtime" ADD CONSTRAINT "Showtime_screenId_fkey" FOREIGN KEY ("screenId") REFERENCES "Screen"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Showtime" ADD CONSTRAINT "Showtime_layoutVersionId_fkey" FOREIGN KEY ("layoutVersionId") REFERENCES "SeatLayoutVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Showtime" ADD CONSTRAINT "Showtime_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShowtimePrice" ADD CONSTRAINT "ShowtimePrice_showtimeId_fkey" FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DefaultPrice" ADD CONSTRAINT "DefaultPrice_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScreeningSeat" ADD CONSTRAINT "ScreeningSeat_showtimeId_fkey" FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScreeningSeat" ADD CONSTRAINT "ScreeningSeat_seatId_fkey" FOREIGN KEY ("seatId") REFERENCES "Seat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ScreeningSeat" ADD CONSTRAINT "ScreeningSeat_layoutVersionId_fkey" FOREIGN KEY ("layoutVersionId") REFERENCES "SeatLayoutVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "Showtime" ADD CONSTRAINT "showtime_time_window" CHECK ("endsAt" > "startsAt");

ALTER TABLE "Showtime" ADD CONSTRAINT "showtime_buffers_nonnegative" CHECK ("bufferBeforeMinutes" >= 0 AND "bufferAfterMinutes" >= 0);

ALTER TABLE "Showtime" ADD CONSTRAINT "showtime_no_overlap" EXCLUDE USING gist (
    "screenId" WITH =,
    tsrange(
        "startsAt" AT TIME ZONE 'UTC' - ("bufferBeforeMinutes" * INTERVAL '1 minute'),
        "endsAt" AT TIME ZONE 'UTC' + ("bufferAfterMinutes" * INTERVAL '1 minute'),
        '[)'
    ) WITH &&
) WHERE ("status" <> 'CANCELLED');

ALTER TABLE "ShowtimePrice" ADD CONSTRAINT "showtime_price_amount_nonnegative" CHECK ("amountMinor" >= 0);

ALTER TABLE "DefaultPrice" ADD CONSTRAINT "default_price_amount_nonnegative" CHECK ("amountMinor" >= 0);
