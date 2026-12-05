# Website SQLite-to-Supabase Migration Plan

This document maps the existing SQLite backend in [server.py](file:///Users/tridipdeka/Desktop/home%20automation/website/server.py) to the dedicated Website Supabase database ([unispace_automation_complete_database.sql](file:///Users/tridipdeka/Desktop/home%20automation/website/Supabase/unispace_automation_complete_database.sql)).

> **Android Isolation:** The Android application (`app/`), its `.env` / `local.properties`, and its Supabase project remain 100% untouched.

---

## 1. Existing SQLite Tables & Usage (`website/data/aetheris.db`)

| SQLite Table | Current Usage in `website/server.py` |
|---|---|
| `admin_accounts` | Owner/Admin credentials (`password_hash` PBKDF2-SHA256) and `role` |
| `admin_sessions` | `aetheris_admin_session` cookie tokens with 24h expiry |
| `website_content` | Key/value `draft_value` & `published_value` CMS content |
| `services` | Public & Admin service catalog (`title`, `category`, `description`, `image_url`, `display_order`, `published`) |
| `projects` | Public & Admin project showcase (`title`, `category`, `description`, `photo_url`, `published`) |
| `inquiries` | Public consultation submissions + Admin pipeline (`status`, `internal_notes`, `history_json`) |
| `quotations` | Admin-created custom quotes linked optionally to `inquiries(id)` |
| `apk_releases` | Uploaded Android APK metadata (`version`, `filename`, `file_size`, `is_latest`, `published`) stored on disk under `website/uploads/apk/` |
| `support_requests` | Public & Client Portal support tickets (`status`, `admin_notes`) |
| `client_accounts` | Admin-managed client accounts (`client_id`, `full_name`, `email`, `phone`, `location`, `installation_details`, `password_hash`, `status`) — no `Home ID` |
| `client_sessions` | `aetheris_client_session` cookie tokens with 24h expiry |
| `client_password_resets` | One-time 15-minute reset tokens for Client Portal |

---

## 2. SQLite-to-Supabase Table Mapping

| SQLite Table | Supabase Replacement | Notes |
|---|---|---|
| `admin_accounts` | `public.admin_accounts` + `auth.users` + `public.user_profiles` | Password moves to Supabase Auth; `admin_accounts.auth_user_id` authorizes `public.is_admin()` |
| `admin_sessions` | Supabase Auth JWT (`HttpOnly` cookie managed by `server.py`) | Replaces custom SQLite session table |
| `client_accounts` | `public.client_accounts` + `auth.users` + `public.user_profiles` | `password_hash` removed; Unique Client ID + Email verified via `verify_client_portal_identity()` |
| `client_sessions` | Supabase Auth JWT (`HttpOnly` cookie managed by `server.py`) | Enforces RLS as the authenticated client |
| `client_password_resets` | Supabase Auth password recovery (`/auth/v1/recover`) | Replaces custom reset token table |
| `website_content`, `services`, `projects` | Same table names in `public.*` | Public media moved to `unispace-public-media` Storage bucket |
| `inquiries` | `public.inquiries` + `public.inquiry_status_history` | Adds normalized status history + client notification trigger |
| `quotations` | `public.quotations` | Adds `client_account_id`, `document_storage_path` (`unispace-private-quotations` bucket) |
| `apk_releases` | `public.apk_releases` | Binary `.apk` stored in `unispace-apk-releases` Storage bucket instead of local disk |
| `support_requests` | `public.support_requests` | Adds `client_account_id`, `category`, `priority`, `admin_response`, `attachment_storage_path` |

---

## 3. Additional Supabase Tables Ready for Phase 2+
- `client_properties`, `installations`, `client_assigned_services` (richer Client Portal property & installation tracking)
- `faqs`, `website_announcements` (database-backed FAQs and site banners)
- `contact_messages` (separates anonymous contact messages from authenticated support tickets)
- `notifications`, `admin_activity_logs`, and `admin_dashboard_summary` view

---

## 4. Required Backend Changes (`website/server.py`)
1. **Phase 1 (Completed):** Added [website/.env.example](file:///Users/tridipdeka/Desktop/home%20automation/website/.env.example), [website/supabase_client.py](file:///Users/tridipdeka/Desktop/home%20automation/website/supabase_client.py), safe env loading, and `GET /api/public/health`. SQLite remains the active runtime.
2. **Phase 2 (Next, after Website Supabase project is created & SQL executed):**
   - Route `/api/public/*` reads/inserts through `WebsiteSupabaseClient` using `anon_key`.
   - Route `/api/admin/login` through `auth_sign_in_password` + `admin_accounts` check, and Admin CRUD/uploads through `service_role` (or Admin JWT).
   - Route `/api/client/login` through `rpc('verify_client_portal_identity')` + `auth_sign_in_password`, storing the client's Supabase JWT in an `HttpOnly` cookie so `/api/client/portal` queries run under the client's own RLS context.
   - Route `/api/admin/apks` and `/api/admin/media` uploads to Supabase Storage buckets instead of local `website/uploads/`.

---

## 5. Required Frontend Changes (`website/scripts/`)
- **Minimal changes required:** `app.js`, `pages.js`, and `admin.js` already communicate with `website/server.py` endpoints (`/api/public/*`, `/api/client/*`, `/api/admin/*`) and never touch `service_role` keys.
- Only the Client Portal password recovery UI in `pages.js` / `app.js` will switch from inline token display to a standard "Check your email for the password reset link" message + recovery hash handler when Supabase Auth recovery is enabled.

---

## 6. Authentication & Authorization Changes
- **No public admin signup:** `/api/admin/setup` will be disabled in Supabase mode once the Owner is provisioned in Supabase Dashboard (`admin_accounts`).
- **3-Field Client Login preserved:** Unique Client ID + Registered Email + Password (no `Home ID`).
- **Zero plaintext passwords:** All passwords live solely in Supabase Auth (`auth.users`).

---

## 7. Data Migration Risks & Mitigations
1. **Password Hash Incompatibility:** Existing SQLite `client_accounts` and `admin_accounts` use Python `pbkdf2_hmac` (`salt:hash`) strings, which cannot be directly imported into Supabase Auth `bcrypt` without triggering a one-time password reset or creating Auth users via Admin API. *Mitigation:* Export non-password records and trigger Supabase Auth password setup emails for existing clients.
2. **Primary Key Alignment:** SQLite `INTEGER` IDs (`inquiries.id`, `quotations.id`) map cleanly to Postgres `bigint GENERATED BY DEFAULT AS IDENTITY`, allowing explicit ID preservation during data import followed by `setval(...)` sequence reset.
3. **Local Upload Files:** Existing files in `website/uploads/apk/` and `website/uploads/media/` must be uploaded to `unispace-apk-releases` and `unispace-public-media` before switching `WEBSITE_STORAGE_BACKEND=supabase`.
