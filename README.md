# SalonBook — Server

Backend REST API for **SalonBook**, a role-based salon appointment booking platform where customers can browse services, request appointments, and pay for confirmed bookings via Stripe, while administrators manage services, appointments, registered customers, and payment transactions.

## Live Website & Repositories

- **Live Website:** https://salonbook-client-mauve.vercel.app
- **API Base URL:** https://salonbook-server-eta-blond.vercel.app
- **Client Repository:** https://github.com/Mahathir003/salonbook-client
- **Server Repository:** https://github.com/Mahathir003/salonbook-server

## Key Features

- **Better Auth & JWT Authentication:** Supports email/password registration & sign-in, Google OAuth (with MongoDB-backed state strategy), and session-verified JWT issuance (`POST /api/auth/token`, `GET /api/auth/me`).
- **Role-Based Authorization & Blocked Users:** Server-side `verifyToken`, `requireAdmin`, and `requireCustomer` middleware enforcing access control and blocking disabled accounts on protected endpoints.
- **Salon Service Management:** Public active catalog with search by name, category filter, and price sorting, plus admin CRUD and active/inactive toggling (`GET /api/services/admin/all`, `POST`, `PATCH`, `DELETE`).
- **Appointment Lifecycle:** Conflict-free time-slot booking via query check and unique partial index, pending → confirmed/cancelled status workflow, customer cancellation for pending requests only, and admin confirmation/cancellation controls.
- **Stripe Checkout & Webhook Verification:** Creates Checkout sessions for confirmed unpaid bookings, updates payment status via verified Stripe webhooks (`POST /api/payments/webhook`), and supports customer-verified session confirmation (`GET /api/payments/verify`).
- **Dashboard Analytics & Transactions:** Overview stat endpoints for customers and admins (`/api/dashboard/customer`, `/api/dashboard/admin`) and read-only transaction history endpoints.
- **User & Profile Management:** Safe self-profile updates (`PATCH /api/users/profile`) without role/block escalation, plus admin customer listing and block/unblock endpoints.

## Technology Stack

- **Runtime:** Node.js (20+ / 22+ recommended)
- **Framework:** Express.js
- **Language:** TypeScript
- **Database:** MongoDB with Mongoose (`users`, `services`, `appointments`, `transactions` + Better Auth collections)
- **Authentication:** Better Auth + JSON Web Tokens (`jsonwebtoken`)
- **Payments:** Stripe Checkout & Webhooks
- **CORS & Config:** `cors`, `dotenv`

## Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/Mahathir003/salonbook-server.git
   cd salonbook-server
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Copy `.env.example` to `.env` and fill in your values.

## Running Locally

```bash
# Development server with auto-reload (http://localhost:5000)
npm run dev

# Build TypeScript to dist/
npm run build

# Run compiled production build
npm run start
```

## Required Environment Variables

Configure these variable **names** in `.env` (and in your hosting dashboard; never commit actual secret values):

- `PORT`
- `NODE_ENV`
- `MONGODB_URI`
- `JWT_SECRET`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `CLIENT_URL`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `IMGBB_API_KEY` *(optional server-side key)*
- `ADMIN_EMAIL` *(used by seed script)*
