"""Model Studio Phase 6 Backend — FastAPI for Railway.

Connects:
- Supabase Auth (verifies caller Bearer JWT against /auth/v1/user)
- Supabase Postgres REST (projects + looks CRUD with caller JWT -> RLS enforced)
- Cloudflare R2 (presigned PUT upload & GET download URLs under users/{user_id}/)
- Optional Hugging Face Docker Space (Blender headless cleanup/rigging)
"""

from __future__ import annotations

import ipaddress
import re
import uuid
from typing import Any
from urllib.parse import urlparse

import boto3
import httpx
from botocore.client import Config as BotoConfig
from fastapi import Depends, FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

from config import Settings, load_settings

SAFE_FILE_RE = re.compile(r"[^a-zA-Z0-9._-]+")
ALLOWED_EXTENSIONS = {"glb", "gltf", "zip", "json", "png", "jpg", "jpeg", "webp"}


class ProjectCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    object_key: str = Field(min_length=1, max_length=320)
    file_size_bytes: int = Field(ge=0, le=1024 * 1024 * 1024)
    look_json: dict[str, Any] | None = None


class PresignUploadRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=120)
    content_type: str = Field(default="model/gltf-binary", max_length=80)
    file_size_bytes: int = Field(ge=1, le=1024 * 1024 * 1024)


class BlenderJobRequest(BaseModel):
    object_key: str = Field(min_length=1, max_length=320)
    decimate_ratio: float = Field(default=1.0, ge=0.05, le=1.0)
    merge_vertices: bool = True
    ground_model: bool = True
    recalc_normals: bool = True


def _sanitize_filename(name: str) -> str:
    base = name.replace("\\", "/").split("/")[-1].strip()
    cleaned = SAFE_FILE_RE.sub("-", base).strip(".-")
    if not cleaned:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    ext = cleaned.rsplit(".", 1)[-1].lower() if "." in cleaned else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file extension '.{ext}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}.",
        )
    return cleaned[:100]


def _validate_https_public_url(raw: str) -> str:
    parsed = urlparse(raw)
    if parsed.scheme != "https" or not parsed.hostname:
        raise HTTPException(status_code=400, detail="External service URL must use https://.")
    host = parsed.hostname.lower()
    if host in {"localhost", "0.0.0.0"} or host.endswith((".local", ".internal")):
        raise HTTPException(status_code=400, detail="Private or local hosts are not allowed.")
    try:
        ip = ipaddress.ip_address(host)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
            raise HTTPException(status_code=400, detail="Private IP addresses are not allowed.")
    except ValueError:
        pass
    return raw.rstrip("/")


def _assert_user_key(object_key: str, user_id: str) -> None:
    prefix = f"users/{user_id}/"
    if ".." in object_key or not object_key.startswith(prefix):
        raise HTTPException(status_code=403, detail="Access denied to this storage key.")


def _r2_client(settings: Settings):
    if not settings.r2_configured:
        raise HTTPException(
            status_code=503,
            detail="Cloudflare R2 is not configured on this backend. Set R2_* env vars.",
        )
    return boto3.client(
        "s3",
        endpoint_url=f"https://{settings.r2_account_id}.r2.cloudflarestorage.com",
        aws_access_key_id=settings.r2_access_key_id,
        aws_secret_access_key=settings.r2_secret_access_key,
        config=BotoConfig(signature_version="s3v4"),
        region_name="auto",
    )


def create_app(settings: Settings | None = None) -> FastAPI:
    cfg = settings or load_settings()
    app = FastAPI(title="Model Studio API", version="0.7.0")

    if cfg.allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=cfg.allowed_origins,
            allow_credentials=False,
            allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type"],
        )

    async def require_user(authorization: str | None = Header(default=None)) -> dict[str, Any]:
        if not cfg.supabase_configured:
            raise HTTPException(
                status_code=503,
                detail="Supabase Auth is not configured on this backend.",
            )
        if not authorization or not authorization.lower().startswith("bearer "):
            raise HTTPException(status_code=401, detail="Missing Bearer token.")
        token = authorization.split(" ", 1)[1].strip()
        if not token:
            raise HTTPException(status_code=401, detail="Empty Bearer token.")

        async with httpx.AsyncClient(timeout=10.0) as client:
            res = await client.get(
                f"{cfg.supabase_url}/auth/v1/user",
                headers={"Authorization": f"Bearer {token}", "apikey": cfg.supabase_anon_key},
            )
        if res.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid or expired session token.")
        user = res.json()
        if not user.get("id"):
            raise HTTPException(status_code=401, detail="Unable to verify user ID.")
        return {"id": user["id"], "email": user.get("email"), "token": token}

    @app.get("/health")
    async def health():
        return {
            "status": "ok",
            "version": "0.7.0",
            "services": {
                "supabase": cfg.supabase_configured,
                "r2": cfg.r2_configured,
                "blender": cfg.blender_configured,
            },
        }

    @app.post("/api/uploads/presign")
    async def presign_upload(body: PresignUploadRequest, user: dict[str, Any] = Depends(require_user)):
        if body.file_size_bytes > cfg.r2_max_upload_bytes:
            raise HTTPException(status_code=413, detail="File exceeds backend upload size limit.")
        safe_name = _sanitize_filename(body.filename)
        object_key = f"users/{user['id']}/{uuid.uuid4().hex}-{safe_name}"
        s3 = _r2_client(cfg)
        url = s3.generate_presigned_url(
            "put_object",
            Params={
                "Bucket": cfg.r2_bucket,
                "Key": object_key,
                "ContentType": body.content_type or "application/octet-stream",
            },
            ExpiresIn=900,
        )
        return {"upload_url": url, "object_key": object_key, "expires_in": 900}

    @app.get("/api/files/download")
    async def presign_download(object_key: str, user: dict[str, Any] = Depends(require_user)):
        _assert_user_key(object_key, user["id"])
        s3 = _r2_client(cfg)
        url = s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": cfg.r2_bucket, "Key": object_key},
            ExpiresIn=900,
        )
        return {"download_url": url, "expires_in": 900}

    @app.get("/api/projects")
    async def list_projects(user: dict[str, Any] = Depends(require_user)):
        headers = {
            "Authorization": f"Bearer {user['token']}",
            "apikey": cfg.supabase_anon_key,
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            res = await client.get(
                f"{cfg.supabase_url}/rest/v1/projects?select=id,name,object_key,file_size_bytes,look_json,created_at&order=created_at.desc",
                headers=headers,
            )
        if res.status_code >= 400:
            raise HTTPException(status_code=502, detail="Failed to list projects from Supabase.")
        return res.json()

    @app.post("/api/projects", status_code=status.HTTP_201_CREATED)
    async def create_project(body: ProjectCreate, user: dict[str, Any] = Depends(require_user)):
        _assert_user_key(body.object_key, user["id"])
        headers = {
            "Authorization": f"Bearer {user['token']}",
            "apikey": cfg.supabase_anon_key,
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        }
        payload = {
            "user_id": user["id"],
            "name": body.name.strip(),
            "object_key": body.object_key,
            "file_size_bytes": body.file_size_bytes,
            "look_json": body.look_json,
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            res = await client.post(
                f"{cfg.supabase_url}/rest/v1/projects",
                headers=headers,
                json=payload,
            )
        if res.status_code >= 400:
            raise HTTPException(status_code=502, detail="Failed to save project in Supabase.")
        rows = res.json()
        return rows[0] if isinstance(rows, list) and rows else payload

    @app.delete("/api/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
    async def delete_project(project_id: str, user: dict[str, Any] = Depends(require_user)):
        try:
            uuid.UUID(project_id)
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid project ID.")
        headers = {
            "Authorization": f"Bearer {user['token']}",
            "apikey": cfg.supabase_anon_key,
            "Prefer": "return=representation",
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            res = await client.delete(
                f"{cfg.supabase_url}/rest/v1/projects?id=eq.{project_id}",
                headers=headers,
            )
        if res.status_code >= 400:
            raise HTTPException(status_code=502, detail="Failed to delete project.")
        deleted_rows = res.json() if res.content else []
        if isinstance(deleted_rows, list) and len(deleted_rows) == 0:
            raise HTTPException(status_code=404, detail="Project not found.")
        if cfg.r2_configured and isinstance(deleted_rows, list):
            prefix = f"users/{user['id']}/"
            for row in deleted_rows:
                key = row.get("object_key") if isinstance(row, dict) else None
                if isinstance(key, str) and ".." not in key and key.startswith(prefix):
                    try:
                        s3 = _r2_client(cfg)
                        s3.delete_object(Bucket=cfg.r2_bucket, Key=key)
                    except Exception:
                        pass
        return Response(status_code=status.HTTP_204_NO_CONTENT)

    @app.post("/api/rig-job")
    async def submit_blender_job(body: BlenderJobRequest, user: dict[str, Any] = Depends(require_user)):
        if not cfg.blender_configured:
            raise HTTPException(
                status_code=503,
                detail="Blender Docker Space URL is not configured (set BLENDER_SPACE_URL).",
            )
        _assert_user_key(body.object_key, user["id"])
        target_base = _validate_https_public_url(cfg.blender_space_url)

        s3 = _r2_client(cfg)
        download_url = s3.generate_presigned_url(
            "get_object",
            Params={"Bucket": cfg.r2_bucket, "Key": body.object_key},
            ExpiresIn=600,
        )
        fwd_headers = {}
        if cfg.blender_api_token:
            fwd_headers["Authorization"] = f"Bearer {cfg.blender_api_token}"

        async with httpx.AsyncClient(timeout=180.0) as client:
            src_res = await client.get(download_url)
            if src_res.status_code != 200:
                raise HTTPException(status_code=502, detail="Could not read source model from R2.")
            files = {"file": ("input.glb", src_res.content, "model/gltf-binary")}
            data = {
                "decimate_ratio": str(body.decimate_ratio),
                "merge_vertices": "true" if body.merge_vertices else "false",
                "ground_model": "true" if body.ground_model else "false",
                "recalc_normals": "true" if body.recalc_normals else "false",
            }
            out_res = await client.post(
                f"{target_base}/process",
                headers=fwd_headers,
                files=files,
                data=data,
            )
        if out_res.status_code != 200:
            raise HTTPException(status_code=502, detail=f"Blender Space failed (HTTP {out_res.status_code}).")
        return Response(content=out_res.content, media_type="model/gltf-binary")

    return app


app = create_app()
