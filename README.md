# UniSpace Automation Website (Client + Owner/Admin Portal)

Unified repository for both portals of **UniSpace Automation**, deployed together on Vercel (`https://unispaceautomation.vercel.app`):

- **Client Website (`/`):** Public business site, services, smart features, projects, inquiry/support forms, APK download, and 3-field Client Portal (`/#/client-portal`).
- **Owner/Admin Portal (`/admin.html`):** Secure administrator dashboard for CMS, services, projects, client accounts, inquiries, quotations, APK releases, and support tickets.
- **Python Backend (`server.py` + `api/index.py`):** Serves all `/api/public/*`, `/api/client/*`, and `/api/admin/*` endpoints locally (`python3 server.py`) and as a Vercel Python Serverless Function (`vercel.json` + `api/index.py`).

## Vercel Deployment Notes
- Configure `WEBSITE_STORAGE_BACKEND=sqlite` (current default; on Vercel serverless `/tmp` is ephemeral between cold starts until Phase 2 Supabase backend cutover is enabled), plus `WEBSITE_SUPABASE_URL`, `WEBSITE_SUPABASE_ANON_KEY`, and server-only `WEBSITE_SUPABASE_SERVICE_ROLE_KEY` in Vercel Project Settings → Environment Variables.
- Never commit `.env` or real credentials. Use `.env.example` as a template.
