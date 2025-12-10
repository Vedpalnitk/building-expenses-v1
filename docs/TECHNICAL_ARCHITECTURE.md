# Technical Architecture

## Overview
- Single-tenant building expenses console built on Next.js 16 (App Router) with React 19 and Tailwind 4 utilities.
- Backend is implemented as Next.js route handlers under `src/app/api/*`, acting as a BFF over Prisma to a PostgreSQL database.
- Prisma client is emitted to `src/generated/prisma`, with a simple pooling helper (`src/lib/prisma.ts`) to avoid hot-reload leaks.
- Data and UI assume one “primary” house; if none exists, it is created on-demand (`src/lib/house.ts`).
- File attachments are stored on the app server under `public/uploads` and served statically.

## Runtime Architecture
- **Client/UI:** `src/app/page.tsx` is a client component that renders the dashboard (expenses, payments, ledger, projects, residents) and talks to `/api/*` via fetch. Local state hooks manage filters, forms, toasts; no global store.
- **Server/API:** Each resource has a route module (e.g., `api/expenses`, `api/payments`, `api/projects`, `api/vendor-payments`, `api/residents`, `api/floors`, `api/ledger`, `api/attachments`). Handlers perform validation, resolve the primary house, read/write via Prisma, and return JSON DTOs tailored to the UI.
- **Data Layer:** Prisma models represent houses, floors, expense categories, expenses + shares, ledger entries, payments (peer and vendor), projects, users/residents, and floor balance snapshots. Postgres URL is provided via `DATABASE_URL`.
- **Uploads:** `/api/attachments` accepts multipart form-data, writes files through `saveAttachmentFile` to `public/uploads`, and returns a `StoredAttachment` payload. Attachments are referenced from expense/project records by key/URL.
- **Seeding & Fixtures:** `prisma/seed.ts` imports historical data from `src/data/mock` and residents from `src/data/residents`, wipes existing tables, seeds a default house/floors/categories, and backfills expenses, ledger entries, payments, vendor payments, and residents.

## Key Data Structures (Prisma)
- `House` (root tenant) → `Floor[]`, `ExpenseCategory[]`, `Expense[]`, `Payment[]`, `Project[]`, `VendorPayment[]`, `Resident[]`, `User[]`.
- `Floor` holds label, occupants, shareWeight, balance snapshots, and relations to payments/expenses/vendorPayments.
- `Expense` with `ExpenseShare[]` (allocation per floor), optional `ExpenseCategory`, `Project`, and attachment keys; `LedgerEntry` mirrors expense details for reporting.
- `Payment` tracks peer settlements between floors; `VendorPayment` tracks vendor payouts with status/method/due dates.
- `Project` stores building projects with budget fields and attachments.
- `Resident` and `User` link occupants to floors; `UserFloor` models membership; `Role` enum for permissions (currently unused in UI/auth).
- Enums: `ExpenseType`, `ShareStrategy`, `ProjectStatus`, `VendorPaymentStatus`, `Role`.

## Typical Flows
- **Add Expense:** UI posts to `/api/expenses` → validates payload → ensures category and project exist (creating category if missing) → stores expense + equal `ExpenseShare` rows + matching `LedgerEntry` → returns mapped DTO for UI.
- **Peer Payment:** UI posts to `/api/payments` → resolves `from/to` floors within the primary house → creates `Payment` → returns DTO for ledger/transfer list.
- **Vendor Payment:** UI posts to `/api/vendor-payments` → resolves paying floor → creates `VendorPayment` with status/method → returns DTO.
- **Projects:** `/api/projects` provides CRUD-ish create/list; stores numeric fields as decimals and ISO dates; attachments persist as string keys.
- **Residents:** `/api/residents` seeds default records if empty, returns mapped residents, and supports `PUT` updates including floor reassignment.
- **Floors & Ledger:** `/api/floors` returns latest balance snapshot per floor; `/api/ledger` lists ledger entries ordered by date.
- **Attachments:** `/api/attachments` writes to disk; downstream APIs simply persist the returned `key/url` on their records.

## Configuration & Operations
- **Env:** `DATABASE_URL` (PostgreSQL). App listens on port `5003` in dev/production via `cross-env` in scripts.
- **Scripts:** `npm run dev` (Next dev on 5003), `npm run build`/`start`, `npm run lint`, `npm run test` (Playwright), `npm run seed` (Prisma seeding).
- **Schema/Client:** Prisma schema lives in `prisma/schema.prisma`; generated client is emitted to `src/generated/prisma`. Run `npx prisma generate` after schema changes.
- **Styling:** Tailwind CSS 4 with global styles in `src/app/globals.css`; custom components (`GlassPanel`, `StatusBadge`, `ToastProvider`) provide the glassmorphic look.
- **Testing:** Playwright e2e specs under `tests/e2e` exercise dashboard and payments. Tests assume a running dev server and seeded data.

## Constraints & Considerations
- **Single-house assumption:** Most APIs call `getPrimaryHouseId`; multi-tenant support would require explicit house scoping in routes and UI.
- **Auth:** No authentication/authorization wired yet; `Role` enum exists but is unused in middleware/routes.
- **Attachments:** Stored on local disk; deploys must ensure writable `public/uploads` and consider a remote/object store for scaling.
- **Decimal handling:** Amounts stored as `Prisma.Decimal`; DTOs convert to numbers for the UI. Keep rounding/precision in mind for new calculations.
- **Backfills:** Seed script performs destructive wipes before re-creating data—do not run in production without backups.
