import sys, platform, json, subprocess
print("=" * 58)
print("CRACKED INK STUDIO - GPU DIAGNOSTIC")
print("=" * 58)
print("Python:", sys.version.replace("\n", " "))
print("Platform:", platform.platform())
try:
    import torch
    print("PyTorch:", torch.__version__)
    print("Torch CUDA build:", torch.version.cuda)
    print("CUDA available:", torch.cuda.is_available())
    if torch.cuda.is_available():
        print("GPU:", torch.cuda.get_device_name(0))
        print("VRAM total (GB):", round(torch.cuda.get_device_properties(0).total_memory / 1024**3, 2))
        x = torch.randn((1024, 1024), device="cuda")
        y = x @ x
        torch.cuda.synchronize()
        print("CUDA test: PASS")
    else:
        print("CUDA test: NOT RUN (PyTorch cannot see CUDA)")
except Exception as e:
    print("PyTorch diagnostic error:", repr(e))
try:
    r = subprocess.run(
        ["nvidia-smi", "--query-gpu=name,driver_version,memory.total,memory.free",
         "--format=csv,noheader"],
        capture_output=True, text=True, timeout=5
    )
    print("NVIDIA driver/GPU:", r.stdout.strip() if r.returncode == 0 else r.stderr.strip())
except Exception as e:
    print("nvidia-smi:", repr(e))
print("=" * 58)
input("Press Enter to close...")
