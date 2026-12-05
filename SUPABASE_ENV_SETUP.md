# UniSpace Automation Website — Supabase Environment Setup

## 1. Detected Website Architecture
- **Frontend:** Vanilla HTML/CSS/JavaScript (`website/index.html`, `website/admin.html`, `website/scripts/*.js`) — no Vite or Next.js bundler, so no `VITE_` or `NEXT_PUBLIC_` variables are used.
- **Backend & Runtime:** Python 3 (`website/server.py`, `website/supabase_client.py`), currently running on SQLite (`WEBSITE_STORAGE_BACKEND=sqlite`).
- **Security Model:** Browser JavaScript calls only relative API routes (`/api/public/*`, `/api/client/*`, `/api/admin/*`) on `website/server.py` and never reads `.env` or any Supabase key directly.

---

## 2. Where to Find Credentials in Supabase Dashboard

Open your **dedicated Website Supabase project** (separate from the Android App project) at [https://supabase.com/dashboard](https://supabase.com/dashboard):

1. **Project URL (`WEBSITE_SUPABASE_URL`):**
   - Go to **Project Settings → Data API** (or **API Keys**) → copy **Project URL** (`https://<your-website-project-ref>.supabase.co`).
2. **Publishable / Anonymous Key (`WEBSITE_SUPABASE_ANON_KEY`):**
   - Go to **Project Settings → API Keys** → copy the **Publishable key** (or legacy **anon public** key).
   - Safe for public/client-scoped RLS requests.
3. **Service Role Key (`WEBSITE_SUPABASE_SERVICE_ROLE_KEY`):**
   - Go to **Project Settings → API Keys** → reveal and copy the **service_role** (or **Secret**) key.
   - **Strictly server-side only** — never paste into `website/scripts/`, `website/*.html`, or Git commits.

---

## 3. Environment Variables in `website/.env`

Edit [website/.env](file:///Users/tridipdeka/Desktop/home%20automation/website/.env) and fill in the 3 credential lines:

| Variable Name | Purpose | Exposure |
|---|---|---|
| `PORT` | Local HTTP port (`8080`) | Server-only |
| `WEBSITE_STORAGE_BACKEND` | Keep as `sqlite` until Phase 2 cutover | Server-only |
| `WEBSITE_SUPABASE_URL` | Website Supabase Project URL | Server / Public URL |
| `WEBSITE_SUPABASE_ANON_KEY` | Publishable / `anon` key for public & client RLS requests | Public-safe key (stored server-side in `.env`) |
| `WEBSITE_SUPABASE_SERVICE_ROLE_KEY` | Admin/Storage key for `website/server.py` only | **Server-side secret only** |
| `WEBSITE_SUPABASE_BUCKET_PUBLIC_MEDIA` | `unispace-public-media` | Server config |
| `WEBSITE_SUPABASE_BUCKET_APK` | `unispace-apk-releases` | Server config |
| `WEBSITE_SUPABASE_BUCKET_QUOTATIONS` | `unispace-private-quotations` | Server config |
| `WEBSITE_SUPABASE_BUCKET_SUPPORT` | `unispace-support-attachments` | Server config |

---

## 4. Restart & Verify Without Exposing Secrets

1. Stop the running server and restart it from the workspace root:
   ```bash
   pkill -f "website/server.py" || true
   python3 website/server.py
   ```
2. Verify configuration loading safely via the health endpoint (returns booleans only, never keys or URLs):
   ```bash
   curl -s http://127.0.0.1:8080/api/public/health
   ```
   When all 3 `WEBSITE_SUPABASE_*` values are filled in `website/.env`, it returns:
   ```json
   {"success": true, "data": {"status": "ok", "storageBackend": "sqlite", "supabaseConfigured": true}}
   ```
