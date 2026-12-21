# Cracked Ink Studio V1.4.5 — Performance Diagnostics Update

This update keeps the existing permanent AI environment and model files.

## What changed
- Local AI server reports PyTorch version, CUDA availability, GPU name, CUDA runtime, and recommended tile size.
- CUDA is selected automatically only when the installed PyTorch build can actually use it.
- GTX 1650 / 4 GB target starts with a conservative 128-pixel tile.
- CUDA out-of-memory errors retry with smaller tiles (96, 64, then 32).
- CPU thread count is capped to reduce laptop oversubscription.
- Only one upscale request runs at a time to avoid VRAM spikes.
- `GPU_DIAGNOSTIC.bat` checks the existing permanent Python environment without changing packages.
- Existing model weights are preserved.

## Update steps
1. Extract this ZIP.
2. Close the currently running black AI server window. Do not uninstall anything.
3. Double-click `UPDATE_AI_SERVER_ONLY.bat` in this folder.
4. It copies only the updated `server.py` and diagnostic script into:
   `%LOCALAPPDATA%\CrackedInkStudio\AI_Engine`
5. The updated AI server opens in a visible window.
6. In Chrome `chrome://extensions`, turn Developer mode on, click Reload for Cracked Ink Studio, or Load unpacked and select this ZIP's `Chrome_Extension` folder if installing it as a separate extension.
7. Open `http://127.0.0.1:8765/health`. Check `device`, `cuda_available`, `gpu_name`, and `torch_version`.

## Important
This update does NOT install CUDA-enabled PyTorch yet. First run `GPU_DIAGNOSTIC.bat` and send its complete output. If it reports `CUDA available: False`, the current PyTorch build is likely CPU-only or the NVIDIA driver is not visible. We will choose the compatible CUDA wheel based on the exact Python and PyTorch versions rather than blindly reinstalling the entire AI stack.

Keep the permanent `AI_Engine` folder and its `.venv` and `models` directory. Never delete them during an extension update.


## V1.4.7 update
- Stabilized browser-native PNG/JPEG export by removing risky binary metadata rewriting and validating the final encoded file.
- Added progressive high-quality canvas resizing for offline exports.
- Added drag-to-pan, cursor-centered zoom, and adjustable before/after split.
- Added NVIDIA CUDA setup helper; AI upscaling refuses CPU fallback to protect laptop performance.
- Custom texture upload and IndexedDB texture library remain available in section 03 — Texture Reference.
\nCUDA setup helper selects a compatible PyTorch CUDA wheel for Python 3.13 or Python 3.10-3.12. If using another Python version, check the PyTorch install matrix before running it.\n