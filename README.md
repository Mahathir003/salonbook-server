<div align="center">

# SalonBook — Server

**REST API backend for SalonBook — powering role-based salon booking, Better Auth + JWT security, Stripe Checkout/webhooks, and MongoDB analytics.**

[![Live Site](https://img.shields.io/badge/Live_App-salonbook--client-d97706?style=for-the-badge&logo=vercel&logoColor=white)](https://salonbook-client-mauve.vercel.app)
[![Express](https://img.shields.io/badge/Express.js-4-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Stripe](https://img.shields.io/badge/Stripe-Checkout_%26_Webhooks-635BFF?style=for-the-badge&logo=stripe&logoColor=white)](https://stripe.com/)

[Live Website](https://salonbook-client-mauve.vercel.app) • [API Base URL](https://salonbook-server-eta-blond.vercel.app) • [Client Repository](https://github.com/Mahathir003/salonbook-client)

</div>

---

## Overview

This repository contains the **Node.js / Express / TypeScript** REST API for **SalonBook**. It connects to **MongoDB** via Mongoose and handles Better Auth (email/password + Google OAuth), session-verified JWT issuance, role-based access control (`customer` & `admin`), conflict-free appointment slot booking, Stripe Checkout & signature-verified webhooks, and a restricted one-click Demo Customer mode.

---

## Platform Preview

<table>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/admin-overview.png" alt="Admin Overview powered by analytics API" />
      <br /><sub><b>Analytics & Overview API</b> — Live counts from <code>/api/dashboard/admin</code></sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/admin-appointments.png" alt="Appointment Management API" />
      <br /><sub><b>Appointment Lifecycle API</b> — Pending → Confirmed/Cancelled workflow</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="./docs/screenshots/stripe-checkout.png" alt="Stripe Checkout session" />
      <br /><sub><b>Stripe Checkout API</b> — Verified session creation & webhook fulfillment</sub>
    </td>
    <td width="50%" align="center">
      <img src="./docs/screenshots/admin-users.png" alt="Admin User Management API" />
      <br /><sub><b>User Moderation API</b> — Customer listing & block/unblock controls</sub>
    </td>
  </tr>
</table>

---

## Key Features

- **Better Auth & Session-Verified JWTs:** Supports email/password signup & sign-in, Google OAuth (with database-backed state strategy for reliable cross-browser flows), and JWT exchange (`POST /api/auth/token`) verified strictly against the active Better Auth session.
- **Role-Based Authorization & Blocked Users:** Server-side `verifyToken`, `requireAdmin`, and `requireCustomer` middleware block unauthorized roles and disabled accounts across all protected routes.
- **Safe Demo Customer Mode:** Dedicated `POST /api/auth/demo` endpoint issues a strictly customer-only JWT with `blockDemoUser` middleware disabling Stripe Checkout, payment verification, and profile edits, and capping active test bookings at 5.
- **Conflict-Free Appointment Booking:** Validates upcoming `YYYY-MM-DD` dates, allowed time slots, active service status, duplicate-slot query checks, and a MongoDB unique partial index.
- **Stripe Checkout & Atomic Webhooks:** Creates Checkout sessions for confirmed unpaid bookings, verifies webhook signatures against the raw request body (`POST /api/payments/webhook`), and atomically upserts `Transaction` records so retried/concurrent events never duplicate.
- **Hardened Service CRUD:** Escaped regex search, finite positive-number validation for price/duration, category filtering, price sorting, and admin-only active/inactive toggling.
- **Serverless Ready:** Cached Mongoose connection helper and Express `app` export for Vercel deployment, paired with a `@vercel/nft`-compatible Better Auth loader.

---

## API Routes Summary

| Group | Endpoints |
| --- | --- |
| **Auth** | `ALL /api/auth/*` (Better Auth), `POST /api/auth/token`, `POST /api/auth/demo`, `GET /api/auth/me` |
| **Services** | `GET /api/services`, `GET /api/services/categories`, `GET /api/services/:id`, `GET /api/services/admin/all`, `POST /api/services`, `PATCH /api/services/:id`, `DELETE /api/services/:id` |
| **Appointments** | `POST /api/appointments`, `GET /api/appointments/my`, `PATCH /api/appointments/:id/cancel`, `GET /api/appointments/admin/all`, `PATCH /api/appointments/:id/status` |
| **Payments** | `POST /api/payments/create-checkout-session`, `POST /api/payments/webhook`, `GET /api/payments/verify`, `GET /api/payments/my-transactions`, `GET /api/payments/admin/transactions` |
| **Users** | `PATCH /api/users/profile`, `GET /api/users/admin/customers`, `PATCH /api/users/admin/:id/block` |
| **Dashboard** | `GET /api/dashboard/customer`, `GET /api/dashboard/admin` |

---

## Technology Stack

| Category | Technologies |
| --- | --- |
| **Runtime** | Node.js (20+ / 22+ recommended) |
| **Framework** | Express.js 4 |
| **Language** | TypeScript 5 |
| **Database** | MongoDB with Mongoose (`users`, `services`, `appointments`, `transactions` + Better Auth collections) |
| **Auth & Security** | Better Auth, JSON Web Tokens (`jsonwebtoken`), CORS |
| **Payments** | Stripe Checkout & Signature-Verified Webhooks |

---

## Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Mahathir003/salonbook-server.git
   cd salonbook-server
   ```
2. **Install dependencies:**
   ```bash
   npm install
   ```
3. **Copy `.env.example` to `.env`** and fill in your values.

## Running Locally

```bash
# Development server with auto-reload (http://localhost:5000)
npm run dev

# Compile TypeScript to dist/
npm run build

# Run compiled production build
npm run start
```

## Required Environment Variables

Configure these variable **names** in `.env` and your hosting dashboard (never commit actual secret values):

| Variable | Purpose |
| --- | --- |
| `PORT` | Server port (defaults to `5000`) |
| `NODE_ENV` | `development` or `production` |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret key for signing Express JWTs |
| `BETTER_AUTH_SECRET` | Secret key for Better Auth sessions |
| `BETTER_AUTH_URL` | Public auth origin (client URL when proxied via Next.js rewrites) |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `CLIENT_URL` | Allowed frontend origin for CORS and Stripe redirects |
| `STRIPE_SECRET_KEY` | Stripe secret API key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `IMGBB_API_KEY` | *(Optional)* Server-side ImgBB API key |
| `ADMIN_EMAIL` | Admin account email used by seed script |
| `ENABLE_DEMO_LOGIN` | *(Optional)* Set `false` to disable one-click Demo Customer login |
| `DEMO_CUSTOMER_EMAIL` | *(Optional)* Override default `demo@salonbook.com` account |

---

## Links

- **Live Website:** https://salonbook-client-mauve.vercel.app
- **API Base URL:** https://salonbook-server-eta-blond.vercel.app
- **Client Repository:** https://github.com/Mahathir003/salonbook-client
- **Server Repository:** https://github.com/Mahathir003/salonbook-server
