"""FastAPI wrapper around headless Blender for a Hugging Face Docker Space (port 7860)."""

from __future__ import annotations

import hmac
import os
import subprocess
import tempfile
from pathlib import Path

from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response

MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(150 * 1024 * 1024)))
API_TOKEN = os.getenv("BLENDER_API_TOKEN", "").strip()
ALLOWED_ORIGINS = [
    x.strip() for x in os.getenv("ALLOWED_ORIGINS", "").split(",") if x.strip()
]

app = FastAPI(title="Model Studio Blender Worker", version="0.6.0")

if ALLOWED_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_credentials=False,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )


@app.get("/health")
def health():
    return {"status": "ok", "service": "blender-headless"}


def _verify_token(authorization: str | None) -> None:
    if not API_TOKEN:
        return
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Missing Bearer token.")
    provided = authorization.split(" ", 1)[1].strip()
    if not hmac.compare_digest(provided, API_TOKEN):
        raise HTTPException(status_code=401, detail="Invalid token.")


@app.post("/process")
async def process_model(
    file: UploadFile = File(...),
    decimate_ratio: float = Form(1.0),
    merge_vertices: bool = Form(True),
    ground_model: bool = Form(True),
    recalc_normals: bool = Form(True),
    authorization: str | None = Header(default=None),
):
    _verify_token(authorization)

    ext = Path(file.filename or "model.glb").suffix.lower()
    if ext not in {".glb", ".gltf", ".obj"}:
        raise HTTPException(status_code=400, detail="Only .glb, .gltf, or .obj files are supported.")

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded file exceeds max limit.")

    ratio = max(0.05, min(1.0, float(decimate_ratio)))
    script = str((Path(__file__).parent / "process_model.py").resolve())

    with tempfile.TemporaryDirectory() as tmp:
        in_path = Path(tmp) / f"input{ext}"
        out_path = Path(tmp) / "output.glb"
        in_path.write_bytes(data)

        cmd = [
            "blender",
            "--background",
            "--python-exit-code",
            "1",
            "--python",
            script,
            "--",
            str(in_path),
            str(out_path),
            str(ratio),
            "true" if merge_vertices else "false",
            "true" if ground_model else "false",
            "true" if recalc_normals else "false",
        ]
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=150)
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail="Blender processing timed out.")
        except FileNotFoundError:
            raise HTTPException(status_code=503, detail="Blender binary is not installed in this container.")

        if proc.returncode != 0 or not out_path.exists():
            raise HTTPException(status_code=500, detail="Blender cleanup failed.")

        result = out_path.read_bytes()

    return Response(content=result, media_type="model/gltf-binary")
