# BazarHQ — Supabase Database & JSONB Contract (Web + Mobile)

This document defines the canonical PostgreSQL schema, JSONB contracts, RPC endpoints, Row Level Security (RLS) rules, and Storage bucket shared by the **BazarHQ Next.js Web App** and the **BazarHQ Mobile App**.

> **Source of truth:** [supabase_schema.sql](./supabase_schema.sql) (fresh install) and incremental migrations (`supabase_migration_v2.sql`, `supabase_migration_v3.sql`, `supabase_migration_v4.sql`, `supabase_migration_v4_payment_gateway.sql`).

---

## 1. Tables

### `public.profiles`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE` | Auto-created on signup via `handle_new_user()` trigger |
| `email` | `text` | nullable | User email |
| `role` | `text` | `NOT NULL DEFAULT 'merchant'`, `CHECK (role IN ('merchant', 'super_admin'))` | Role gate |
| `is_suspended` | `boolean` | `NOT NULL DEFAULT false` | Blocks merchant dashboard actions & shop publishing |
| `suspension_reason` | `text` | nullable | Reason shown to suspended merchant |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

### `public.shops`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Shop ID |
| `owner_id` | `uuid` | `REFERENCES public.profiles(id) ON DELETE SET NULL` | Nullable only for seeded demo shops; user-created shops enforce `auth.uid() = owner_id` |
| `name` | `text` | `NOT NULL` | Display name |
| `slug` | `text` | `NOT NULL UNIQUE` | Storefront URL slug (`/shop/{slug}`) |
| `is_published` | `boolean` | `NOT NULL DEFAULT false` | Storefront visibility |
| `theme_color` | `text` | `NOT NULL DEFAULT '#A6472F'` | Legacy/quick accent hex color |
| `theme_config` | `jsonb` | nullable | Storefront theme & block layout JSON (see §2.1) |
| `hero_image_url` | `text` | nullable | Public URL in `product-images` bucket |
| `contact_phone` | `text` | nullable | Shop support phone shown on order tracking |
| `payment_config` | `jsonb` | `NOT NULL DEFAULT ...` | Merchant payment methods JSON (see §2.2) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

### `public.products`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Product ID |
| `shop_id` | `uuid` | `NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE` | Owning shop |
| `name` | `text` | `NOT NULL` | Product title |
| `description` | `text` | nullable | Description |
| `price` | `numeric(10,2)` | `NOT NULL CHECK (price >= 0)` | Selling price in Tk |
| `compare_at_price` | `numeric(10,2)` | `CHECK (compare_at_price IS NULL OR compare_at_price >= 0)` | Optional original price for strikethrough/discount badge |
| `category` | `text` | nullable | Category label |
| `stock_quantity` | `integer` | `NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0)` | Total available stock |
| `low_stock_threshold` | `integer` | `NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0)` | Low stock alert threshold (`stock_quantity < low_stock_threshold`) |
| `variants` | `jsonb` | `NOT NULL DEFAULT '[]'::jsonb` | Variant groups JSON array (see §2.3) |
| `image_url` | `text` | nullable | Primary image URL |
| `image_urls` | `text[]` | `NOT NULL DEFAULT '{}'` | Gallery image URLs |
| `status` | `text` | `NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'draft', 'inactive', 'archived'))` | Storefront only shows `'active'` |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Creation timestamp |

### `public.orders`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Order ID |
| `shop_id` | `uuid` | `NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE` | Owning shop |
| `customer_name` | `text` | `NOT NULL` | Recipient name |
| `customer_phone` | `text` | `NOT NULL` | Recipient phone (BD format `01XXXXXXXXX`) |
| `district` | `text` | nullable | Delivery district |
| `delivery_address` | `text` | `NOT NULL` | Full street address |
| `delivery_note` | `text` | nullable | Optional delivery instructions |
| `total_amount` | `numeric(10,2)` | `NOT NULL CHECK (total_amount >= 0)` | Authoritative order total computed in DB |
| `status` | `text` | `NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled'))` | Fulfillment status |
| `payment_method` | `text` | `NOT NULL DEFAULT 'cod' CHECK (payment_method IN ('cod', 'bkash', 'nagad', 'rocket', 'sslcommerz'))` | Selected payment method |
| `payment_status` | `text` | `NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'pending_verification', 'paid', 'failed'))` | Payment verification state (`sslcommerz` starts `'pending'`, moves to `'paid'`/`'failed'` via gateway callback) |
| `transaction_id` | `text` | nullable | MFS TrxID or SSLCommerz transaction reference |
| `payment_gateway_meta` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Gateway verification metadata (`gateway`, `mode`, `val_id`, `bank_tran_id`, `card_type`, `note`, `updated_at`) |
| `cancellation_reason` | `text` | nullable | Reason when `status = 'cancelled'` |
| `status_timeline` | `jsonb` | `NOT NULL DEFAULT '[]'::jsonb` | Chronological status history (see §2.4) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Order timestamp |

### `public.order_items`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Line item ID |
| `order_id` | `uuid` | `NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE` | Parent order |
| `product_id` | `uuid` | `REFERENCES public.products(id) ON DELETE SET NULL` | Product reference |
| `product_name` | `text` | `NOT NULL` | Snapshot of product name |
| `selected_variant` | `text` | nullable | Formatted label e.g. `"Size: M"` or `"Size: M, Color: Red"` |
| `price` | `numeric(10,2)` | `NOT NULL CHECK (price >= 0)` | Unit price snapshot at purchase time |
| `quantity` | `integer` | `NOT NULL CHECK (quantity > 0)` | Purchased quantity |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Line item timestamp |

### `public.audit_logs` (Append-Only)
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Log entry ID |
| `admin_id` | `uuid` | `REFERENCES public.profiles(id) ON DELETE SET NULL` | Super Admin user ID |
| `action_type` | `text` | `NOT NULL` | e.g. `'merchant_suspended'`, `'merchant_reinstated'` |
| `target_entity` | `text` | `NOT NULL` | Target ID/slug |
| `details` | `jsonb` | `NOT NULL DEFAULT '{}'::jsonb` | Structured metadata (`merchant_email`, `reason`, etc.) |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Log timestamp |

### `public.announcements`
| Column | Type | Constraints / Default | Notes |
| --- | --- | --- | --- |
| `id` | `uuid` | `PRIMARY KEY DEFAULT gen_random_uuid()` | Announcement ID |
| `title` | `text` | `NOT NULL` | Short headline |
| `message` | `text` | `NOT NULL` | Broadcast body |
| `is_active` | `boolean` | `NOT NULL DEFAULT true` | Active announcements appear in merchant dashboard |
| `created_by` | `uuid` | `REFERENCES public.profiles(id) ON DELETE SET NULL` | Super Admin user ID |
| `created_at` | `timestamptz` | `NOT NULL DEFAULT now()` | Broadcast timestamp |

---

## 2. JSONB Contracts

### 2.1 `shops.theme_config`
```json
{
  "preset": "warm-market",
  "palette": {
    "accent": "#A6472F",
    "background": "#FDF9F0",
    "surface": "#FBF6EC",
    "border": "#E3D2B4",
    "text": "#241F1C",
    "muted": "#8A7C63"
  },
  "font": "system",
  "layout": {
    "layoutPreset": "classic",
    "blocks": [
      {
        "id": "navbar-0",
        "type": "navbar",
        "order": 0,
        "enabled": true,
        "props": { "showSearch": true, "logoUrl": "https://..." }
      }
    ]
  }
}
```
- `font`: `"system" | "serif" | "mono"`
- `blocks[].type`: `"navbar" | "hero" | "category-strip" | "promo-banner" | "product-grid" | "footer" | "shop-header"`

### 2.2 `shops.payment_config`
```json
{
  "cod": { "enabled": true, "max_amount": 25000 },
  "bkash": { "enabled": true, "number": "01700000000", "instructions": "Send Money and enter TrxID." },
  "nagad": { "enabled": false, "number": "", "instructions": "" },
  "rocket": { "enabled": false, "number": "", "instructions": "" },
  "sslcommerz": { "enabled": false, "store_id": "", "store_passwd": "", "sandbox": true }
}
```
- Note for Mobile/Web storefront clients: only treat a method as available when `enabled === true`. For `cod`, disable if `max_amount !== null && cartTotal > max_amount`.

### 2.3 `products.variants`
Strictly an array of variant groups (`[]` when no variants):
```json
[
  {
    "name": "Size",
    "options": [
      { "value": "S", "price": null, "stock": 5 },
      { "value": "M", "price": 500, "stock": 10 }
    ]
  }
]
```
- `name`: `string` (non-empty)
- `options[].value`: `string` (non-empty)
- `options[].price`: `number | null` (`null` means inherit base `products.price`)
- `options[].stock`: `integer >= 0`
- When ordering, format `selected_variant` as `"<Group1>: <Option1>"` or `"<Group1>: <Option1>, <Group2>: <Option2>"` (joining groups with `", "` in group array order).

### 2.4 `orders.status_timeline`
Chronological array of status & payment gateway events:
```json
[
  { "status": "pending", "timestamp": "2026-12-03T12:00:00.000Z" },
  { "status": "payment_paid", "timestamp": "2026-12-03T12:01:00.000Z", "note": "Payment verified via SSLCommerz (SSL-...)" },
  { "status": "confirmed", "timestamp": "2026-12-03T12:15:00.000Z" }
]
```
- Maintained automatically on `INSERT` and `UPDATE` by the `trg_sync_order_status_timeline` trigger if the client updates `orders.status` without modifying `status_timeline`.

---

## 3. Database RPC Endpoints (Shared by Web & Mobile)

### 3.1 `public.place_order(...)` (`SECURITY DEFINER`)
Atomically places an order from any client (`anon` or `authenticated`):
- Validates shop is published, payment method is enabled in `shops.payment_config`, and COD `max_amount` is respected.
- Locks product rows (`FOR UPDATE`), checks base `stock_quantity` and variant option `stock`, computes authoritative unit prices (applying option `price` overrides) and `total_amount` server-side, decrements base & variant stock, inserts `orders` + `order_items`, and initializes `status_timeline`.

**Parameters:**
```json
{
  "p_shop_slug": "demo-fashion",
  "p_customer_name": "Ayesha Rahman",
  "p_customer_phone": "01712345678",
  "p_district": "Dhaka",
  "p_delivery_address": "House 12, Road 4, Dhanmondi",
  "p_delivery_note": "Call before arriving",
  "p_payment_method": "bkash",
  "p_transaction_id": "9G7H2K1M8P",
  "p_items": [
    {
      "product_id": "00000000-0000-0000-0000-000000001002",
      "quantity": 1,
      "selected_variant": "Size: M"
    }
  ]
}
```

**Returns (`jsonb`):**
```json
{
  "order_id": "uuid",
  "total_amount": 1850.00,
  "status": "pending",
  "payment_method": "bkash",
  "payment_status": "pending_verification",
  "created_at": "2026-12-03T12:00:00.000Z"
}
```

### 3.2 `public.track_order(p_shop_slug, p_order_id, p_phone)` (`SECURITY DEFINER`)
Allows guest order lookup without exposing `orders` table rows to `anon`:
- Normalizes digits and matches last 11 digits of `customer_phone` against `p_phone` for `p_order_id` in published shop `p_shop_slug`.
- Returns `null` if not found, or `{ id, status, payment_method, payment_status, transaction_id, payment_gateway_meta, customer_name, district, delivery_address, delivery_note, total_amount, cancellation_reason, status_timeline, created_at, items: [{ id, product_id, product_name, selected_variant, price, quantity }], shop: { name, slug, theme_color, theme_config, contact_email, contact_phone } }`.

### 3.3 `public.get_gateway_order_context(p_order_id)` (`SECURITY DEFINER`)
Server-side gateway lookup for `sslcommerz` orders (`anon` / `authenticated`), returning `null` if order is not `sslcommerz` or shop is unpublished (never returns merchant secret passwords).

### 3.4 `public.finalize_sslcommerz_payment(p_order_id, p_payment_status, p_transaction_id, p_gateway_meta, p_note)` (`SECURITY DEFINER`)
Idempotently records SSLCommerz gateway confirmation/failure:
- Updates `orders.payment_status` (`'paid' | 'failed'`), `orders.transaction_id`, `orders.payment_gateway_meta`, and appends a `'payment_paid'` / `'payment_failed'` event with `note` to `orders.status_timeline`.

### 3.5 `public.admin_toggle_merchant_suspension(p_merchant_id, p_suspend, p_reason)` (`SECURITY DEFINER`)
Super Admin-only RPC (`is_super_admin()`):
- When `p_suspend = true` (requires non-empty `p_reason`): sets `profiles.is_suspended = true`, `profiles.suspension_reason = p_reason`, unpublishes all shops where `owner_id = p_merchant_id`, and inserts an entry into `audit_logs`.
- When `p_suspend = false`: clears `is_suspended` and `suspension_reason`, and inserts a `'merchant_reinstated'` entry into `audit_logs`.

---

## 4. Storage & RLS Summary

- **Storage Bucket:** `product-images` (public read for `anon`/`authenticated`; upload/update/delete for `authenticated`).
- **RLS Summary:**
  - `shops`: Public `SELECT` where `is_published = true`; full owner `SELECT`/`INSERT`/`UPDATE`/`DELETE` where `auth.uid() = owner_id`; `super_admin` full access. `trg_prevent_suspended_merchant_publish` blocks suspended merchants from setting `is_published = true`.
  - `products`: Public `SELECT` where `status = 'active'` and parent shop is published; owner full CRUD on their shop's products. `guard_customer_product_update` prevents non-owners from altering price, variants, or metadata.
  - `orders` & `order_items`: Merchants can `SELECT`/`UPDATE` orders belonging to their shop; `super_admin` can `SELECT` all. Guests place orders via `place_order(...)` and track orders via `track_order(...)`.
  - `audit_logs`: `super_admin` `SELECT`/`INSERT` only (`UPDATE` and `DELETE` revoked from all roles).
  - `announcements`: `authenticated` can `SELECT` active announcements (`is_active = true`); `super_admin` has full CRUD.
