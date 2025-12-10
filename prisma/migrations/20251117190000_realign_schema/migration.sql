-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('PLANNING', 'IN_PROGRESS', 'COMPLETE');

-- CreateEnum
CREATE TYPE "VendorPaymentStatus" AS ENUM ('PAID', 'DUE', 'SCHEDULED');

-- DropForeignKey
ALTER TABLE "renovation_item" DROP CONSTRAINT "renovation_item_expenseId_fkey";

-- DropForeignKey
ALTER TABLE "renovation_item" DROP CONSTRAINT "renovation_item_projectId_fkey";

-- DropForeignKey
ALTER TABLE "renovation_project" DROP CONSTRAINT "renovation_project_houseId_fkey";

-- AlterTable
ALTER TABLE "expense" ADD COLUMN     "projectId" TEXT;

-- AlterTable
ALTER TABLE "payment" ADD COLUMN     "recordedOn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "resident" DROP COLUMN "floorLabel",
ADD COLUMN     "floorId" TEXT NOT NULL,
ADD COLUMN     "houseId" TEXT NOT NULL;

-- DropTable
DROP TABLE "renovation_item";

-- DropTable
DROP TABLE "renovation_project";

-- CreateTable
CREATE TABLE "project" (
    "id" TEXT NOT NULL,
    "houseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" "ProjectStatus" NOT NULL DEFAULT 'PLANNING',
    "estimate" DECIMAL(12,2),
    "allocated" DECIMAL(12,2),
    "dueDate" TIMESTAMP(3),
    "attachments" TEXT[],
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "floor_balance_snapshot" (
    "id" TEXT NOT NULL,
    "floorId" TEXT NOT NULL,
    "balance" DECIMAL(12,2) NOT NULL,
    "note" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "floor_balance_snapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "vendor_payment" (
    "id" TEXT NOT NULL,
    "houseId" TEXT NOT NULL,
    "floorId" TEXT NOT NULL,
    "vendor" TEXT NOT NULL,
    "service" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "status" "VendorPaymentStatus" NOT NULL DEFAULT 'DUE',
    "method" TEXT NOT NULL,
    "reference" TEXT,
    "invoiceDate" TIMESTAMP(3) NOT NULL,
    "dueDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vendor_payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "expense_category_houseId_name_key" ON "expense_category"("houseId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "floor_houseId_label_key" ON "floor"("houseId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "resident_houseId_contact_key" ON "resident"("houseId", "contact");

-- AddForeignKey
ALTER TABLE "expense" ADD CONSTRAINT "expense_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project" ADD CONSTRAINT "project_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "house"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "floor_balance_snapshot" ADD CONSTRAINT "floor_balance_snapshot_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "floor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_payment" ADD CONSTRAINT "vendor_payment_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "house"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vendor_payment" ADD CONSTRAINT "vendor_payment_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "floor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident" ADD CONSTRAINT "resident_houseId_fkey" FOREIGN KEY ("houseId") REFERENCES "house"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident" ADD CONSTRAINT "resident_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "floor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

