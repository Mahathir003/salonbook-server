# SalonBook Server

Backend REST API for **SalonBook** — a role-based salon appointment booking platform where customers can browse services, request appointments, and pay for confirmed bookings via Stripe, while administrators manage services, appointments, customers, and transactions.

## Features

- **JWT Authentication & Role-Based Authorization** (Customer & Admin roles)
- **Salon Service Management** (public browsing, search by name, category filter, price sorting, and admin CRUD + active/inactive toggle)
- **Appointment Booking Lifecycle** (conflict-free time-slot booking, pending → confirmed/cancelled workflow, customer cancel for pending requests only)
- **Stripe Checkout & Verified Webhook** (payment status updates strictly via verified Stripe webhook events)
- **Transaction History & Dashboard Analytics** (overview stats for both Customer and Admin dashboards)
- **User & Profile Management** (profile updates without role escalation, admin block/unblock controls)

## Technology Stack

- **Runtime:** Node.js
- **Framework:** Express.js
- **Language:** TypeScript
- **Database:** MongoDB with Mongoose
- **Authentication:** JWT (`jsonwebtoken`) + Better Auth integration
- **Payments:** Stripe Checkout & Webhooks
- **Image Hosting:** ImgBB (handled on client / optional server env)

## Installation

```bash
git clone github.com/Mahathir003/salonbook-server
cd salonbook-server
npm install
```
