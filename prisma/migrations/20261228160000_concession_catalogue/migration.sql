CREATE TYPE "ConcessionCategory" AS ENUM ('POPCORN', 'DRINK', 'SNACK', 'COMBO', 'OTHER');

CREATE TABLE "ConcessionItem" (
    "id" UUID NOT NULL,
    "locationId" UUID NOT NULL,
    "sku" VARCHAR(64) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "description" VARCHAR(1000),
    "imageUrl" VARCHAR(2048),
    "category" "ConcessionCategory" NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "ConcessionItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ConcessionItem_amountMinor_check" CHECK ("amountMinor" > 0)
);

CREATE UNIQUE INDEX "ConcessionItem_locationId_sku_key" ON "ConcessionItem"("locationId", "sku");
CREATE INDEX "ConcessionItem_locationId_isAvailable_category_idx" ON "ConcessionItem"("locationId", "isAvailable", "category");
ALTER TABLE "ConcessionItem" ADD CONSTRAINT "ConcessionItem_locationId_fkey"
    FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
