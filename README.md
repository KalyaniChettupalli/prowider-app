# Prowider – Lead Generation & Automatic Distribution System

A full-stack lead generation, automated routing, real-time dashboard, and webhook-driven subscription platform built with **Next.js (App Router)**, **PostgreSQL (Neon)**, and **Prisma ORM**.

---

## 1. Installation & Setup Instructions

1. **Clone the repository:**
   ```bash
   git clone https://github.com
   cd prowider-app
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables (`.env`):**
   ```env
   DATABASE_URL="postgresql://<user>:<password>@<host>/<db>?sslmode=require"
   WEBHOOK_SECRET="prowider_secret_123"
   NEXT_PUBLIC_TEST_SECRET="admin_test_123"
   ```

4. **Push Prisma Schema & Seed Initial Data (3 Services & 8 Providers):**
   ```bash
   npx prisma db push
   npx tsx prisma/seed.ts
   ```

5. **Run Development Server:**
   ```bash
   npm run dev
   ```

---

## 2. Database Design

* **`Service`**: Stores the 3 service types (`Service 1`, `Service 2`, `Service 3`).
* **`Provider`**: Stores the 8 service providers with `monthlyQuota` (default `10`), `leadsReceived`, `isActive` status, and `lastAssignedAt` timestamp for fair round-robin rotation.
* **`ProviderService`**: Many-to-many join table mapping providers to their offered services (`Providers 1–4` → Service 1 & 3; `Providers 5–8` → Service 2 & 3).
* **`Lead`**: Stores customer enquiries with status (`ALLOCATED` or `PENDING`) and `pendingReason`. Enforces a composite unique constraint `@@unique([mobileNumber, serviceId])` at the database level so the same mobile number cannot submit duplicate enquiries for the same service while allowing enquiries for different services.
* **`LeadAssignment`**: Tracks the 3 provider assignments per lead with `@@unique([leadId, providerId])` and `notificationStatus` (`SENT` / `FAILED`) for failure recovery.
* **`PaymentEvent`**: Stores subscription payment records with a unique `eventId` idempotency key to prevent duplicate webhook processing.

---

## 3. Lead Distribution & Concurrency Handling

* **Mandatory & Fair Rotation Rules:**
  * **Service 1:** Mandatory `Provider 1` + 2 providers rotated fairly from `Providers 2, 3, 4`.
  * **Service 2:** Mandatory `Provider 5` + 2 providers rotated fairly from `Providers 6, 7, 8`.
  * **Service 3:** Mandatory `Providers 1 & 4` + 1 provider rotated fairly from `Providers 2, 3, 5, 6, 7, 8`.
  * Remaining pool providers are ordered by lowest `leadsReceived` and oldest `lastAssignedAt` to guarantee fair distribution.
  * If any mandatory provider is inactive or has exhausted their monthly quota (`10`), the lead is saved with status `PENDING` and the exact reason recorded without violating allocation rules.
* **Concurrency Control (20+ Simultaneous Requests):**
  * Wrapped inside an atomic `prisma.$transaction`.
  * Acquires PostgreSQL row-level locks (`SELECT id FROM "Provider" ORDER BY id ASC FOR UPDATE`) before reading quotas, serializing concurrent allocations so no provider ever exceeds their monthly quota of 10 and no partial assignments occur.

---

## 4. Webhook Security & Duplicate Event Prevention

* **HMAC-SHA256 Signature Verification:** `/api/webhook/payment-success` verifies the `x-webhook-signature` header against the raw request payload using `WEBHOOK_SECRET`. Tampered or unsigned requests are rejected with `HTTP 401`.
* **Idempotency:** Each payment event carries a unique `eventId`. Before resetting a provider's quota to `10`, the webhook checks if `eventId` is already marked `SUCCESS` in `PaymentEvent`, ignoring duplicate callbacks safely.

---

## 5. API Documentation

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/services` | Fetch all 3 services |
| `GET` | `/api/providers` | Fetch all 8 providers, leads, quotas, pending leads, and failed notifications |
| `POST` | `/api/leads` | Validate, deduplicate, and atomically distribute a customer enquiry to 3 providers |
| `POST` | `/api/subscribe` | Create a `PENDING` subscription payment record for a provider |
| `POST` | `/api/webhook/payment-success` | HMAC-verified payment gateway webhook to activate subscription and reset quota to 10 |
| `POST` | `/api/test-tools` | Admin-protected endpoint (`x-admin-secret`) for load tests, provider toggles, and notification retries |
## License & Copyright
Copyright (c) 2026 Kalyani Chettupalli. All Rights Reserved.

This project and its source code were created and submitted solely for technical evaluation purposes. Unauthorized copying, modification, distribution, or commercial use of this code without explicit written permission from the author is strictly prohibited.

