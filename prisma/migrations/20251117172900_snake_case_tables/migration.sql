-- Rename tables to snake_case without dropping data
ALTER TABLE "House" RENAME TO "house";
ALTER TABLE "Floor" RENAME TO "floor";
ALTER TABLE "ExpenseCategory" RENAME TO "expense_category";
ALTER TABLE "Expense" RENAME TO "expense";
ALTER TABLE "ExpenseShare" RENAME TO "expense_share";
ALTER TABLE "Payment" RENAME TO "payment";
ALTER TABLE "RenovationProject" RENAME TO "renovation_project";
ALTER TABLE "RenovationItem" RENAME TO "renovation_item";
ALTER TABLE "LedgerEntry" RENAME TO "ledger_entry";
ALTER TABLE "User" RENAME TO "user";
ALTER TABLE "UserFloor" RENAME TO "user_floor";
ALTER TABLE "Resident" RENAME TO "resident";
