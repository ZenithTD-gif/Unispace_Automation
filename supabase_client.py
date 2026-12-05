"""
UniSpace Automation — Server-Side Website Supabase Client (Phase 1 Preparation)

Uses Python standard library only (urllib.request) so website/server.py remains
dependency-free. Never exposes service_role credentials to browser clients.
"""
from __future__ import annotations

import dataclasses
import json
import os
import pathlib
import urllib.error
import urllib.parse
import urllib.request
from typing import Any


def load_website_env(env_path: pathlib.Path) -> None:
    """Safely load KEY=VALUE pairs from website/.env without overwriting existing OS env vars."""
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ.setdefault(key, value)


@dataclasses.dataclass(frozen=True)
class WebsiteSupabaseConfig:
    url: str
    anon_key: str
    service_role_key: str
    storage_backend: str
    bucket_public_media: str
    bucket_apk: str
    bucket_quotations: str
    bucket_support: str

    @classmethod
    def from_env(cls) -> "WebsiteSupabaseConfig":
        backend = os.environ.get("WEBSITE_STORAGE_BACKEND", "sqlite").strip().lower()
        if backend not in ("sqlite", "supabase"):
            backend = "sqlite"
        return cls(
            url=os.environ.get("WEBSITE_SUPABASE_URL", "").strip().rstrip("/"),
            anon_key=os.environ.get("WEBSITE_SUPABASE_ANON_KEY", "").strip(),
            service_role_key=os.environ.get("WEBSITE_SUPABASE_SERVICE_ROLE_KEY", "").strip(),
            storage_backend=backend,
            bucket_public_media=os.environ.get("WEBSITE_SUPABASE_BUCKET_PUBLIC_MEDIA", "unispace-public-media").strip(),
            bucket_apk=os.environ.get("WEBSITE_SUPABASE_BUCKET_APK", "unispace-apk-releases").strip(),
            bucket_quotations=os.environ.get("WEBSITE_SUPABASE_BUCKET_QUOTATIONS", "unispace-private-quotations").strip(),
            bucket_support=os.environ.get("WEBSITE_SUPABASE_BUCKET_SUPPORT", "unispace-support-attachments").strip(),
        )

    def is_configured(self) -> bool:
        return bool(
            self.url.startswith("https://")
            and "your-website-project-ref" not in self.url
            and self.anon_key
            and self.service_role_key
        )

    def safe_status(self) -> dict[str, Any]:
        """Non-sensitive status summary safe for server logs and health checks."""
        return {
            "storageBackend": self.storage_backend,
            "supabaseConfigured": self.is_configured(),
        }


class SupabaseClientError(RuntimeError):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


class WebsiteSupabaseClient:
    """Server-side REST, RPC, Auth, and Storage adapter for the Website Supabase project."""

    def __init__(self, config: WebsiteSupabaseConfig):
        self.config = config

    def _require_configured(self, require_service_role: bool = False) -> None:
        if not self.config.url or not self.config.anon_key:
            raise SupabaseClientError(503, "Website Supabase URL and anon key are not configured.")
        if require_service_role and not self.config.service_role_key:
            raise SupabaseClientError(503, "Website Supabase service-role key is not configured.")

    def _request(
        self,
        method: str,
        path: str,
        *,
        body: bytes | None = None,
        headers: dict[str, str] | None = None,
        use_service_role: bool = False,
        bearer_token: str | None = None,
    ) -> tuple[int, Any]:
        self._require_configured(require_service_role=use_service_role)
        api_key = self.config.service_role_key if use_service_role else self.config.anon_key
        req_headers: dict[str, str] = {"apikey": api_key}
        if bearer_token:
            req_headers["Authorization"] = f"Bearer {bearer_token}"
        elif api_key.startswith("eyJ"):
            req_headers["Authorization"] = f"Bearer {api_key}"
        if headers:
            req_headers.update(headers)
        req = urllib.request.Request(
            f"{self.config.url}{path}",
            data=body,
            headers=req_headers,
            method=method,
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                raw = resp.read().decode("utf-8")
                return resp.status, (json.loads(raw) if raw else None)
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8", errors="replace")
            try:
                parsed = json.loads(raw)
                msg = parsed.get("message") or parsed.get("msg") or parsed.get("error_description") or parsed.get("error") or raw
            except Exception:
                msg = raw or f"Supabase HTTP {err.code}"
            raise SupabaseClientError(err.code, str(msg))

    # ---- PostgREST Table & RPC Helpers ----
    def rest(
        self,
        method: str,
        table: str,
        *,
        query: dict[str, str] | None = None,
        payload: Any = None,
        use_service_role: bool = False,
        bearer_token: str | None = None,
        prefer_return: bool = True,
    ) -> Any:
        qs = f"?{urllib.parse.urlencode(query)}" if query else ""
        hdrs: dict[str, str] = {"Content-Type": "application/json"}
        if prefer_return and method in ("POST", "PATCH"):
            hdrs["Prefer"] = "return=representation"
        body = json.dumps(payload).encode("utf-8") if payload is not None else None
        _, data = self._request(
            method,
            f"/rest/v1/{table}{qs}",
            body=body,
            headers=hdrs,
            use_service_role=use_service_role,
            bearer_token=bearer_token,
        )
        return data

    def rpc(
        self,
        fn_name: str,
        params: dict[str, Any] | None = None,
        *,
        use_service_role: bool = False,
        bearer_token: str | None = None,
    ) -> Any:
        body = json.dumps(params or {}).encode("utf-8")
        _, data = self._request(
            "POST",
            f"/rest/v1/rpc/{fn_name}",
            body=body,
            headers={"Content-Type": "application/json"},
            use_service_role=use_service_role,
            bearer_token=bearer_token,
        )
        return data

    # ---- Supabase Auth (Client & Admin) ----
    def auth_sign_in_password(self, email: str, password: str) -> dict[str, Any]:
        body = json.dumps({"email": email, "password": password}).encode("utf-8")
        _, data = self._request(
            "POST",
            "/auth/v1/token?grant_type=password",
            body=body,
            headers={"Content-Type": "application/json"},
        )
        return data

    def auth_get_user(self, access_token: str) -> dict[str, Any]:
        _, data = self._request("GET", "/auth/v1/user", bearer_token=access_token)
        return data

    def auth_reset_password_for_email(self, email: str, redirect_to: str | None = None) -> None:
        payload: dict[str, Any] = {"email": email}
        if redirect_to:
            payload["redirect_to"] = redirect_to
        self._request(
            "POST",
            "/auth/v1/recover",
            body=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )

    def auth_admin_create_user(
        self,
        email: str,
        password: str,
        *,
        user_metadata: dict[str, Any] | None = None,
        email_confirm: bool = True,
    ) -> dict[str, Any]:
        payload = {
            "email": email,
            "password": password,
            "email_confirm": email_confirm,
            "user_metadata": user_metadata or {},
        }
        _, data = self._request(
            "POST",
            "/auth/v1/admin/users",
            body=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            use_service_role=True,
        )
        return data

    def auth_admin_update_user(self, user_id: str, attributes: dict[str, Any]) -> dict[str, Any]:
        _, data = self._request(
            "PUT",
            f"/auth/v1/admin/users/{urllib.parse.quote(user_id)}",
            body=json.dumps(attributes).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            use_service_role=True,
        )
        return data

    # ---- Supabase Storage ----
    def storage_upload(
        self,
        bucket: str,
        object_path: str,
        data: bytes,
        content_type: str = "application/octet-stream",
    ) -> Any:
        safe_path = urllib.parse.quote(object_path.lstrip("/"))
        _, resp = self._request(
            "POST",
            f"/storage/v1/object/{urllib.parse.quote(bucket)}/{safe_path}",
            body=data,
            headers={"Content-Type": content_type, "x-upsert": "true"},
            use_service_role=True,
        )
        return resp

    def storage_create_signed_url(self, bucket: str, object_path: str, expires_in: int = 3600) -> str:
        safe_path = urllib.parse.quote(object_path.lstrip("/"))
        _, resp = self._request(
            "POST",
            f"/storage/v1/object/sign/{urllib.parse.quote(bucket)}/{safe_path}",
            body=json.dumps({"expiresIn": expires_in}).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            use_service_role=True,
        )
        signed = resp.get("signedURL") or ""
        return f"{self.config.url}/storage/v1{signed}" if signed.startswith("/") else signed

    def storage_public_url(self, bucket: str, object_path: str, download_filename: str | None = None) -> str:
        safe_path = urllib.parse.quote(object_path.lstrip("/"))
        base = f"{self.config.url}/storage/v1/object/public/{urllib.parse.quote(bucket)}/{safe_path}"
        if download_filename:
            return f"{base}?{urllib.parse.urlencode({'download': download_filename})}"
        return base

    def storage_download(self, bucket: str, object_path: str) -> bytes:
        self._require_configured(require_service_role=True)
        safe_path = urllib.parse.quote(object_path.lstrip("/"))
        req = urllib.request.Request(
            f"{self.config.url}/storage/v1/object/{urllib.parse.quote(bucket)}/{safe_path}",
            headers={"apikey": self.config.service_role_key},
            method="GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                return resp.read()
        except urllib.error.HTTPError as err:
            raise SupabaseClientError(err.code, f"Storage download failed ({err.code})")

    def storage_delete(self, bucket: str, object_path: str) -> None:
        safe_path = urllib.parse.quote(object_path.lstrip("/"))
        self._request(
            "DELETE",
            f"/storage/v1/object/{urllib.parse.quote(bucket)}/{safe_path}",
            use_service_role=True,
        )
