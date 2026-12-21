import base64
import io
import os
import sys
import threading
import logging
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image
import numpy as np
import torch

# Compatibility alias required by some BasicSR releases.
try:
    import torchvision.transforms.functional as tv_functional
    sys.modules.setdefault("torchvision.transforms.functional_tensor", tv_functional)
except Exception:
    pass

from realesrgan import RealESRGANer
from basicsr.archs.rrdbnet_arch import RRDBNet

APP_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(APP_DIR, "models")
MODEL_PATH = os.path.join(MODEL_DIR, "RealESRGAN_x4plus.pth")
MODEL_URL = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth"
MAX_PIXELS = 36_000_000
APP_VERSION = "1.4.7"

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s"
)
log = logging.getLogger("cracked-ink-ai")

# Avoid CPU thread oversubscription on laptops.
try:
    cpu_threads = max(1, min(8, (os.cpu_count() or 4) - 1))
    torch.set_num_threads(cpu_threads)
    torch.set_num_interop_threads(max(1, min(4, cpu_threads // 2)))
except Exception:
    cpu_threads = 4

app = FastAPI(title="Cracked Ink Studio Local AI Engine", version=APP_VERSION)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

engine = None
engine_device = None
engine_tile = None
engine_lock = threading.RLock()
process_lock = threading.Lock()


class UpscaleRequest(BaseModel):
    image: str
    target_width: int
    target_height: int
    model: Optional[str] = "general"


def cuda_available():
    try:
        return bool(torch.cuda.is_available())
    except Exception:
        return False


def hardware_info():
    available = cuda_available()
    gpu_name = None
    cuda_runtime = getattr(torch.version, "cuda", None)
    if available:
        try:
            gpu_name = torch.cuda.get_device_name(0)
        except Exception:
            pass
    return {
        "device": "CUDA" if available else "CPU",
        "cuda_available": available,
        "gpu_name": gpu_name,
        "torch_version": getattr(torch, "__version__", "unknown"),
        "cuda_runtime": cuda_runtime,
        "cpu_threads": cpu_threads,
        "recommended_tile": 64 if available else 0
    }


def build_engine(device, tile):
    log.info("Loading Real-ESRGAN x4plus | device=%s | tile=%s", device, tile)
    os.makedirs(MODEL_DIR, exist_ok=True)
    if not os.path.exists(MODEL_PATH):
        import urllib.request
        log.info("Model file missing; downloading official Real-ESRGAN weights.")
        urllib.request.urlretrieve(MODEL_URL, MODEL_PATH)

    net = RRDBNet(
        num_in_ch=3, num_out_ch=3, num_feat=64,
        num_block=23, num_grow_ch=32, scale=4
    )
    use_half = device == "cuda"
    return RealESRGANer(
        scale=4,
        model_path=MODEL_PATH,
        model=net,
        tile=tile,
        tile_pad=16,
        pre_pad=0,
        half=use_half,
        device=device
    )


def get_engine(force_tile=None):
    global engine, engine_device, engine_tile
    with engine_lock:
        if engine is not None and (force_tile is None or engine_tile == force_tile):
            return engine

        device = "cuda" if cuda_available() else "cpu"
        tile = force_tile or (128 if device == "cuda" else 256)
        engine = build_engine(device, tile)
        engine_device, engine_tile = device, tile
        return engine


def reset_engine(tile):
    global engine, engine_tile
    with engine_lock:
        engine = None
        engine_tile = None
        if torch.cuda.is_available():
            try:
                torch.cuda.empty_cache()
            except Exception:
                pass
        return get_engine(force_tile=tile)


@app.get("/health")
def health():
    info = hardware_info()
    return {
        "status": "ok",
        "model": "Real-ESRGAN x4plus",
        "version": APP_VERSION,
        "persistent": True,
        **info
    }


@app.get("/diagnostics")
def diagnostics():
    info = hardware_info()
    driver = None
    try:
        import subprocess
        result = subprocess.run(
            ["nvidia-smi", "--query-gpu=name,driver_version,memory.total,memory.free",
             "--format=csv,noheader"],
            capture_output=True, text=True, timeout=4
        )
        if result.returncode == 0:
            driver = result.stdout.strip()
    except Exception:
        pass
    return {
        "status": "ok",
        **info,
        "nvidia_smi": driver,
        "engine_loaded": engine is not None,
        "active_engine_device": engine_device,
        "active_tile": engine_tile,
        "model_file_exists": os.path.exists(MODEL_PATH)
    }


@app.post("/upscale")
def upscale(req: UpscaleRequest):
    if (
        req.target_width < 500 or req.target_height < 500
        or req.target_width > 6000 or req.target_height > 6000
        or req.target_width * req.target_height > MAX_PIXELS
    ):
        raise HTTPException(400, "Output size is outside the allowed 36 MP / 6000 px limit.")

    try:
        if not cuda_available():
            raise HTTPException(503, "NVIDIA CUDA is not available. AI Upscale is disabled to protect the CPU. Run SETUP_CUDA_GPU.bat and restart the AI engine.")
        raw = req.image.split(",", 1)[1] if "," in req.image else req.image
        source = Image.open(io.BytesIO(base64.b64decode(raw))).convert("RGBA")
        if source.width * source.height > MAX_PIXELS:
            raise ValueError("Source image exceeds the 36 MP processing limit.")

        rgba = np.asarray(source)
        rgb = Image.fromarray(rgba[:, :, :3], "RGB")
        alpha = Image.fromarray(rgba[:, :, 3], "L")

        # Reduce the intermediate 4x image when the requested dimensions are smaller.
        pre_scale = min(
            1.0,
            req.target_width / (rgb.width * 4),
            req.target_height / (rgb.height * 4)
        )
        if pre_scale < 1.0:
            pre_size = (
                max(1, round(rgb.width * pre_scale)),
                max(1, round(rgb.height * pre_scale))
            )
            rgb = rgb.resize(pre_size, Image.Resampling.LANCZOS)

        input_bgr = np.asarray(rgb)[:, :, ::-1].copy()

        # One upscale at a time avoids concurrent GPU memory spikes.
        with process_lock:
            device = "cuda" if cuda_available() else "cpu"
            tile_candidates = [64, 48, 32] if device == "cuda" else []
            last_error = None
            result = None

            for tile in tile_candidates:
                try:
                    upsampler = get_engine(force_tile=tile)
                    log.info("Upscale started | device=%s | tile=%s | target=%sx%s",
                             device, tile, req.target_width, req.target_height)
                    result, _ = upsampler.enhance(input_bgr, outscale=4)
                    break
                except Exception as exc:
                    last_error = exc
                    message = str(exc).lower()
                    is_oom = (
                        "out of memory" in message
                        or "cuda error: out of memory" in message
                        or "cudnn_status_alloc_failed" in message
                    )
                    if device != "cuda" or not is_oom:
                        raise
                    log.warning("CUDA memory limit at tile=%s; retrying smaller tile.", tile)
                    if tile != tile_candidates[-1]:
                        reset_engine(tile_candidates[tile_candidates.index(tile) + 1])
                    else:
                        raise RuntimeError("GPU memory is insufficient at the smallest tile size. Reduce artwork dimensions or use Lanczos.")

            if result is None:
                raise last_error or RuntimeError("Upscale did not return an image.")

        result = result[:, :, ::-1].copy()
        ai = Image.fromarray(result).resize(
            (req.target_width, req.target_height), Image.Resampling.LANCZOS
        )
        alpha = alpha.resize(
            (req.target_width, req.target_height), Image.Resampling.LANCZOS
        )
        ai.putalpha(alpha)

        out = io.BytesIO()
        ai.save(out, format="PNG", dpi=(300, 300), optimize=False)
        log.info("Upscale completed | output=%sx%s | bytes=%s",
                 req.target_width, req.target_height, out.tell())
        return Response(content=out.getvalue(), media_type="image/png")

    except HTTPException:
        raise
    except Exception as exc:
        log.exception("Upscale failed")
        raise HTTPException(500, f"{type(exc).__name__}: {exc}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8765, log_level="info")
