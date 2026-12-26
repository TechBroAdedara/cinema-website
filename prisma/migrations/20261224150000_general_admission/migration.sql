ALTER TABLE "Booking" ALTER COLUMN "holdId" DROP NOT NULL;
ALTER TABLE "Booking" ADD COLUMN "guestTokenHash" VARCHAR(64);
ALTER TABLE "Booking" ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;
UPDATE "Booking" b SET "quantity" = counts.n
FROM (SELECT "bookingId", COUNT(*)::int AS n FROM "BookingSeat" GROUP BY "bookingId") counts
WHERE b.id = counts."bookingId";
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_quantity_positive" CHECK ("quantity" > 0);

ALTER TABLE "Ticket" ALTER COLUMN "bookingSeatId" DROP NOT NULL;
ALTER TABLE "Ticket" ADD COLUMN "bookingId" UUID;
UPDATE "Ticket" t SET "bookingId" = s."bookingId" FROM "BookingSeat" s WHERE t."bookingSeatId" = s.id;
ALTER TABLE "Ticket" ALTER COLUMN "bookingId" SET NOT NULL;
ALTER TABLE "Ticket" ADD CONSTRAINT "Ticket_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Ticket_bookingId_idx" ON "Ticket"("bookingId");
