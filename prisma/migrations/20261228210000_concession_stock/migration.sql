ALTER TABLE "ConcessionItem" ADD COLUMN "stockLimit" INTEGER CHECK ("stockLimit" >= 0);
CREATE TABLE "ConcessionReservation" (
  "bookingId" UUID NOT NULL,
  "concessionItemId" UUID NOT NULL,
  "quantity" INTEGER NOT NULL CHECK ("quantity" > 0),
  "status" VARCHAR(16) NOT NULL DEFAULT 'HELD' CHECK ("status" IN ('HELD', 'SOLD', 'RELEASED')),
  CONSTRAINT "ConcessionReservation_pkey" PRIMARY KEY ("bookingId", "concessionItemId")
);
CREATE INDEX "ConcessionReservation_concessionItemId_status_idx" ON "ConcessionReservation"("concessionItemId", "status");
ALTER TABLE "ConcessionReservation" ADD CONSTRAINT "ConcessionReservation_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ConcessionReservation" ADD CONSTRAINT "ConcessionReservation_concessionItemId_fkey" FOREIGN KEY ("concessionItemId") REFERENCES "ConcessionItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
