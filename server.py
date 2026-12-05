#!/usr/bin/env python3
"""
Aetheris Home — Public Website + Secure Admin Portal Backend (SQLite + HTTP)
Section 2: Persistent CMS, Services, Projects, Inquiries, Quotations, APK Releases & Support.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import http.cookies
import http.server
import io
import json
import mimetypes
import os
import pathlib
import re
import secrets
import sqlite3
import sys
import time
import urllib.parse
import zipfile
from email.parser import BytesParser
from email.policy import default as email_default_policy

ROOT_DIR = pathlib.Path(__file__).resolve().parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from supabase_client import WebsiteSupabaseClient, WebsiteSupabaseConfig, load_website_env

load_website_env(ROOT_DIR / ".env")
SUPABASE_CONFIG = WebsiteSupabaseConfig.from_env()
SUPABASE_CLIENT = WebsiteSupabaseClient(SUPABASE_CONFIG)

_IS_VERCEL = bool(os.environ.get("VERCEL") or os.environ.get("VERCEL_ENV"))
DATA_DIR = pathlib.Path("/tmp/unispace_data") if _IS_VERCEL else (ROOT_DIR / "data")
UPLOAD_DIR = pathlib.Path("/tmp/unispace_uploads") if _IS_VERCEL else (ROOT_DIR / "uploads")
APK_DIR = UPLOAD_DIR / "apk"
MEDIA_DIR = UPLOAD_DIR / "media"
DB_PATH = DATA_DIR / "aetheris.db"
_DB_INITIALIZED = False
_PROCESS_SESSION_SECRET = secrets.token_bytes(32)
_DEFAULT_RECOVERY_CODE_HASH = "40aecfd757855bd0efde914e3f91b20b:2cb562edf0c3466e621052b384bae283f6b529fe9e8fcf3f97bc30fc5ac4b728"


def get_session_secret() -> bytes:
    raw = (
        os.environ.get("WEBSITE_SESSION_SECRET", "").strip()
        or SUPABASE_CONFIG.service_role_key.strip()
    )
    if raw:
        return hashlib.sha256(raw.encode("utf-8")).digest()
    return _PROCESS_SESSION_SECRET


def _b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64url_decode(text: str) -> bytes:
    pad = "=" * ((4 - len(text) % 4) % 4)
    return base64.urlsafe_b64decode(text + pad)


def create_signed_admin_token(admin_info: dict, expires: int) -> str:
    payload = {
        "id": int(admin_info["id"]),
        "name": str(admin_info["name"]),
        "email": str(admin_info["email"]),
        "role": str(admin_info["role"]),
        "exp": int(expires),
        "jti": secrets.token_hex(8),
    }
    encoded = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(hmac.new(get_session_secret(), encoded.encode("ascii"), hashlib.sha256).digest())
    return f"v1.{encoded}.{sig}"


def verify_signed_admin_token(token: str) -> dict | None:
    if not token or not token.startswith("v1."):
        return None
    parts = token.split(".")
    if len(parts) != 3:
        return None
    _, encoded, sig = parts
    expected_sig = _b64url_encode(hmac.new(get_session_secret(), encoded.encode("ascii"), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, expected_sig):
        return None
    try:
        payload = json.loads(_b64url_decode(encoded).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def sync_env_owner_account(conn: sqlite3.Connection) -> None:
    email = os.environ.get("WEBSITE_ADMIN_EMAIL", "").strip().lower()
    if not email or "@" not in email:
        return
    name = os.environ.get("WEBSITE_ADMIN_NAME", "").strip() or "UniSpace Owner"
    pwd_hash = os.environ.get("WEBSITE_ADMIN_PASSWORD_HASH", "").strip()
    if not pwd_hash:
        raw_pwd = os.environ.get("WEBSITE_ADMIN_PASSWORD", "")
        if len(raw_pwd) >= 8:
            pwd_hash = hash_password(raw_pwd)
    if not pwd_hash:
        return
    existing = conn.execute("SELECT id FROM admin_accounts WHERE email = ?", (email,)).fetchone()
    if not existing:
        conn.execute(
            "INSERT INTO admin_accounts (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'owner', ?)",
            (name, email, pwd_hash, now_iso()),
        )


def validate_strong_password(password: str) -> tuple[bool, str]:
    if len(password) < 12:
        return False, "Password must be at least 12 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must include at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must include at least one lowercase letter."
    if not re.search(r"[0-9]", password):
        return False, "Password must include at least one number."
    if not re.search(r"[^A-Za-z0-9]", password):
        return False, "Password must include at least one special character."
    return True, ""


def get_recovery_code_hash(conn: sqlite3.Connection) -> str:
    row = conn.execute("SELECT value FROM system_settings WHERE key = 'recovery_code_hash'").fetchone()
    if row and row["value"]:
        return str(row["value"])
    env_hash = os.environ.get("WEBSITE_RECOVERY_CODE_HASH", "").strip()
    return env_hash or _DEFAULT_RECOVERY_CODE_HASH


def create_recovery_reset_token(scope: str, email: str) -> str:
    payload = {
        "scope": scope,
        "email": email.strip().lower(),
        "exp": int(time.time()) + 600,
        "jti": secrets.token_hex(8),
    }
    encoded = _b64url_encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    sig = _b64url_encode(hmac.new(get_session_secret(), encoded.encode("ascii"), hashlib.sha256).digest())
    return f"r1.{encoded}.{sig}"


def verify_recovery_reset_token(token: str, expected_scope: str) -> dict | None:
    if not token or not token.startswith("r1."):
        return None
    parts = token.split(".")
    if len(parts) != 3:
        return None
    _, encoded, sig = parts
    expected_sig = _b64url_encode(hmac.new(get_session_secret(), encoded.encode("ascii"), hashlib.sha256).digest())
    if not hmac.compare_digest(sig, expected_sig):
        return None
    try:
        payload = json.loads(_b64url_decode(encoded).decode("utf-8"))
        if payload.get("scope") != expected_scope:
            return None
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None

INQUIRY_STATUSES = [
    "New",
    "Contacted",
    "Requirement Review",
    "Quotation Sent",
    "Approved",
    "Installation Scheduled",
    "Completed",
    "Cancelled",
]

QUOTATION_STATUSES = ["Draft", "Sent", "Approved", "Declined", "Expired"]
SUPPORT_STATUSES = ["New", "In Progress", "Resolved", "Closed"]
CLIENT_STATUSES = ["Active", "Inactive", "Suspended"]

DEFAULT_SITE_CONTENT = {
    "hero_eyebrow": "Glacier Blue Smart Living",
    "hero_title": "Effortless Smart Living, Tailored to Your Everyday Routine.",
    "hero_subtitle": (
        "Transform your home or workspace with personalized lighting, fan comfort, voice-activated lifestyle modes, "
        "smart sensors, and customized wall switches—managed seamlessly from our mobile app."
    ),
    "hero_banner_url": "",
    "about_company": (
        "UniSpace Automation designs personalized residential and commercial automation focused on comfort, convenience, "
        "and everyday reliability."
    ),
    "founder_title": "Built Around Everyday Comfort & Dependability",
    "founder_bio": (
        "UniSpace Automation was created to make smart living effortless for every household—combining mobile app convenience, "
        "voice-activated lifestyle modes, and familiar physical wall switches that always feel natural to use."
    ),
    "mission": "Deliver safe, dependable smart home automation that complements everyday living.",
    "vision": "Make personalized residential and commercial automation effortless and enduring.",
    "technology_summary": (
        "Seamless coordination across mobile app control, voice commands, smart sensors, and customized wall switches."
    ),
    "voice_assistant_title": "Meet Your Personal Smart Voice Assistant",
    "voice_assistant_subtitle": "Your home, your language, your command.",
    "voice_assistant_cta": "Request Voice Assistant",
    "voice_assistant_image_url": "",
    "schedule_section_title": "Your Home Understands Your Schedule",
    "closing_tagline": "More than home automation — a home that understands your language, remembers your schedule, and adapts to your lifestyle.",
    "contact_email": "support@aetherishome.com",
    "contact_phone": "+91 98000 00000",
    "contact_address": "Bengaluru, India",
    "social_links": json.dumps({"linkedin": "", "instagram": "", "youtube": ""}),
    "footer_tagline": "Glacier Blue Smart Home Experience",
    "faqs_json": json.dumps([
        {
            "q": "Why are fixed prices not listed?",
            "a": "Every home and commercial space has different rooms, lighting circuits, and lifestyle preferences. Pricing is quoted transparently after understanding your requirements and project complexity."
        },
        {
            "q": "Where do I control my lights, fans, and modes?",
            "a": "All live appliance controls and lifestyle mode activations happen inside our dedicated mobile application or via supported voice commands and customized wall switches."
        },
        {
            "q": "Do my wall switches still work if the internet is unavailable?",
            "a": "Yes. Customized physical wall switches continue working reliably for everyday access."
        }
    ]),
}


def now_iso() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())


def hash_password(password: str, salt: bytes | None = None) -> str:
    if salt is None:
        salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
    return f"{salt.hex()}:{dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt_hex, dk_hex = stored.split(":", 1)
        salt = bytes.fromhex(salt_hex)
        expected = bytes.fromhex(dk_hex)
        actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 120_000)
        return hmac.compare_digest(actual, expected)
    except Exception:
        return False


def get_db() -> sqlite3.Connection:
    if not _DB_INITIALIZED:
        init_db()
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    APK_DIR.mkdir(parents=True, exist_ok=True)
    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db() -> None:
    global _DB_INITIALIZED
    if _DB_INITIALIZED and DB_PATH.exists():
        return
    _DB_INITIALIZED = True
    conn = get_db()
    with conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS admin_accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'owner',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS admin_sessions (
            token TEXT PRIMARY KEY,
            admin_id INTEGER NOT NULL REFERENCES admin_accounts(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS website_content (
            key TEXT PRIMARY KEY,
            draft_value TEXT NOT NULL,
            published_value TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            image_url TEXT NOT NULL DEFAULT '',
            display_order INTEGER NOT NULL DEFAULT 0,
            published INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS projects (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            photo_url TEXT NOT NULL DEFAULT '',
            published INTEGER NOT NULL DEFAULT 1,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS inquiries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            customer_name TEXT NOT NULL,
            phone TEXT NOT NULL DEFAULT '',
            email TEXT NOT NULL,
            property_type TEXT NOT NULL DEFAULT 'Residential',
            location TEXT NOT NULL DEFAULT '',
            rooms_count INTEGER NOT NULL DEFAULT 0,
            required_services TEXT NOT NULL DEFAULT '',
            requirements TEXT NOT NULL DEFAULT '',
            message TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'New',
            internal_notes TEXT NOT NULL DEFAULT '',
            history_json TEXT NOT NULL DEFAULT '[]',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS quotations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            quote_number TEXT NOT NULL UNIQUE,
            inquiry_id INTEGER REFERENCES inquiries(id) ON DELETE SET NULL,
            customer_name TEXT NOT NULL,
            customer_email TEXT NOT NULL,
            customer_phone TEXT NOT NULL DEFAULT '',
            project_requirements TEXT NOT NULL,
            service_details TEXT NOT NULL,
            optional_amount TEXT NOT NULL DEFAULT '',
            notes TEXT NOT NULL DEFAULT '',
            validity_date TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'Draft',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS apk_releases (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            app_name TEXT NOT NULL DEFAULT 'UniSpace Automation',
            version TEXT NOT NULL,
            version_code INTEGER NOT NULL DEFAULT 1,
            release_title TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            release_notes TEXT NOT NULL DEFAULT '',
            filename TEXT NOT NULL,
            file_size INTEGER NOT NULL DEFAULT 0,
            download_count INTEGER NOT NULL DEFAULT 0,
            is_latest INTEGER NOT NULL DEFAULT 0,
            published INTEGER NOT NULL DEFAULT 0,
            uploaded_at TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS support_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            subject TEXT NOT NULL DEFAULT 'General Support',
            message TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'New',
            admin_notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS client_accounts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            client_id TEXT NOT NULL UNIQUE,
            full_name TEXT NOT NULL,
            email TEXT NOT NULL UNIQUE,
            phone TEXT NOT NULL DEFAULT '',
            location TEXT NOT NULL DEFAULT '',
            installation_details TEXT NOT NULL DEFAULT '',
            password_hash TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Active',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS client_sessions (
            token TEXT PRIMARY KEY,
            client_account_id INTEGER NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS client_password_resets (
            token TEXT PRIMARY KEY,
            client_account_id INTEGER NOT NULL REFERENCES client_accounts(id) ON DELETE CASCADE,
            expires_at INTEGER NOT NULL,
            used INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS system_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS recovery_attempts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            scope TEXT NOT NULL,
            identifier TEXT NOT NULL,
            ip_address TEXT NOT NULL DEFAULT '',
            success INTEGER NOT NULL DEFAULT 0,
            attempted_at INTEGER NOT NULL
        );
        """)
        ts = now_iso()
        initial_rec_hash = os.environ.get("WEBSITE_RECOVERY_CODE_HASH", "").strip() or _DEFAULT_RECOVERY_CODE_HASH
        conn.execute(
            "INSERT OR IGNORE INTO system_settings (key, value, updated_at) VALUES ('recovery_code_hash', ?, ?)",
            (initial_rec_hash, ts),
        )
        existing_apk_cols = {
            r[1] for r in conn.execute("PRAGMA table_info(apk_releases)").fetchall()
        }
        for col_name, col_def in [
            ("app_name", "TEXT NOT NULL DEFAULT 'UniSpace Automation'"),
            ("version_code", "INTEGER NOT NULL DEFAULT 1"),
            ("release_title", "TEXT NOT NULL DEFAULT ''"),
            ("download_count", "INTEGER NOT NULL DEFAULT 0"),
            ("updated_at", "TEXT NOT NULL DEFAULT ''"),
        ]:
            if col_name not in existing_apk_cols:
                conn.execute(f"ALTER TABLE apk_releases ADD COLUMN {col_name} {col_def}")
        for k, v in DEFAULT_SITE_CONTENT.items():
            conn.execute(
                """
                INSERT OR IGNORE INTO website_content (key, draft_value, published_value, updated_at)
                VALUES (?, ?, ?, ?)
                """,
                (k, v, v, ts),
            )
        sync_env_owner_account(conn)
    conn.close()


class AetherisHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def log_message(self, format, *args):
        # Clean concise logging without leaking credentials
        pass

    def send_json(self, status: int, payload: dict, extra_headers: dict | None = None) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self) -> dict | None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 2_000_000:
                return None
            raw = self.rfile.read(length)
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return None

    def parse_multipart(self) -> tuple[dict, dict] | None:
        ctype = self.headers.get("Content-Type", "")
        if "multipart/form-data" not in ctype:
            return None
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 80_000_000:
                return None
            raw = self.rfile.read(length)
            header_bytes = f"Content-Type: {ctype}\r\nMIME-Version: 1.0\r\n\r\n".encode("utf-8")
            msg = BytesParser(policy=email_default_policy).parsebytes(header_bytes + raw)
            fields = {}
            files = {}
            for part in msg.iter_parts():
                name = part.get_param("name", header="content-disposition")
                if not name:
                    continue
                filename = part.get_filename()
                data = part.get_payload(decode=True) or b""
                if filename:
                    files[name] = {"filename": pathlib.Path(filename).name, "data": data}
                else:
                    fields[name] = data.decode("utf-8", errors="replace")
            return fields, files
        except Exception:
            return None

    def get_session_token(self) -> str | None:
        auth = self.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            return auth[7:].strip()
        cookie_hdr = self.headers.get("Cookie", "")
        if cookie_hdr:
            c = http.cookies.SimpleCookie()
            c.load(cookie_hdr)
            if "aetheris_admin_session" in c:
                return c["aetheris_admin_session"].value
        return None

    def admin_cookie_header(self, token: str, max_age: int = 86400) -> str:
        secure_flag = "; Secure" if _IS_VERCEL else ""
        return f"aetheris_admin_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={max_age}{secure_flag}"

    def resolve_admin_from_token(self, token: str | None) -> dict | None:
        if not token:
            return None
        signed = verify_signed_admin_token(token)
        if signed:
            return {
                "id": signed["id"],
                "name": signed["name"],
                "email": signed["email"],
                "role": signed["role"],
            }
        conn = get_db()
        row = conn.execute(
            """
            SELECT a.id, a.name, a.email, a.role, s.expires_at
            FROM admin_sessions s
            JOIN admin_accounts a ON a.id = s.admin_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
        if not row or row["expires_at"] < int(time.time()):
            if row:
                with conn:
                    conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
            conn.close()
            return None
        conn.close()
        return {"id": row["id"], "name": row["name"], "email": row["email"], "role": row["role"]}

    def require_admin(self) -> dict | None:
        token = self.get_session_token()
        if not token:
            self.send_json(401, {"success": False, "error": "Authentication required"})
            return None
        admin = self.resolve_admin_from_token(token)
        if not admin:
            self.send_json(401, {"success": False, "error": "Session expired or invalid"})
            return None
        return admin

    def require_apk_admin(self) -> sqlite3.Row | None:
        row = self.require_admin()
        if not row:
            return None
        if str(row["role"]).lower() not in ("owner", "admin"):
            self.send_json(403, {"success": False, "error": "Owner or Admin privileges required for Application Management"})
            return None
        return row

    def get_client_session_token(self) -> str | None:
        cookie_hdr = self.headers.get("Cookie", "")
        if cookie_hdr:
            c = http.cookies.SimpleCookie()
            c.load(cookie_hdr)
            if "aetheris_client_session" in c:
                return c["aetheris_client_session"].value
        return None

    def require_client(self) -> sqlite3.Row | None:
        token = self.get_client_session_token()
        if not token:
            self.send_json(401, {"success": False, "error": "Client authentication required"})
            return None
        conn = get_db()
        row = conn.execute(
            """
            SELECT c.id, c.client_id, c.full_name, c.email, c.phone, c.location, c.installation_details, c.status, s.expires_at
            FROM client_sessions s
            JOIN client_accounts c ON c.id = s.client_account_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
        if not row or row["expires_at"] < int(time.time()):
            if row:
                with conn:
                    conn.execute("DELETE FROM client_sessions WHERE token = ?", (token,))
            conn.close()
            self.send_json(401, {"success": False, "error": "Client session expired or invalid"})
            return None
        if row["status"] != "Active":
            conn.close()
            self.send_json(403, {"success": False, "error": f"Account is {row['status']}. Please contact support."})
            return None
        conn.close()
        return row

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        # Protect private DB & uploads except controlled public media/APK routes
        if path.startswith("/data/") or path.startswith("/uploads/apk/"):
            self.send_json(403, {"success": False, "error": "Forbidden"})
            return

        if path == "/api/public/health":
            self.send_json(200, {"success": True, "data": {"status": "ok", **SUPABASE_CONFIG.safe_status()}})
            return
        if path == "/api/public/site":
            self.handle_public_site()
            return
        if path == "/api/public/apk/latest/download":
            self.handle_public_apk_download()
            return
        m_apk_dl = re.match(r"^/api/public/apk/download/(\d+)$", path)
        if m_apk_dl:
            self.handle_public_apk_download(int(m_apk_dl.group(1)))
            return
        if path == "/api/admin/auth/status":
            self.handle_admin_auth_status()
            return
        if path == "/api/admin/dashboard":
            admin = self.require_admin()
            if admin:
                self.handle_admin_dashboard(admin)
            return
        if path == "/api/admin/content":
            if self.require_admin():
                self.handle_admin_get_content()
            return
        if path == "/api/admin/services":
            if self.require_admin():
                self.handle_admin_list("services", "display_order ASC, id ASC")
            return
        if path == "/api/admin/projects":
            if self.require_admin():
                self.handle_admin_list("projects", "id DESC")
            return
        if path == "/api/admin/inquiries":
            if self.require_admin():
                self.handle_admin_list_inquiries(qs)
            return
        if path == "/api/admin/quotations":
            if self.require_admin():
                self.handle_admin_list("quotations", "id DESC")
            return
        if path == "/api/admin/apks":
            if self.require_apk_admin():
                self.send_json(200, {"success": True, "data": self.load_apk_releases_list()})
            return
        m = re.match(r"^/api/admin/apks/(\d+)/download$", path)
        if m:
            if self.require_apk_admin():
                self.handle_admin_download_apk(int(m.group(1)))
            return
        if path == "/api/admin/support":
            if self.require_admin():
                self.handle_admin_list_support(qs)
            return
        if path == "/api/admin/clients":
            if self.require_admin():
                self.handle_admin_list_clients()
            return
        if path == "/api/client/portal":
            client = self.require_client()
            if client:
                self.handle_client_portal(client)
            return

        super().do_GET()

    def do_POST(self):
        path = urllib.parse.urlparse(self.path).path

        if path == "/api/public/inquiries":
            self.handle_public_create_inquiry()
            return
        if path == "/api/public/support":
            self.handle_public_create_support()
            return
        if path == "/api/admin/setup":
            self.handle_admin_setup()
            return
        if path == "/api/admin/login":
            self.handle_admin_login()
            return
        if path == "/api/admin/recover":
            self.handle_admin_recover()
            return
        if path == "/api/admin/forgot-password/verify":
            self.handle_recovery_verify("admin")
            return
        if path == "/api/admin/forgot-password/reset":
            self.handle_recovery_reset("admin")
            return
        if path == "/api/admin/recovery-code":
            admin = self.require_apk_admin()
            if admin:
                self.handle_admin_update_recovery_code(admin)
            return
        if path == "/api/admin/logout":
            self.handle_admin_logout()
            return
        if path == "/api/admin/content/publish":
            if self.require_admin():
                self.handle_admin_publish_content()
            return
        if path == "/api/admin/services":
            if self.require_admin():
                self.handle_admin_save_service()
            return
        if path == "/api/admin/projects":
            if self.require_admin():
                self.handle_admin_save_project()
            return
        if path == "/api/admin/quotations":
            if self.require_admin():
                self.handle_admin_save_quotation()
            return
        if path == "/api/admin/apks":
            if self.require_apk_admin():
                self.handle_admin_upload_apk()
            return
        m = re.match(r"^/api/admin/apks/(\d+)/replace$", path)
        if m:
            if self.require_apk_admin():
                self.handle_admin_replace_apk(int(m.group(1)))
            return
        if path == "/api/admin/media":
            if self.require_admin():
                self.handle_admin_upload_media()
            return
        if path == "/api/admin/clients":
            if self.require_admin():
                self.handle_admin_save_client()
            return
        if path == "/api/client/login":
            self.handle_client_login()
            return
        if path == "/api/client/logout":
            self.handle_client_logout()
            return
        if path == "/api/client/forgot-password":
            self.handle_client_forgot_password()
            return
        if path == "/api/client/forgot-password/verify":
            self.handle_recovery_verify("client")
            return
        if path == "/api/client/forgot-password/reset":
            self.handle_recovery_reset("client")
            return
        if path == "/api/client/reset-password":
            self.handle_client_reset_password()
            return
        if path == "/api/client/support":
            client = self.require_client()
            if client:
                self.handle_client_create_support(client)
            return

        self.send_json(404, {"success": False, "error": "Endpoint not found"})

    def do_PUT(self):
        path = urllib.parse.urlparse(self.path).path
        admin = self.require_admin()
        if not admin:
            return

        if path == "/api/admin/content":
            self.handle_admin_save_content()
            return

        m = re.match(r"^/api/admin/services/(\d+)$", path)
        if m:
            self.handle_admin_save_service(int(m.group(1)))
            return

        m = re.match(r"^/api/admin/projects/(\d+)$", path)
        if m:
            self.handle_admin_save_project(int(m.group(1)))
            return

        m = re.match(r"^/api/admin/inquiries/(\d+)$", path)
        if m:
            self.handle_admin_update_inquiry(int(m.group(1)))
            return

        m = re.match(r"^/api/admin/quotations/(\d+)$", path)
        if m:
            self.handle_admin_save_quotation(int(m.group(1)))
            return

        m = re.match(r"^/api/admin/apks/(\d+)$", path)
        if m:
            if str(admin["role"]).lower() not in ("owner", "admin"):
                self.send_json(403, {"success": False, "error": "Owner or Admin privileges required for Application Management"})
                return
            self.handle_admin_update_apk(int(m.group(1)))
            return

        m = re.match(r"^/api/admin/support/(\d+)$", path)
        if m:
            self.handle_admin_update_support(int(m.group(1)))
            return

        m = re.match(r"^/api/admin/clients/(\d+)$", path)
        if m:
            self.handle_admin_save_client(int(m.group(1)))
            return

        self.send_json(404, {"success": False, "error": "Endpoint not found"})

    def do_DELETE(self):
        path = urllib.parse.urlparse(self.path).path
        admin = self.require_admin()
        if not admin:
            return

        for prefix, table in [
            ("services", "services"),
            ("projects", "projects"),
            ("inquiries", "inquiries"),
            ("quotations", "quotations"),
            ("apks", "apk_releases"),
            ("support", "support_requests"),
            ("clients", "client_accounts"),
        ]:
            m = re.match(rf"^/api/admin/{prefix}/(\d+)$", path)
            if m:
                if table == "apk_releases" and str(admin["role"]).lower() not in ("owner", "admin"):
                    self.send_json(403, {"success": False, "error": "Owner or Admin privileges required for Application Management"})
                    return
                item_id = int(m.group(1))
                conn = get_db()
                with conn:
                    if table == "apk_releases":
                        rows = self.load_apk_releases_list()
                        target = next((r for r in rows if int(r["id"]) == item_id), None)
                        if target:
                            fpath = APK_DIR / target["filename"]
                            if fpath.exists():
                                fpath.unlink()
                            if SUPABASE_CONFIG.is_configured():
                                try:
                                    SUPABASE_CLIENT.storage_delete(SUPABASE_CONFIG.bucket_apk, target["filename"])
                                except Exception:
                                    pass
                            self.save_apk_manifest([r for r in rows if int(r["id"]) != item_id])
                    conn.execute(f"DELETE FROM {table} WHERE id = ?", (item_id,))
                conn.close()
                self.send_json(200, {"success": True})
                return

        self.send_json(404, {"success": False, "error": "Endpoint not found"})

    # ---------- APK Release Storage Helpers ----------
    def normalize_apk_row(self, r: dict) -> dict:
        row = dict(r)
        version = str(row.get("version", "")).strip()
        row["id"] = int(row.get("id", 0))
        row["app_name"] = str(row.get("app_name") or "UniSpace Automation").strip()
        row["version"] = version
        row["version_code"] = int(row.get("version_code") or 1)
        row["release_title"] = str(row.get("release_title") or (f"v{version} Release" if version else "")).strip()
        row["description"] = str(row.get("description") or "").strip()
        row["release_notes"] = str(row.get("release_notes") or "").strip()
        row["filename"] = str(row.get("filename") or "").strip()
        row["file_size"] = int(row.get("file_size") or 0)
        row["download_count"] = int(row.get("download_count") or 0)
        row["is_latest"] = 1 if row.get("is_latest") else 0
        row["published"] = 1 if row.get("published") else 0
        row["uploaded_at"] = str(row.get("uploaded_at") or "")
        row["updated_at"] = str(row.get("updated_at") or row.get("uploaded_at") or "")
        return row

    def validate_apk_bytes(self, orig_name: str, data: bytes) -> tuple[bool, str]:
        if not orig_name.lower().endswith(".apk"):
            return False, "Invalid file extension. Only .apk files are allowed."
        if len(data) < 4 or data[:2] != b"PK":
            return False, "Invalid APK content. File is not a valid ZIP/APK archive."
        if len(data) > 100 * 1024 * 1024:
            return False, "APK file exceeds the 100 MB limit."
        try:
            with zipfile.ZipFile(io.BytesIO(data)) as zf:
                names = zf.namelist()
                if "AndroidManifest.xml" not in names:
                    return False, "Invalid APK archive: AndroidManifest.xml is missing."
        except Exception:
            return False, "Corrupt or invalid APK archive."
        return True, ""

    def load_apk_releases_list(self) -> list[dict]:
        if SUPABASE_CONFIG.is_configured():
            try:
                raw = SUPABASE_CLIENT.storage_download(SUPABASE_CONFIG.bucket_apk, "releases.json")
                data = json.loads(raw.decode("utf-8"))
                if isinstance(data, list):
                    normalized = [self.normalize_apk_row(r) for r in data]
                    return sorted(normalized, key=lambda r: int(r.get("id", 0)), reverse=True)
            except Exception:
                pass
        conn = get_db()
        rows = [self.normalize_apk_row(dict(r)) for r in conn.execute("SELECT * FROM apk_releases ORDER BY id DESC").fetchall()]
        conn.close()
        return rows

    def save_apk_manifest(self, rows: list[dict]) -> None:
        if not SUPABASE_CONFIG.is_configured():
            return
        normalized = [self.normalize_apk_row(r) for r in rows]
        SUPABASE_CLIENT.storage_upload(
            SUPABASE_CONFIG.bucket_apk,
            "releases.json",
            json.dumps(normalized, indent=2).encode("utf-8"),
            content_type="application/json",
        )

    def increment_apk_download_count(self, apk_id: int) -> None:
        try:
            conn = get_db()
            with conn:
                conn.execute("UPDATE apk_releases SET download_count = COALESCE(download_count, 0) + 1 WHERE id = ?", (apk_id,))
            conn.close()
        except Exception:
            pass
        if SUPABASE_CONFIG.is_configured():
            try:
                rows = self.load_apk_releases_list()
                changed = False
                for r in rows:
                    if int(r.get("id", 0)) == apk_id:
                        r["download_count"] = int(r.get("download_count", 0)) + 1
                        changed = True
                        break
                if changed:
                    self.save_apk_manifest(rows)
            except Exception:
                pass

    def serve_apk_row(self, row: dict) -> None:
        download_name = f'UniSpaceAutomation-v{row["version"]}.apk'
        fpath = APK_DIR / row["filename"]
        if fpath.exists():
            data = fpath.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "application/vnd.android.package-archive")
            self.send_header("Content-Disposition", f'attachment; filename="{download_name}"')
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return

        if SUPABASE_CONFIG.is_configured():
            public_url = SUPABASE_CLIENT.storage_public_url(
                SUPABASE_CONFIG.bucket_apk,
                row["filename"],
                download_filename=download_name,
            )
            self.send_response(302)
            self.send_header("Location", public_url)
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return

        self.send_json(404, {"success": False, "error": "Application is currently unavailable. Please check back later."})

    def get_latest_published_apk(self) -> dict | None:
        rows = self.load_apk_releases_list()
        for r in rows:
            if r.get("published") and r.get("is_latest"):
                return r
        for r in rows:
            if r.get("published"):
                return r
        return None

    # ---------- Public Handlers ----------
    def handle_public_site(self):
        conn = get_db()
        content_rows = conn.execute("SELECT key, published_value FROM website_content").fetchall()
        content = {r["key"]: r["published_value"] for r in content_rows}
        services = [
            dict(r)
            for r in conn.execute(
                "SELECT id, title, category, description, image_url, display_order FROM services WHERE published = 1 ORDER BY display_order ASC, id ASC"
            ).fetchall()
        ]
        projects = [
            dict(r)
            for r in conn.execute(
                "SELECT id, title, category, description, photo_url FROM projects WHERE published = 1 ORDER BY id DESC"
            ).fetchall()
        ]
        conn.close()
        latest_apk = self.get_latest_published_apk()
        self.send_json(
            200,
            {
                "success": True,
                "data": {
                    "content": content,
                    "services": services,
                    "projects": projects,
                    "latestApk": latest_apk,
                },
            },
        )

    def handle_public_apk_download(self, apk_id: int | None = None):
        rows = self.load_apk_releases_list()
        if apk_id is not None:
            row = next((r for r in rows if int(r.get("id", 0)) == apk_id and r.get("published")), None)
        else:
            row = self.get_latest_published_apk()
        if not row:
            self.send_json(404, {"success": False, "error": "Application is currently unavailable. Please check back later."})
            return

        self.increment_apk_download_count(int(row["id"]))
        self.serve_apk_row(row)

    def handle_admin_download_apk(self, apk_id: int):
        rows = self.load_apk_releases_list()
        row = next((r for r in rows if int(r.get("id", 0)) == apk_id), None)
        if not row:
            self.send_json(404, {"success": False, "error": "Release not found"})
            return
        self.serve_apk_row(row)

    def handle_public_create_inquiry(self):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        name = str(body.get("customer_name", "")).strip()
        email = str(body.get("email", "")).strip()
        if not name or "@" not in email:
            self.send_json(400, {"success": False, "error": "Valid customer name and email are required"})
            return

        ts = now_iso()
        history = json.dumps([{"status": "New", "note": "Submitted via public website", "at": ts}])
        conn = get_db()
        with conn:
            cur = conn.execute(
                """
                INSERT INTO inquiries (
                    customer_name, phone, email, property_type, location, rooms_count,
                    required_services, requirements, message, status, internal_notes, history_json, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'New', '', ?, ?, ?)
                """,
                (
                    name,
                    str(body.get("phone", "")).strip(),
                    email,
                    str(body.get("property_type", "Residential")).strip(),
                    str(body.get("location", "")).strip(),
                    int(body.get("rooms_count") or 0),
                    str(body.get("required_services", "")).strip(),
                    str(body.get("requirements", "")).strip(),
                    str(body.get("message", "")).strip(),
                    history,
                    ts,
                    ts,
                ),
            )
            new_id = cur.lastrowid
        conn.close()
        self.send_json(201, {"success": True, "data": {"id": new_id, "status": "New"}})

    def handle_public_create_support(self):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        name = str(body.get("name", "")).strip()
        email = str(body.get("email", "")).strip()
        message = str(body.get("message", "")).strip()
        if not name or "@" not in email or not message:
            self.send_json(400, {"success": False, "error": "Name, valid email, and message are required"})
            return
        ts = now_iso()
        conn = get_db()
        with conn:
            cur = conn.execute(
                """
                INSERT INTO support_requests (name, email, subject, message, status, admin_notes, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'New', '', ?, ?)
                """,
                (name, email, str(body.get("subject", "General Support")).strip(), message, ts, ts),
            )
            new_id = cur.lastrowid
        conn.close()
        self.send_json(201, {"success": True, "data": {"id": new_id}})

    # ---------- Admin Auth ----------
    def handle_admin_auth_status(self):
        conn = get_db()
        sync_env_owner_account(conn)
        conn.commit()
        count = conn.execute("SELECT COUNT(*) AS c FROM admin_accounts").fetchone()["c"]
        conn.close()
        token = self.get_session_token()
        admin = self.resolve_admin_from_token(token)
        self.send_json(200, {"success": True, "data": {"needsSetup": count == 0, "authenticated": admin is not None, "admin": admin}})

    def handle_admin_setup(self):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        name = str(body.get("name", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        password = str(body.get("password", ""))
        if not name or "@" not in email or len(password) < 8:
            self.send_json(400, {"success": False, "error": "Name, valid email, and password (8+ chars) required"})
            return

        conn = get_db()
        sync_env_owner_account(conn)
        count = conn.execute("SELECT COUNT(*) AS c FROM admin_accounts").fetchone()["c"]
        if count > 0:
            conn.close()
            self.send_json(403, {"success": False, "error": "Public admin registration is disabled. Owner account already exists."})
            return

        ts = now_iso()
        expires = int(time.time()) + 86400
        with conn:
            cur = conn.execute(
                "INSERT INTO admin_accounts (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'owner', ?)",
                (name, email, hash_password(password), ts),
            )
            admin_id = cur.lastrowid
            admin_info = {"id": admin_id, "name": name, "email": email, "role": "owner"}
            token = create_signed_admin_token(admin_info, expires)
            conn.execute(
                "INSERT INTO admin_sessions (token, admin_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                (token, admin_id, expires, ts),
            )
        conn.close()
        self.send_json(
            201,
            {"success": True, "data": {"admin": admin_info}},
            {"Set-Cookie": self.admin_cookie_header(token, 86400)},
        )

    def handle_admin_login(self):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        email = str(body.get("email", "")).strip().lower()
        password = str(body.get("password", ""))
        conn = get_db()
        sync_env_owner_account(conn)
        conn.commit()
        row = conn.execute("SELECT * FROM admin_accounts WHERE email = ?", (email,)).fetchone()
        if not row or not verify_password(password, row["password_hash"]):
            conn.close()
            self.send_json(401, {"success": False, "error": "Invalid administrator credentials"})
            return
        expires = int(time.time()) + 86400
        admin_info = {"id": row["id"], "name": row["name"], "email": row["email"], "role": row["role"]}
        token = create_signed_admin_token(admin_info, expires)
        with conn:
            conn.execute(
                "INSERT INTO admin_sessions (token, admin_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                (token, row["id"], expires, now_iso()),
            )
        conn.close()
        self.send_json(
            200,
            {"success": True, "data": {"admin": admin_info}},
            {"Set-Cookie": self.admin_cookie_header(token, 86400)},
        )

    def handle_admin_recover(self):
        configured_key = os.environ.get("WEBSITE_ADMIN_RECOVERY_KEY", "").strip()
        if not configured_key:
            self.send_json(403, {"success": False, "error": "Owner recovery key is not configured on the server"})
            return
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        provided_key = str(body.get("recovery_key", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        new_password = str(body.get("new_password", ""))
        if not provided_key or not hmac.compare_digest(provided_key, configured_key):
            self.send_json(403, {"success": False, "error": "Invalid recovery key"})
            return
        if "@" not in email or len(new_password) < 8:
            self.send_json(400, {"success": False, "error": "Valid email and new password (8+ chars) required"})
            return
        conn = get_db()
        row = conn.execute("SELECT id FROM admin_accounts WHERE email = ?", (email,)).fetchone()
        if not row:
            conn.close()
            self.send_json(404, {"success": False, "error": "Administrator account not found for that email"})
            return
        with conn:
            conn.execute("UPDATE admin_accounts SET password_hash = ? WHERE id = ?", (hash_password(new_password), row["id"]))
            conn.execute("DELETE FROM admin_sessions WHERE admin_id = ?", (row["id"],))
        conn.close()
        self.send_json(200, {"success": True, "data": {"message": "Owner password updated successfully."}})

    def _client_ip(self) -> str:
        fwd = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        if fwd:
            return fwd
        return str(self.client_address[0] if self.client_address else "unknown")

    def handle_recovery_verify(self, scope: str):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        email = str(body.get("email", "")).strip().lower()
        recovery_code = str(body.get("recovery_code", "")).strip()
        if "@" not in email or not recovery_code:
            self.send_json(400, {"success": False, "error": "Registered email address and recovery code are required"})
            return

        ip_addr = self._client_ip()
        now_ts = int(time.time())
        window_start = now_ts - 900  # 15 minutes
        conn = get_db()
        if scope == "admin":
            sync_env_owner_account(conn)
            conn.commit()

        failed_count = conn.execute(
            """
            SELECT COUNT(*) AS c FROM recovery_attempts
            WHERE scope = ? AND (identifier = ? OR ip_address = ?) AND success = 0 AND attempted_at >= ?
            """,
            (scope, email, ip_addr, window_start),
        ).fetchone()["c"]
        if failed_count >= 5:
            conn.close()
            self.send_json(429, {"success": False, "error": "Too many failed recovery attempts. Please wait 15 minutes before trying again."})
            return

        table = "admin_accounts" if scope == "admin" else "client_accounts"
        account = conn.execute(f"SELECT id, email FROM {table} WHERE email = ?", (email,)).fetchone()
        code_hash = get_recovery_code_hash(conn)
        code_ok = verify_password(recovery_code, code_hash)

        if not account or not code_ok:
            with conn:
                conn.execute(
                    "INSERT INTO recovery_attempts (scope, identifier, ip_address, success, attempted_at) VALUES (?, ?, ?, 0, ?)",
                    (scope, email, ip_addr, now_ts),
                )
            conn.close()
            self.send_json(401, {"success": False, "error": "Invalid email address or recovery code."})
            return

        with conn:
            conn.execute(
                "DELETE FROM recovery_attempts WHERE scope = ? AND (identifier = ? OR ip_address = ?) AND success = 0",
                (scope, email, ip_addr),
            )
            conn.execute(
                "INSERT INTO recovery_attempts (scope, identifier, ip_address, success, attempted_at) VALUES (?, ?, ?, 1, ?)",
                (scope, email, ip_addr, now_ts),
            )
        conn.close()
        reset_token = create_recovery_reset_token(scope, email)
        self.send_json(200, {"success": True, "data": {"resetToken": reset_token, "email": email, "scope": scope}})

    def handle_recovery_reset(self, scope: str):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        reset_token = str(body.get("reset_token", "")).strip()
        new_password = str(body.get("new_password", ""))
        confirm_password = str(body.get("confirm_password", ""))

        payload = verify_recovery_reset_token(reset_token, scope)
        if not payload:
            self.send_json(401, {"success": False, "error": "Recovery session expired or invalid. Please verify your recovery code again."})
            return
        if new_password != confirm_password:
            self.send_json(400, {"success": False, "error": "Passwords do not match."})
            return
        ok, err_msg = validate_strong_password(new_password)
        if not ok:
            self.send_json(400, {"success": False, "error": err_msg})
            return

        email = str(payload.get("email", "")).strip().lower()
        conn = get_db()
        if scope == "admin":
            row = conn.execute("SELECT id FROM admin_accounts WHERE email = ?", (email,)).fetchone()
            if not row:
                conn.close()
                self.send_json(404, {"success": False, "error": "Account not found."})
                return
            with conn:
                conn.execute("UPDATE admin_accounts SET password_hash = ? WHERE id = ?", (hash_password(new_password), row["id"]))
                conn.execute("DELETE FROM admin_sessions WHERE admin_id = ?", (row["id"],))
        else:
            row = conn.execute("SELECT id FROM client_accounts WHERE email = ?", (email,)).fetchone()
            if not row:
                conn.close()
                self.send_json(404, {"success": False, "error": "Account not found."})
                return
            with conn:
                conn.execute("UPDATE client_accounts SET password_hash = ?, updated_at = ? WHERE id = ?", (hash_password(new_password), now_iso(), row["id"]))
                conn.execute("DELETE FROM client_sessions WHERE client_account_id = ?", (row["id"],))
        conn.close()
        self.send_json(200, {"success": True, "data": {"message": "Password reset successfully. You can now sign in with your new password."}})

    def handle_admin_update_recovery_code(self, admin: dict):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        current_password = str(body.get("current_password", ""))
        new_code = str(body.get("new_recovery_code", "")).strip()
        if len(new_code) < 4:
            self.send_json(400, {"success": False, "error": "New recovery code must be at least 4 characters."})
            return
        conn = get_db()
        row = conn.execute("SELECT id, password_hash FROM admin_accounts WHERE id = ?", (admin["id"],)).fetchone()
        if not row or not verify_password(current_password, row["password_hash"]):
            conn.close()
            self.send_json(401, {"success": False, "error": "Current administrator password is incorrect."})
            return
        new_hash = hash_password(new_code)
        with conn:
            conn.execute(
                "INSERT INTO system_settings (key, value, updated_at) VALUES ('recovery_code_hash', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                (new_hash, now_iso()),
            )
        conn.close()
        self.send_json(200, {"success": True, "data": {"message": "Recovery code updated securely."}})

    def handle_admin_logout(self):
        token = self.get_session_token()
        if token:
            conn = get_db()
            with conn:
                conn.execute("DELETE FROM admin_sessions WHERE token = ?", (token,))
            conn.close()
        self.send_json(
            200,
            {"success": True},
            {"Set-Cookie": self.admin_cookie_header("", 0)},
        )

    # ---------- Admin Dashboard & CRUD ----------
    def handle_admin_dashboard(self, admin: sqlite3.Row):
        conn = get_db()
        total_inquiries = conn.execute("SELECT COUNT(*) AS c FROM inquiries").fetchone()["c"]
        new_inquiries = conn.execute("SELECT COUNT(*) AS c FROM inquiries WHERE status = 'New'").fetchone()["c"]
        under_review = conn.execute(
            "SELECT COUNT(*) AS c FROM inquiries WHERE status IN ('Contacted', 'Requirement Review')"
        ).fetchone()["c"]
        quotation_requests = conn.execute("SELECT COUNT(*) AS c FROM quotations").fetchone()["c"]
        approved_projects = conn.execute(
            "SELECT COUNT(*) AS c FROM inquiries WHERE status IN ('Approved', 'Installation Scheduled')"
        ).fetchone()["c"]
        completed_projects = conn.execute("SELECT COUNT(*) AS c FROM inquiries WHERE status = 'Completed'").fetchone()["c"]
        recent_messages = [
            dict(r)
            for r in conn.execute(
                "SELECT id, name, email, subject, status, created_at FROM support_requests ORDER BY id DESC LIMIT 5"
            ).fetchall()
        ]
        recent_content = [
            dict(r)
            for r in conn.execute(
                "SELECT key, updated_at FROM website_content ORDER BY updated_at DESC LIMIT 6"
            ).fetchall()
        ]
        status_breakdown = [
            dict(r)
            for r in conn.execute("SELECT status, COUNT(*) AS count FROM inquiries GROUP BY status").fetchall()
        ]
        conn.close()
        self.send_json(
            200,
            {
                "success": True,
                "data": {
                    "admin": {"name": admin["name"], "email": admin["email"], "role": admin["role"]},
                    "metrics": {
                        "totalInquiries": total_inquiries,
                        "newInquiries": new_inquiries,
                        "underReview": under_review,
                        "quotations": quotation_requests,
                        "approvedProjects": approved_projects,
                        "completedProjects": completed_projects,
                    },
                    "statusBreakdown": status_breakdown,
                    "recentMessages": recent_messages,
                    "recentContent": recent_content,
                },
            },
        )

    def handle_admin_get_content(self):
        conn = get_db()
        rows = conn.execute("SELECT key, draft_value, published_value, updated_at FROM website_content").fetchall()
        conn.close()
        self.send_json(200, {"success": True, "data": {r["key"]: dict(r) for r in rows}})

    def handle_admin_save_content(self):
        body = self.read_json_body()
        if not body or not isinstance(body.get("updates"), dict):
            self.send_json(400, {"success": False, "error": "Expected updates object"})
            return
        ts = now_iso()
        publish_now = bool(body.get("publish", False))
        conn = get_db()
        with conn:
            for k, v in body["updates"].items():
                val = str(v)
                if publish_now:
                    conn.execute(
                        """
                        INSERT INTO website_content (key, draft_value, published_value, updated_at)
                        VALUES (?, ?, ?, ?)
                        ON CONFLICT(key) DO UPDATE SET draft_value=excluded.draft_value, published_value=excluded.published_value, updated_at=excluded.updated_at
                        """,
                        (k, val, val, ts),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO website_content (key, draft_value, published_value, updated_at)
                        VALUES (?, ?, '', ?)
                        ON CONFLICT(key) DO UPDATE SET draft_value=excluded.draft_value, updated_at=excluded.updated_at
                        """,
                        (k, val, ts),
                    )
        conn.close()
        self.send_json(200, {"success": True})

    def handle_admin_publish_content(self):
        ts = now_iso()
        conn = get_db()
        with conn:
            conn.execute("UPDATE website_content SET published_value = draft_value, updated_at = ?", (ts,))
        conn.close()
        self.send_json(200, {"success": True})

    def handle_admin_list(self, table: str, order_by: str):
        conn = get_db()
        rows = [dict(r) for r in conn.execute(f"SELECT * FROM {table} ORDER BY {order_by}").fetchall()]
        conn.close()
        self.send_json(200, {"success": True, "data": rows})

    def handle_admin_save_service(self, service_id: int | None = None):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        title = str(body.get("title", "")).strip()
        category = str(body.get("category", "Residential")).strip()
        description = str(body.get("description", "")).strip()
        if not title or not description:
            self.send_json(400, {"success": False, "error": "Title and description are required"})
            return
        image_url = str(body.get("image_url", "")).strip()
        display_order = int(body.get("display_order") or 0)
        published = 1 if body.get("published", True) else 0
        ts = now_iso()
        conn = get_db()
        with conn:
            if service_id is None:
                cur = conn.execute(
                    "INSERT INTO services (title, category, description, image_url, display_order, published, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (title, category, description, image_url, display_order, published, ts),
                )
                service_id = cur.lastrowid
            else:
                conn.execute(
                    "UPDATE services SET title=?, category=?, description=?, image_url=?, display_order=?, published=?, updated_at=? WHERE id=?",
                    (title, category, description, image_url, display_order, published, ts, service_id),
                )
        conn.close()
        self.send_json(200, {"success": True, "data": {"id": service_id}})

    def handle_admin_save_project(self, project_id: int | None = None):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        title = str(body.get("title", "")).strip()
        category = str(body.get("category", "Residential")).strip()
        description = str(body.get("description", "")).strip()
        if not title or not description:
            self.send_json(400, {"success": False, "error": "Title and description are required"})
            return
        photo_url = str(body.get("photo_url", "")).strip()
        published = 1 if body.get("published", True) else 0
        ts = now_iso()
        conn = get_db()
        with conn:
            if project_id is None:
                cur = conn.execute(
                    "INSERT INTO projects (title, category, description, photo_url, published, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (title, category, description, photo_url, published, ts),
                )
                project_id = cur.lastrowid
            else:
                conn.execute(
                    "UPDATE projects SET title=?, category=?, description=?, photo_url=?, published=?, updated_at=? WHERE id=?",
                    (title, category, description, photo_url, published, ts, project_id),
                )
        conn.close()
        self.send_json(200, {"success": True, "data": {"id": project_id}})

    def handle_admin_list_inquiries(self, qs: dict):
        status = qs.get("status", [""])[0].strip()
        search = qs.get("q", [""])[0].strip().lower()
        sort_dir = "ASC" if qs.get("sort", ["desc"])[0].lower() == "asc" else "DESC"
        conn = get_db()
        rows = [dict(r) for r in conn.execute(f"SELECT * FROM inquiries ORDER BY id {sort_dir}").fetchall()]
        conn.close()
        if status:
            rows = [r for r in rows if r["status"] == status]
        if search:
            rows = [
                r
                for r in rows
                if search in r["customer_name"].lower()
                or search in r["email"].lower()
                or search in r["phone"].lower()
                or search in r["location"].lower()
            ]
        self.send_json(200, {"success": True, "data": rows})

    def handle_admin_update_inquiry(self, inquiry_id: int):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        conn = get_db()
        row = conn.execute("SELECT * FROM inquiries WHERE id = ?", (inquiry_id,)).fetchone()
        if not row:
            conn.close()
            self.send_json(404, {"success": False, "error": "Inquiry not found"})
            return
        status = str(body.get("status", row["status"])).strip()
        if status not in INQUIRY_STATUSES:
            conn.close()
            self.send_json(400, {"success": False, "error": "Invalid inquiry status"})
            return
        notes = str(body.get("internal_notes", row["internal_notes"]))
        history = json.loads(row["history_json"] or "[]")
        ts = now_iso()
        if status != row["status"] or notes != row["internal_notes"]:
            history.append({"status": status, "note": notes[:140] or "Updated by admin", "at": ts})
        with conn:
            conn.execute(
                "UPDATE inquiries SET status=?, internal_notes=?, history_json=?, updated_at=? WHERE id=?",
                (status, notes, json.dumps(history), ts, inquiry_id),
            )
        conn.close()
        self.send_json(200, {"success": True})

    def handle_admin_save_quotation(self, quote_id: int | None = None):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        customer_name = str(body.get("customer_name", "")).strip()
        customer_email = str(body.get("customer_email", "")).strip()
        reqs = str(body.get("project_requirements", "")).strip()
        services = str(body.get("service_details", "")).strip()
        status = str(body.get("status", "Draft")).strip()
        if not customer_name or "@" not in customer_email or not reqs or not services:
            self.send_json(400, {"success": False, "error": "Customer details, requirements, and service details are required"})
            return
        if status not in QUOTATION_STATUSES:
            self.send_json(400, {"success": False, "error": "Invalid quotation status"})
            return
        ts = now_iso()
        inquiry_id = body.get("inquiry_id") or None
        conn = get_db()
        with conn:
            if quote_id is None:
                qnum = f"AEQ-{int(time.time())}-{secrets.randbelow(900)+100}"
                cur = conn.execute(
                    """
                    INSERT INTO quotations (
                        quote_number, inquiry_id, customer_name, customer_email, customer_phone,
                        project_requirements, service_details, optional_amount, notes, validity_date,
                        status, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        qnum,
                        inquiry_id,
                        customer_name,
                        customer_email,
                        str(body.get("customer_phone", "")).strip(),
                        reqs,
                        services,
                        str(body.get("optional_amount", "")).strip(),
                        str(body.get("notes", "")).strip(),
                        str(body.get("validity_date", "")).strip(),
                        status,
                        ts,
                        ts,
                    ),
                )
                quote_id = cur.lastrowid
            else:
                conn.execute(
                    """
                    UPDATE quotations SET
                        inquiry_id=?, customer_name=?, customer_email=?, customer_phone=?,
                        project_requirements=?, service_details=?, optional_amount=?, notes=?,
                        validity_date=?, status=?, updated_at=?
                    WHERE id=?
                    """,
                    (
                        inquiry_id,
                        customer_name,
                        customer_email,
                        str(body.get("customer_phone", "")).strip(),
                        reqs,
                        services,
                        str(body.get("optional_amount", "")).strip(),
                        str(body.get("notes", "")).strip(),
                        str(body.get("validity_date", "")).strip(),
                        status,
                        ts,
                        quote_id,
                    ),
                )
        conn.close()
        self.send_json(200, {"success": True, "data": {"id": quote_id}})

    def handle_admin_upload_apk(self):
        parsed = self.parse_multipart()
        if not parsed:
            self.send_json(400, {"success": False, "error": "Multipart form data with APK file is required"})
            return
        fields, files = parsed
        apk_file = files.get("apk")
        app_name = fields.get("app_name", "UniSpace Automation").strip() or "UniSpace Automation"
        version = fields.get("version", "").strip()
        try:
            version_code = int(fields.get("version_code", "1").strip() or "1")
        except ValueError:
            self.send_json(400, {"success": False, "error": "Version Code must be an integer"})
            return
        if version_code < 1:
            self.send_json(400, {"success": False, "error": "Version Code must be at least 1"})
            return
        release_title = fields.get("release_title", "").strip() or f"v{version} Release"
        if not apk_file or not version:
            self.send_json(400, {"success": False, "error": "Version Name and .apk file are required"})
            return

        orig_name = apk_file["filename"]
        data = apk_file["data"]
        ok, err_msg = self.validate_apk_bytes(orig_name, data)
        if not ok:
            self.send_json(400, {"success": False, "error": err_msg})
            return

        existing = self.load_apk_releases_list()
        if any(r.get("version", "").lower() == version.lower() and int(r.get("version_code", 0)) == version_code for r in existing):
            self.send_json(409, {"success": False, "error": f"Duplicate release: v{version} (code {version_code}) already exists."})
            return

        safe_ver = re.sub(r"[^a-zA-Z0-9._-]", "_", version)
        stored_name = f"unispace-automation-{safe_ver}-{int(time.time())}.apk"
        (APK_DIR / stored_name).write_bytes(data)

        published = 1 if fields.get("published", "true").lower() == "true" else 0
        requested_latest = 1 if fields.get("is_latest", "true").lower() == "true" else 0
        is_latest = 1 if (published and requested_latest) else 0
        ts = now_iso()

        manifest_id = None
        if SUPABASE_CONFIG.is_configured():
            SUPABASE_CLIENT.storage_upload(
                SUPABASE_CONFIG.bucket_apk,
                stored_name,
                data,
                content_type="application/vnd.android.package-archive",
            )
            if is_latest:
                for item in existing:
                    item["is_latest"] = 0
            manifest_id = max([int(item.get("id", 0)) for item in existing], default=0) + 1
            new_row = self.normalize_apk_row({
                "id": manifest_id,
                "app_name": app_name,
                "version": version,
                "version_code": version_code,
                "release_title": release_title,
                "description": fields.get("description", "").strip(),
                "release_notes": fields.get("release_notes", "").strip(),
                "filename": stored_name,
                "file_size": len(data),
                "download_count": 0,
                "is_latest": is_latest,
                "published": published,
                "uploaded_at": ts,
                "updated_at": ts,
            })
            self.save_apk_manifest([new_row] + existing)

        conn = get_db()
        with conn:
            if is_latest:
                conn.execute("UPDATE apk_releases SET is_latest = 0")
            cur = conn.execute(
                """
                INSERT INTO apk_releases (app_name, version, version_code, release_title, description, release_notes, filename, file_size, download_count, is_latest, published, uploaded_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)
                """,
                (
                    app_name,
                    version,
                    version_code,
                    release_title,
                    fields.get("description", "").strip(),
                    fields.get("release_notes", "").strip(),
                    stored_name,
                    len(data),
                    is_latest,
                    published,
                    ts,
                    ts,
                ),
            )
            new_id = manifest_id if manifest_id is not None else cur.lastrowid
        conn.close()
        self.send_json(201, {"success": True, "data": {"id": new_id, "filename": stored_name, "size": len(data)}})

    def handle_admin_replace_apk(self, apk_id: int):
        parsed = self.parse_multipart()
        if not parsed:
            self.send_json(400, {"success": False, "error": "Multipart form data with APK file is required"})
            return
        _, files = parsed
        apk_file = files.get("apk")
        if not apk_file:
            self.send_json(400, {"success": False, "error": "Replacement .apk file is required"})
            return
        rows = self.load_apk_releases_list()
        target = next((r for r in rows if int(r.get("id", 0)) == apk_id), None)
        if not target:
            self.send_json(404, {"success": False, "error": "Release not found"})
            return

        orig_name = apk_file["filename"]
        data = apk_file["data"]
        ok, err_msg = self.validate_apk_bytes(orig_name, data)
        if not ok:
            self.send_json(400, {"success": False, "error": err_msg})
            return

        old_filename = target.get("filename", "")
        safe_ver = re.sub(r"[^a-zA-Z0-9._-]", "_", target["version"])
        new_filename = f"unispace-automation-{safe_ver}-{int(time.time())}.apk"
        (APK_DIR / new_filename).write_bytes(data)
        ts = now_iso()

        if SUPABASE_CONFIG.is_configured():
            SUPABASE_CLIENT.storage_upload(
                SUPABASE_CONFIG.bucket_apk,
                new_filename,
                data,
                content_type="application/vnd.android.package-archive",
            )
            if old_filename and old_filename != new_filename:
                try:
                    SUPABASE_CLIENT.storage_delete(SUPABASE_CONFIG.bucket_apk, old_filename)
                except Exception:
                    pass
            for r in rows:
                if int(r.get("id", 0)) == apk_id:
                    r["filename"] = new_filename
                    r["file_size"] = len(data)
                    r["updated_at"] = ts
            self.save_apk_manifest(rows)

        if old_filename and old_filename != new_filename:
            old_path = APK_DIR / old_filename
            if old_path.exists():
                old_path.unlink()

        conn = get_db()
        with conn:
            conn.execute(
                "UPDATE apk_releases SET filename = ?, file_size = ?, updated_at = ? WHERE id = ?",
                (new_filename, len(data), ts, apk_id),
            )
        conn.close()
        self.send_json(200, {"success": True, "data": {"id": apk_id, "filename": new_filename, "file_size": len(data)}})

    def handle_admin_update_apk(self, apk_id: int):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        rows = self.load_apk_releases_list()
        target = next((r for r in rows if int(r.get("id", 0)) == apk_id), None)
        if not target:
            self.send_json(404, {"success": False, "error": "Release not found"})
            return

        app_name = str(body.get("app_name", target.get("app_name", "UniSpace Automation"))).strip() or "UniSpace Automation"
        version = str(body.get("version", target.get("version", ""))).strip()
        try:
            version_code = int(body.get("version_code", target.get("version_code", 1)))
        except (TypeError, ValueError):
            self.send_json(400, {"success": False, "error": "Version Code must be an integer"})
            return
        if not version or version_code < 1:
            self.send_json(400, {"success": False, "error": "Valid Version Name and Version Code are required"})
            return

        if any(
            int(r.get("id", 0)) != apk_id
            and r.get("version", "").lower() == version.lower()
            and int(r.get("version_code", 0)) == version_code
            for r in rows
        ):
            self.send_json(409, {"success": False, "error": f"Duplicate release: v{version} (code {version_code}) already exists."})
            return

        published = 1 if body.get("published", target["published"]) else 0
        requested_latest = 1 if body.get("is_latest", target["is_latest"]) else 0
        if not published:
            is_latest = 0
        elif body.get("published") is True and not any(int(r.get("id", 0)) != apk_id and r.get("published") and r.get("is_latest") for r in rows):
            is_latest = 1
        else:
            is_latest = requested_latest

        release_title = str(body.get("release_title", target.get("release_title", ""))).strip()
        description = str(body.get("description", target.get("description", ""))).strip()
        release_notes = str(body.get("release_notes", target.get("release_notes", ""))).strip()
        ts = now_iso()

        if SUPABASE_CONFIG.is_configured():
            for r in rows:
                if is_latest:
                    r["is_latest"] = 0
                if int(r.get("id", 0)) == apk_id:
                    r["app_name"] = app_name
                    r["version"] = version
                    r["version_code"] = version_code
                    r["release_title"] = release_title
                    r["is_latest"] = is_latest
                    r["published"] = published
                    r["description"] = description
                    r["release_notes"] = release_notes
                    r["updated_at"] = ts
            self.save_apk_manifest(rows)

        conn = get_db()
        with conn:
            if is_latest:
                conn.execute("UPDATE apk_releases SET is_latest = 0")
            conn.execute(
                """
                UPDATE apk_releases
                SET app_name = ?, version = ?, version_code = ?, release_title = ?,
                    is_latest = ?, published = ?, description = ?, release_notes = ?, updated_at = ?
                WHERE id = ?
                """,
                (app_name, version, version_code, release_title, is_latest, published, description, release_notes, ts, apk_id),
            )
        conn.close()
        self.send_json(200, {"success": True})

    def handle_admin_upload_media(self):
        parsed = self.parse_multipart()
        if not parsed:
            self.send_json(400, {"success": False, "error": "Multipart image upload required"})
            return
        _, files = parsed
        img = files.get("image")
        if not img:
            self.send_json(400, {"success": False, "error": "Image file missing"})
            return
        ext = pathlib.Path(img["filename"]).suffix.lower()
        if ext not in {".png", ".jpg", ".jpeg", ".webp"}:
            self.send_json(400, {"success": False, "error": "Allowed image formats: PNG, JPG, WEBP"})
            return
        stored_name = f"media-{int(time.time())}-{secrets.token_hex(4)}{ext}"
        (MEDIA_DIR / stored_name).write_bytes(img["data"])
        self.send_json(201, {"success": True, "data": {"url": f"/uploads/media/{stored_name}"}})

    def handle_admin_list_support(self, qs: dict):
        status = qs.get("status", [""])[0].strip()
        search = qs.get("q", [""])[0].strip().lower()
        conn = get_db()
        rows = [dict(r) for r in conn.execute("SELECT * FROM support_requests ORDER BY id DESC").fetchall()]
        conn.close()
        if status:
            rows = [r for r in rows if r["status"] == status]
        if search:
            rows = [
                r
                for r in rows
                if search in r["name"].lower() or search in r["email"].lower() or search in r["message"].lower()
            ]
        self.send_json(200, {"success": True, "data": rows})

    def handle_admin_update_support(self, req_id: int):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        conn = get_db()
        row = conn.execute("SELECT * FROM support_requests WHERE id = ?", (req_id,)).fetchone()
        if not row:
            conn.close()
            self.send_json(404, {"success": False, "error": "Support request not found"})
            return
        status = str(body.get("status", row["status"])).strip()
        if status not in SUPPORT_STATUSES:
            conn.close()
            self.send_json(400, {"success": False, "error": "Invalid support status"})
            return
        with conn:
            conn.execute(
                "UPDATE support_requests SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?",
                (status, str(body.get("admin_notes", row["admin_notes"])), now_iso(), req_id),
            )
        conn.close()
        self.send_json(200, {"success": True})

    # ---------- Admin Client Account Management ----------
    def handle_admin_list_clients(self):
        conn = get_db()
        rows = [
            dict(r)
            for r in conn.execute(
                "SELECT id, client_id, full_name, email, phone, location, installation_details, status, created_at, updated_at FROM client_accounts ORDER BY id DESC"
            ).fetchall()
        ]
        conn.close()
        self.send_json(200, {"success": True, "data": rows})

    def handle_admin_save_client(self, account_id: int | None = None):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        client_id = str(body.get("client_id", "")).strip()
        full_name = str(body.get("full_name", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        status = str(body.get("status", "Active")).strip()
        if status not in CLIENT_STATUSES:
            self.send_json(400, {"success": False, "error": "Invalid client account status"})
            return
        if not client_id or not full_name or "@" not in email:
            self.send_json(400, {"success": False, "error": "Unique Client ID, full name, and valid email are required"})
            return

        phone = str(body.get("phone", "")).strip()
        location = str(body.get("location", "")).strip()
        installation_details = str(body.get("installation_details", "")).strip()
        password = str(body.get("password", ""))
        ts = now_iso()
        conn = get_db()
        try:
            with conn:
                if account_id is None:
                    if len(password) < 8:
                        conn.close()
                        self.send_json(400, {"success": False, "error": "Initial password must be at least 8 characters"})
                        return
                    cur = conn.execute(
                        """
                        INSERT INTO client_accounts (
                            client_id, full_name, email, phone, location, installation_details, password_hash, status, created_at, updated_at
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (client_id, full_name, email, phone, location, installation_details, hash_password(password), status, ts, ts),
                    )
                    account_id = cur.lastrowid
                else:
                    if password:
                        if len(password) < 8:
                            conn.close()
                            self.send_json(400, {"success": False, "error": "New password must be at least 8 characters"})
                            return
                        conn.execute(
                            """
                            UPDATE client_accounts SET
                                client_id=?, full_name=?, email=?, phone=?, location=?, installation_details=?, password_hash=?, status=?, updated_at=?
                            WHERE id=?
                            """,
                            (client_id, full_name, email, phone, location, installation_details, hash_password(password), status, ts, account_id),
                        )
                        conn.execute("DELETE FROM client_sessions WHERE client_account_id = ?", (account_id,))
                    else:
                        conn.execute(
                            """
                            UPDATE client_accounts SET
                                client_id=?, full_name=?, email=?, phone=?, location=?, installation_details=?, status=?, updated_at=?
                            WHERE id=?
                            """,
                            (client_id, full_name, email, phone, location, installation_details, status, ts, account_id),
                        )
        except sqlite3.IntegrityError:
            conn.close()
            self.send_json(409, {"success": False, "error": "Client ID or Email Address is already assigned to another client"})
            return
        conn.close()
        self.send_json(200, {"success": True, "data": {"id": account_id, "client_id": client_id}})

    # ---------- Client Portal Auth & Isolated Workspace ----------
    def handle_client_login(self):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        client_id = str(body.get("client_id", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        password = str(body.get("password", ""))
        if not client_id or "@" not in email or not password:
            self.send_json(400, {"success": False, "error": "Unique Client ID, Email Address, and Password are all required"})
            return

        conn = get_db()
        row = conn.execute(
            "SELECT * FROM client_accounts WHERE client_id = ? AND LOWER(email) = ?",
            (client_id, email),
        ).fetchone()
        if not row or not verify_password(password, row["password_hash"]):
            conn.close()
            self.send_json(401, {"success": False, "error": "Invalid Unique Client ID, Email Address, or Password"})
            return
        if row["status"] != "Active":
            conn.close()
            self.send_json(403, {"success": False, "error": f"Your client account is currently {row['status']}. Please contact support."})
            return

        token = secrets.token_urlsafe(32)
        expires = int(time.time()) + 86400
        with conn:
            conn.execute(
                "INSERT INTO client_sessions (token, client_account_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
                (token, row["id"], expires, now_iso()),
            )
        conn.close()
        self.send_json(
            200,
            {
                "success": True,
                "data": {
                    "client": {
                        "client_id": row["client_id"],
                        "full_name": row["full_name"],
                        "email": row["email"],
                        "status": row["status"],
                    }
                },
            },
            {"Set-Cookie": f"aetheris_client_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400"},
        )

    def handle_client_logout(self):
        token = self.get_client_session_token()
        if token:
            conn = get_db()
            with conn:
                conn.execute("DELETE FROM client_sessions WHERE token = ?", (token,))
            conn.close()
        self.send_json(
            200,
            {"success": True},
            {"Set-Cookie": "aetheris_client_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"},
        )

    def handle_client_forgot_password(self):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        client_id = str(body.get("client_id", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        if not client_id or "@" not in email:
            self.send_json(400, {"success": False, "error": "Unique Client ID and Email Address are required"})
            return
        conn = get_db()
        row = conn.execute(
            "SELECT id, status FROM client_accounts WHERE client_id = ? AND LOWER(email) = ?",
            (client_id, email),
        ).fetchone()
        if not row or row["status"] != "Active":
            conn.close()
            self.send_json(404, {"success": False, "error": "No active client account matched that Client ID and Email"})
            return
        reset_token = secrets.token_urlsafe(12)
        with conn:
            conn.execute(
                "INSERT INTO client_password_resets (token, client_account_id, expires_at, used) VALUES (?, ?, ?, 0)",
                (reset_token, row["id"], int(time.time()) + 900),
            )
        conn.close()
        self.send_json(
            200,
            {
                "success": True,
                "data": {
                    "resetToken": reset_token,
                    "message": "One-time reset token generated (valid for 15 minutes)."
                },
            },
        )

    def handle_client_reset_password(self):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        token = str(body.get("reset_token", "")).strip()
        client_id = str(body.get("client_id", "")).strip()
        email = str(body.get("email", "")).strip().lower()
        new_password = str(body.get("new_password", ""))
        if not token or not client_id or "@" not in email or len(new_password) < 8:
            self.send_json(400, {"success": False, "error": "Reset token, Client ID, Email, and new password (8+ chars) are required"})
            return

        conn = get_db()
        row = conn.execute(
            """
            SELECT r.token, r.expires_at, r.used, c.id AS client_pk, c.client_id, c.email
            FROM client_password_resets r
            JOIN client_accounts c ON c.id = r.client_account_id
            WHERE r.token = ?
            """,
            (token,),
        ).fetchone()
        if (
            not row
            or row["used"] == 1
            or row["expires_at"] < int(time.time())
            or row["client_id"] != client_id
            or row["email"].lower() != email
        ):
            conn.close()
            self.send_json(400, {"success": False, "error": "Invalid or expired password reset token"})
            return

        with conn:
            conn.execute(
                "UPDATE client_accounts SET password_hash = ?, updated_at = ? WHERE id = ?",
                (hash_password(new_password), now_iso(), row["client_pk"]),
            )
            conn.execute("UPDATE client_password_resets SET used = 1 WHERE token = ?", (token,))
            conn.execute("DELETE FROM client_sessions WHERE client_account_id = ?", (row["client_pk"],))
        conn.close()
        self.send_json(200, {"success": True})

    def handle_client_portal(self, client: sqlite3.Row):
        conn = get_db()
        email_lower = client["email"].lower()
        inquiries = [
            dict(r)
            for r in conn.execute(
                "SELECT id, property_type, location, rooms_count, required_services, requirements, status, created_at, updated_at FROM inquiries WHERE LOWER(email) = ? ORDER BY id DESC",
                (email_lower,),
            ).fetchall()
        ]
        quotations = [
            dict(r)
            for r in conn.execute(
                "SELECT id, quote_number, project_requirements, service_details, optional_amount, notes, validity_date, status, created_at FROM quotations WHERE LOWER(customer_email) = ? ORDER BY id DESC",
                (email_lower,),
            ).fetchall()
        ]
        support = [
            dict(r)
            for r in conn.execute(
                "SELECT id, subject, message, status, admin_notes, created_at FROM support_requests WHERE LOWER(email) = ? ORDER BY id DESC",
                (email_lower,),
            ).fetchall()
        ]
        conn.close()
        latest_apk = self.get_latest_published_apk()
        self.send_json(
            200,
            {
                "success": True,
                "data": {
                    "account": {
                        "client_id": client["client_id"],
                        "full_name": client["full_name"],
                        "email": client["email"],
                        "phone": client["phone"],
                        "location": client["location"],
                        "installation_details": client["installation_details"],
                        "status": client["status"],
                    },
                    "inquiries": inquiries,
                    "quotations": quotations,
                    "supportRequests": support,
                    "latestApk": latest_apk,
                },
            },
        )

    def handle_client_create_support(self, client: sqlite3.Row):
        body = self.read_json_body()
        if not body:
            self.send_json(400, {"success": False, "error": "Invalid JSON body"})
            return
        subject = str(body.get("subject", "Client Portal Support")).strip()
        message = str(body.get("message", "")).strip()
        if not message:
            self.send_json(400, {"success": False, "error": "Support message is required"})
            return
        ts = now_iso()
        conn = get_db()
        with conn:
            cur = conn.execute(
                "INSERT INTO support_requests (name, email, subject, message, status, admin_notes, created_at, updated_at) VALUES (?, ?, ?, ?, 'New', '', ?, ?)",
                (client["full_name"], client["email"], subject, message, ts, ts),
            )
            new_id = cur.lastrowid
        conn.close()
        self.send_json(201, {"success": True, "data": {"id": new_id}})


if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", "8080"))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), AetherisHandler)
    print(f"UniSpace Automation Server listening on http://127.0.0.1:{port}", flush=True)
    server.serve_forever()
