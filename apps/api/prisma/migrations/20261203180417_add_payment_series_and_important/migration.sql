-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "important" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "seriesId" TEXT;

-- CreateIndex
CREATE INDEX "Payment_seriesId_idx" ON "Payment"("seriesId");
