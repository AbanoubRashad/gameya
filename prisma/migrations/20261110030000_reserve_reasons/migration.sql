-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ReserveReason" ADD VALUE 'LATE_FEE';
ALTER TYPE "ReserveReason" ADD VALUE 'DISCOUNT_SUBSIDY';

-- AlterTable
ALTER TABLE "ReserveEntry" ADD COLUMN     "payoutId" TEXT;

-- CreateIndex
CREATE INDEX "ReserveEntry_circleId_at_idx" ON "ReserveEntry"("circleId", "at");

-- CreateIndex
CREATE UNIQUE INDEX "ReserveEntry_payoutId_reason_key" ON "ReserveEntry"("payoutId", "reason");

