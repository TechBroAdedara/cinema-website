ALTER TABLE "Booking" ADD COLUMN "cartId" UUID;
CREATE UNIQUE INDEX "Booking_cartId_key" ON "Booking"("cartId");
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "Cart"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "BookingLine" (
  "id" UUID NOT NULL,
  "bookingId" UUID NOT NULL,
  "concessionId" UUID,
  "kind" VARCHAR(16) NOT NULL CHECK ("kind" IN ('TICKET', 'CONCESSION')),
  "name" VARCHAR(160) NOT NULL,
  "quantity" INTEGER NOT NULL CHECK ("quantity" > 0),
  "unitAmountMinor" INTEGER NOT NULL CHECK ("unitAmountMinor" >= 0),
  "totalMinor" INTEGER NOT NULL CHECK ("totalMinor" >= 0),
  "currency" VARCHAR(3) NOT NULL,
  CONSTRAINT "BookingLine_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BookingLine_bookingId_idx" ON "BookingLine"("bookingId");
ALTER TABLE "BookingLine" ADD CONSTRAINT "BookingLine_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "BookingLine" ADD CONSTRAINT "BookingLine_concessionId_fkey" FOREIGN KEY ("concessionId") REFERENCES "ConcessionItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ConcessionPickup" (
  "id" UUID NOT NULL,
  "bookingId" UUID NOT NULL,
  "reference" VARCHAR(32) NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING', 'COLLECTED', 'CANCELLED')),
  "collectedAt" TIMESTAMPTZ(6),
  CONSTRAINT "ConcessionPickup_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ConcessionPickup_bookingId_key" ON "ConcessionPickup"("bookingId");
CREATE UNIQUE INDEX "ConcessionPickup_reference_key" ON "ConcessionPickup"("reference");
ALTER TABLE "ConcessionPickup" ADD CONSTRAINT "ConcessionPickup_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
