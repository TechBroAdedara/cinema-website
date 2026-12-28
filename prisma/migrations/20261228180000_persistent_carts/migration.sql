CREATE TABLE "Cart" (
  "id" UUID NOT NULL,
  "userId" UUID,
  "guestTokenHash" VARCHAR(64),
  "showtimeId" UUID NOT NULL,
  "quantity" INTEGER NOT NULL CHECK ("quantity" BETWEEN 1 AND 10),
  "promotionCode" VARCHAR(32),
  "version" INTEGER NOT NULL DEFAULT 1,
  "expiresAt" TIMESTAMPTZ(6) NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "Cart_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "CartItem" (
  "cartId" UUID NOT NULL,
  "concessionItemId" UUID NOT NULL,
  "quantity" INTEGER NOT NULL CHECK ("quantity" BETWEEN 1 AND 20),
  CONSTRAINT "CartItem_pkey" PRIMARY KEY ("cartId", "concessionItemId")
);
CREATE INDEX "Cart_userId_expiresAt_idx" ON "Cart"("userId", "expiresAt");
CREATE INDEX "Cart_expiresAt_idx" ON "Cart"("expiresAt");
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Cart" ADD CONSTRAINT "Cart_showtimeId_fkey" FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_cartId_fkey" FOREIGN KEY ("cartId") REFERENCES "Cart"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_concessionItemId_fkey" FOREIGN KEY ("concessionItemId") REFERENCES "ConcessionItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
