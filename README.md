# Expenses Portal

Glassmorphic private portal for tracking society level expenses, transfers and renovation work. Built with the Next.js App Router, Tailwind v4, Prisma and PostgreSQL so it can stay on your Mac and still be published securely through Cloudflare Tunnel.

## Stack
- **Next.js 16 (App Router)** for the UI + API routes
- **Tailwind CSS v4** for gradients + blur-heavy visuals
- **Prisma ORM** targeting your local PostgreSQL (<500 MB data set)
- **Cloudflare Tunnel + Access** to share the portal with the building without exposing it publicly

## Local Setup
1. Copy the env template and update it with your local Postgres connection details.
   ```bash
   cp .env.example .env
   # DATABASE_URL="postgresql://postgres:password@localhost:5432/expenses_portal"
   # FRONTEND_PORT=5003
   # BACKEND_PORT=5001
   ```
2. Install dependencies (first run may take a while because of network restrictions).
   ```bash
   npm install
   ```
3. Generate the Prisma client and run migrations after pointing to your database.
   ```bash
   npx prisma migrate dev --name init
   ```
4. Boot the dev server (runs on port **5003** by default).
   ```bash
   npm run dev
   ```
5. Visit `http://localhost:5003` — you should see the dashboard that mirrors the legacy spreadsheets.
6. When wiring up the backend/worker services, expose them on port **5001** so the front end can call `NEXT_PUBLIC_API_URL` (`http://localhost:5001`).

## Database Model
`prisma/schema.prisma` defines:
- `House`, `Floor`, `Expense`, `ExpenseShare` for split logic from the Excel formulas
- `Payment` for the ledger shown in the “Payments between parties” tab
- `RenovationProject` + `RenovationItem` for the Building Renovation sheet
- `User` + `UserFloor` so you can connect auth later (Clerk/Auth.js or even OTPs)

Run `npx prisma studio` anytime to edit the data with a table view.

## Cloudflare Tunnel Notes
1. Install `cloudflared` and authenticate once (`cloudflared tunnel login`).
2. Create a named tunnel dedicated to the portal and point it to `http://localhost:3000`:
   ```bash
   cloudflared tunnel create expenses-portal
   cloudflared tunnel route dns expenses-portal expenses.yourdomain.com
   cloudflared tunnel run expenses-portal --url http://localhost:3000
   ```
3. Protect the hostname with **Cloudflare Access** so only whitelisted Gmail/Microsoft accounts can sign in.
4. When you are ready to host 24×7, run the Next.js app via `pm2`/`systemd` or a lightweight Docker Compose stack (Next.js + Postgres + optional MinIO for receipts) and keep the tunnel running as a service.

## Next Steps
- Lock down auth (Clerk, Lucia, or Supabase Auth), add middleware to guard API routes, and map users to floors via the `UserFloor` table.
- Import the real historical ledger/vendor data (either via CSV importer or Prisma scripts) so the UI reflects the live spreadsheet, not just the seed data.
- Build CSV/Excel importers so existing ledger files can be uploaded directly.
- Add automation jobs (Node cron or Temporal) to remind residents when payables exceed a threshold and to snapshot balances monthly.

The `docs/` images remain untouched if you ever need to reference the legacy formulas again.

## Testing
1. Install the Playwright browsers once: `npx playwright install`
2. Start the dev server (or point `PLAYWRIGHT_BASE_URL` at your running host): `npm run dev`
3. In a second terminal, execute the suite: `npm test`

Tests live under `tests/e2e/` and cover dashboard rendering, adding expenses, and both payment scenarios. Traces/videos are captured on the first retry to simplify debugging failures.
