# UniSpace Automation — Unified Supabase Database Setup Guide

This guide explains how to deploy, configure, and test the **single centralized Supabase database** ([unispace_automation_complete_database.sql](file:///Users/tridipdeka/Desktop/home%20automation/website/Supabase/unispace_automation_complete_database.sql)) shared across all three portals of **UniSpace Automation**:

1. **Public Business Website**
2. **Client Portal**
3. **Admin Portal**

---

## 1. Portal-to-Database Coverage Checklist

| Database Table / Object | Public Website | Client Portal | Admin Portal |
|---|:---:|:---:|:---:|
| `user_profiles` (shared Auth profile + role) | — | Read/Update own | Full management |
| `admin_accounts` (owner/admin authorization) | — | — | Admin-only |
| `client_accounts` (`client_id`, `email`, `status`) | — | Read own | Full CRM & status control |
| `client_properties`, `installations`, `client_assigned_services` | — | Read own | Full management |
| `website_content` (`draft_value`, `published_value`) | Read published | — | Draft/Publish CRUD |
| `services`, `projects`, `faqs`, `website_announcements` | Read published | — | Full CRUD |
| `inquiries` & `inquiry_status_history` | Submit (`New`) | Read own | Full pipeline & notes |
| `quotations` | — | Read own (non-Draft) | Full CRUD |
| `apk_releases` | Read published | Read published | Upload & publish |
| `contact_messages` | Submit (`New`) | — | Full management |
| `support_requests` | Submit (`New`) | Submit & Read own | Full triage & reply |
| `notifications` | — | Read & mark read | Create & manage |
| `admin_activity_logs` & `admin_dashboard_summary` | — | — | Admin audit & KPIs |
| Storage (`unispace-public-media`, `unispace-apk-releases`) | Public read | Public read | Admin upload/delete |
| Storage (`unispace-private-quotations`, `unispace-support-attachments`) | — | Owner read/attach | Admin full access |

---

## 2. Executing the Unified SQL File

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste the entire contents of `website/Supabase/unispace_automation_complete_database.sql`.
3. Click **Run** (safe to re-run; uses idempotent `IF NOT EXISTS` and `ON CONFLICT DO NOTHING` with zero `DROP` statements).
4. Optionally run the commented verification queries in Section 23 to confirm all 19 `public` tables have `rowsecurity = true` and all 4 `unispace-*` Storage buckets exist.

---

## 3. Shared Supabase Authentication & First Admin Setup

1. **Enable Auth:** In **Authentication → Providers**, enable Email/Password sign-in.
2. **No Public Admin Signup:** Only administrators can manage `admin_accounts`. To create the first Owner account:
   - Go to **Authentication → Users → Add user → Create new user** (check **Auto Confirm User**).
   - Copy the new user's **UUID** and run in **SQL Editor**:

```sql
INSERT INTO public.admin_accounts (auth_user_id, profile_id, name, email, role, is_active)
VALUES ('<AUTH_USER_UUID>', '<AUTH_USER_UUID>', 'Founder Name', 'owner@yourdomain.com', 'owner', true)
ON CONFLICT (email) DO NOTHING;

UPDATE public.user_profiles
SET role = 'admin', full_name = 'Founder Name'
WHERE id = '<AUTH_USER_UUID>';
```

---

## 4. Client Accounts & Unique Client ID Workflow

1. In the **Admin Portal**, an administrator creates a `client_accounts` row (calling `public.generate_unique_client_id()` for `UA-YYYY-XXXX` or entering a custom Unique Client ID) and provisions the Auth user via the backend `service_role` client.
2. In the **Client Portal** (3 fields: **Unique Client ID**, **Email Address**, **Password** — no `Home ID`):
   - Call `rpc('verify_client_portal_identity', { p_client_id, p_email })` to verify the Unique Client ID matches an `Active` client email.
   - Sign in with `supabase.auth.signInWithPassword({ email, password })`.
   - RLS restricts all reads to the signed-in client's own records.

---

## 5. Environment Variables & Compatibility Notes

- **Required Server Env Vars (never expose `SUPABASE_SERVICE_ROLE_KEY` to browsers):**
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
- **Website Compatibility:** All existing table and column names from `website/server.py` (`website_content`, `services`, `projects`, `inquiries`, `quotations`, `apk_releases`, `support_requests`, `client_accounts`) are preserved, while replacing custom `password_hash` / session tables with Supabase Auth (`auth.users` + `user_profiles`). When migrating `website/server.py` from local SQLite to Supabase, route Admin Portal writes through `SUPABASE_SERVICE_ROLE_KEY` and Client Portal login through `verify_client_portal_identity` + Supabase Auth.
