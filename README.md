# BazarHQ — Multi-Tenant SaaS E-Commerce Platform

**BazarHQ** is a multi-tenant e-commerce SaaS platform built for merchants to launch, customize, and manage online storefronts with zero technical setup, while giving platform administrators full oversight and a shared database contract for Web and Mobile clients.

---

## Tech Stack

- **Web Framework:** Next.js 16 (App Router, React 19, Tailwind CSS v4)
- **Backend & Database:** Supabase (PostgreSQL, Auth, Row Level Security, RPCs, Storage)
- **SSR Auth & Route Protection:** `@supabase/ssr` via `src/middleware.js`

---

## Core Features

### Merchant Dashboard (`/dashboard`)
- **Onboarding & Storefront Publishing:** 5-step onboarding progress checklist, shop slug setup (`/create-shop`), publish/unpublish controls, and suspension guard.
- **Theme Studio (`/dashboard/theme-studio`):** Live preview editor for color presets, custom palettes, typography, layout presets, section toggles, and banner/logo uploads.
- **Products (`/dashboard/products`):** Variants builder (`Size`, `Color`, per-option stock & price override), compare-at discount pricing, low-stock thresholds & alerts, status toggles (`Active`, `Draft`, `Archived`), and bulk CSV import/export.
- **Payments (`/dashboard/payments`):** Configure Cash on Delivery (with optional order limit), bKash, Nagad, Rocket (manual TrxID verification), and SSLCommerz (Sandbox/Live), with masked credential display.
- **Orders & Invoices (`/dashboard/orders`):** Status workflow (`Pending → Confirmed → Shipped → Delivered / Cancelled`), payment verification actions, and `@media print` PDF/printable invoices.
- **Analytics (`/dashboard/analytics`):** Today/Week/Month revenue KPIs (excluding cancelled orders), 30-day revenue trend chart, payment & status breakdowns, top-selling products, low-stock alerts, and date-filtered CSV exports.

### Customer Storefront (`/shop/[slug]`)
- **Dynamic Block Renderer:** Applies each shop's `theme_config` palette, font, and block layout.
- **Real-Time Search & Category Filtering:** Interactive search bar and category pills in the storefront navbar and category strip.
- **Product Detail, Cart & 3-Step Checkout:** Variant selection, discount badges, persistent `localStorage` cart with live navbar badge, and atomic 3-step checkout (`Delivery → Payment → Review`) powered by `public.place_order(...)`.
- **Public Order Tracking (`/shop/[slug]/track`):** Guest lookup by Order ID + Phone Number via `public.track_order(...)` showing visual status timeline, payment status, ordered items, and shop contact details.

### Super Admin Panel (`/superadmin`)
- **Platform Overview (`/superadmin/dashboard`):** Total merchants, published shops, orders today/month, platform revenue, 30-day orders trend, top 10 merchants by revenue, and live Database/Storage health check.
- **Merchant Management:** Searchable, filterable, paginated merchant list with Suspend (reason required) / Reinstate actions via `public.admin_toggle_merchant_suspension(...)`.
- **Broadcast Announcements & Audit Logs:** Publish/deactivate merchant dashboard banners and inspect append-only `audit_logs`.

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Create a `.env.local` file in the `bazarhq/` root (never commit `.env.local` — it is ignored by `.gitignore`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-or-anon-key
```

### 3. Set Up the Supabase Database
Open your Supabase project's **SQL Editor**:
- **Fresh database setup:** Run [`supabase_schema.sql`](./supabase_schema.sql) (creates all tables, triggers, RLS policies, RPCs, `product-images` storage bucket, and demo shop seed data).
- **Existing database incremental upgrades:** Run [`supabase_migration_v2.sql`](./supabase_migration_v2.sql), [`supabase_migration_v3.sql`](./supabase_migration_v3.sql), and [`supabase_migration_v4.sql`](./supabase_migration_v4.sql) in order.

To promote a registered user to Super Admin:
```sql
UPDATE public.profiles SET role = 'super_admin' WHERE email = 'admin@example.com';
```

### 4. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Shared Web + Mobile Architecture

All core business rules, stock validation/decrement, order timeline tracking, suspension enforcement, and public tracking live inside Supabase PostgreSQL (RLS policies, triggers, and `SECURITY DEFINER` RPCs).

See [`DATABASE_CONTRACT.md`](./DATABASE_CONTRACT.md) for the complete table definitions, JSONB contracts (`theme_config`, `payment_config`, `variants`, `status_timeline`), and RPC payload/response schemas used by both the Web and Mobile apps.
