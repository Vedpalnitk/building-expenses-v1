-- AlterTable
ALTER TABLE "expense" RENAME CONSTRAINT "Expense_pkey" TO "expense_pkey";

-- AlterTable
ALTER TABLE "expense_category" RENAME CONSTRAINT "ExpenseCategory_pkey" TO "expense_category_pkey";

-- AlterTable
ALTER TABLE "expense_share" RENAME CONSTRAINT "ExpenseShare_pkey" TO "expense_share_pkey";

-- AlterTable
ALTER TABLE "floor" RENAME CONSTRAINT "Floor_pkey" TO "floor_pkey";

-- AlterTable
ALTER TABLE "house" RENAME CONSTRAINT "House_pkey" TO "house_pkey";

-- AlterTable
ALTER TABLE "ledger_entry" RENAME CONSTRAINT "LedgerEntry_pkey" TO "ledger_entry_pkey";

-- AlterTable
ALTER TABLE "payment" RENAME CONSTRAINT "Payment_pkey" TO "payment_pkey";

-- AlterTable
ALTER TABLE "renovation_item" RENAME CONSTRAINT "RenovationItem_pkey" TO "renovation_item_pkey";

-- AlterTable
ALTER TABLE "renovation_project" RENAME CONSTRAINT "RenovationProject_pkey" TO "renovation_project_pkey";

-- AlterTable
ALTER TABLE "resident" RENAME CONSTRAINT "Resident_pkey" TO "resident_pkey";

-- AlterTable
ALTER TABLE "user" RENAME CONSTRAINT "User_pkey" TO "user_pkey";

-- AlterTable
ALTER TABLE "user_floor" RENAME CONSTRAINT "UserFloor_pkey" TO "user_floor_pkey";

-- RenameForeignKey
ALTER TABLE "expense" RENAME CONSTRAINT "Expense_categoryId_fkey" TO "expense_categoryId_fkey";

-- RenameForeignKey
ALTER TABLE "expense" RENAME CONSTRAINT "Expense_houseId_fkey" TO "expense_houseId_fkey";

-- RenameForeignKey
ALTER TABLE "expense" RENAME CONSTRAINT "Expense_paidByFloorId_fkey" TO "expense_paidByFloorId_fkey";

-- RenameForeignKey
ALTER TABLE "expense_category" RENAME CONSTRAINT "ExpenseCategory_houseId_fkey" TO "expense_category_houseId_fkey";

-- RenameForeignKey
ALTER TABLE "expense_share" RENAME CONSTRAINT "ExpenseShare_expenseId_fkey" TO "expense_share_expenseId_fkey";

-- RenameForeignKey
ALTER TABLE "expense_share" RENAME CONSTRAINT "ExpenseShare_floorId_fkey" TO "expense_share_floorId_fkey";

-- RenameForeignKey
ALTER TABLE "floor" RENAME CONSTRAINT "Floor_houseId_fkey" TO "floor_houseId_fkey";

-- RenameForeignKey
ALTER TABLE "ledger_entry" RENAME CONSTRAINT "LedgerEntry_expenseId_fkey" TO "ledger_entry_expenseId_fkey";

-- RenameForeignKey
ALTER TABLE "ledger_entry" RENAME CONSTRAINT "LedgerEntry_houseId_fkey" TO "ledger_entry_houseId_fkey";

-- RenameForeignKey
ALTER TABLE "payment" RENAME CONSTRAINT "Payment_fromFloorId_fkey" TO "payment_fromFloorId_fkey";

-- RenameForeignKey
ALTER TABLE "payment" RENAME CONSTRAINT "Payment_houseId_fkey" TO "payment_houseId_fkey";

-- RenameForeignKey
ALTER TABLE "payment" RENAME CONSTRAINT "Payment_toFloorId_fkey" TO "payment_toFloorId_fkey";

-- RenameForeignKey
ALTER TABLE "renovation_item" RENAME CONSTRAINT "RenovationItem_expenseId_fkey" TO "renovation_item_expenseId_fkey";

-- RenameForeignKey
ALTER TABLE "renovation_item" RENAME CONSTRAINT "RenovationItem_projectId_fkey" TO "renovation_item_projectId_fkey";

-- RenameForeignKey
ALTER TABLE "renovation_project" RENAME CONSTRAINT "RenovationProject_houseId_fkey" TO "renovation_project_houseId_fkey";

-- RenameForeignKey
ALTER TABLE "user" RENAME CONSTRAINT "User_houseId_fkey" TO "user_houseId_fkey";

-- RenameForeignKey
ALTER TABLE "user_floor" RENAME CONSTRAINT "UserFloor_floorId_fkey" TO "user_floor_floorId_fkey";

-- RenameForeignKey
ALTER TABLE "user_floor" RENAME CONSTRAINT "UserFloor_userId_fkey" TO "user_floor_userId_fkey";

-- RenameIndex
ALTER INDEX "ExpenseShare_expenseId_floorId_key" RENAME TO "expense_share_expenseId_floorId_key";

-- RenameIndex
ALTER INDEX "RenovationItem_expenseId_key" RENAME TO "renovation_item_expenseId_key";

-- RenameIndex
ALTER INDEX "User_email_key" RENAME TO "user_email_key";

-- RenameIndex
ALTER INDEX "UserFloor_userId_floorId_key" RENAME TO "user_floor_userId_floorId_key";
