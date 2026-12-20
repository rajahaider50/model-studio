"""Environment-driven configuration for the Model Studio FastAPI backend.

No secrets are hardcoded here. Set all values in Railway Variables (or local .env).
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field


def _split_csv(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    # Allowed browser origins for CORS (comma-separated, e.g. https://you.github.io)
    allowed_origins: list[str] = field(
        default_factory=lambda: _split_csv(os.getenv("ALLOWED_ORIGINS", ""))
    )

    # Supabase project (Auth verification + Postgres REST with caller JWT / RLS)
    supabase_url: str = field(
        default_factory=lambda: os.getenv("SUPABASE_URL", "").rstrip("/")
    )
    supabase_anon_key: str = field(
        default_factory=lambda: os.getenv("SUPABASE_ANON_KEY", "")
    )

    # Cloudflare R2 (S3-compatible object storage, 10 GB free tier)
    r2_account_id: str = field(default_factory=lambda: os.getenv("R2_ACCOUNT_ID", ""))
    r2_access_key_id: str = field(default_factory=lambda: os.getenv("R2_ACCESS_KEY_ID", ""))
    r2_secret_access_key: str = field(
        default_factory=lambda: os.getenv("R2_SECRET_ACCESS_KEY", "")
    )
    r2_bucket: str = field(default_factory=lambda: os.getenv("R2_BUCKET", ""))
    r2_max_upload_bytes: int = field(
        default_factory=lambda: int(os.getenv("R2_MAX_UPLOAD_BYTES", str(600 * 1024 * 1024)))
    )

    # Optional Hugging Face Docker Space running blender-space/server.py
    blender_space_url: str = field(
        default_factory=lambda: os.getenv("BLENDER_SPACE_URL", "").rstrip("/")
    )
    blender_api_token: str = field(
        default_factory=lambda: os.getenv("BLENDER_API_TOKEN", "")
    )

    @property
    def supabase_configured(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)

    @property
    def r2_configured(self) -> bool:
        return bool(
            self.r2_account_id
            and self.r2_access_key_id
            and self.r2_secret_access_key
            and self.r2_bucket
        )

    @property
    def blender_configured(self) -> bool:
        return self.blender_space_url.startswith("https://")


def load_settings() -> Settings:
    return Settings()
