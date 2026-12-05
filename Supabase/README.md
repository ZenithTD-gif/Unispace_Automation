# UniSpace Automation — Website, Client Portal & Admin Portal Supabase SQL

This folder contains **only** the centralized Supabase SQL setup for the **UniSpace Automation Website** across all three web portals:

1. **Public Business Website**
2. **Client Portal** (3-field login: Unique Client ID + Email + Password)
3. **Admin Portal**

> **Important:** Do **not** mix Android smart-home device/relay SQL files into this folder. Android application SQL lives separately in `Application/Supabase/`.

---

## 1. Which SQL File Must Be Executed

Execute this **single unified SQL file** in **Supabase → SQL Editor**:

1. **`unispace_automation_complete_database.sql`** — Complete, idempotent database setup for all three web portals (`user_profiles`, `admin_accounts`, `client_accounts`, `client_properties`, `installations`, `client_assigned_services`, `website_content`, `services`, `projects`, `faqs`, `website_announcements`, `inquiries`, `inquiry_status_history`, `quotations`, `apk_releases`, `contact_messages`, `support_requests`, `notifications`, `admin_activity_logs`, `admin_dashboard_summary` view, triggers, functions, RLS policies, and 4 Storage buckets).

See [UNISPACE_SUPABASE_SETUP_GUIDE.md](file:///Users/tridipdeka/Desktop/home%20automation/website/Supabase/UNISPACE_SUPABASE_SETUP_GUIDE.md) for step-by-step instructions on creating the first Owner admin account and configuring Auth & Storage.

---

## 2. Supabase Project & Configuration

- **Supabase Project:** Currently configured to share the same Supabase project (`noaheafcerrbjohunvmt.supabase.co` in `supabase/db.env.example`), while keeping website tables and Android device tables cleanly organized in separate folders.
- **Note:** If you decide to use a separate Supabase project for the website in production, simply run `unispace_automation_complete_database.sql` in that project's SQL Editor and set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` for the website server.

---

## 3. How to Verify the Website Database

Run in **Supabase → SQL Editor** after executing `unispace_automation_complete_database.sql`:

```sql
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

SELECT id, name, public
FROM storage.buckets
WHERE id LIKE 'unispace-%';
```

Confirm all 19 website `public` tables show `rowsecurity = true` and all 4 `unispace-*` Storage buckets (`unispace-public-media`, `unispace-apk-releases`, `unispace-private-quotations`, `unispace-support-attachments`) are present.
