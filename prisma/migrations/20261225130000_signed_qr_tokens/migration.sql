ALTER TABLE "Ticket" ADD COLUMN "tokenNonce" VARCHAR(32);
CREATE UNIQUE INDEX "Ticket_tokenNonce_key" ON "Ticket"("tokenNonce");
