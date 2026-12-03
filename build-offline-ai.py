"""Create Discard's offline AI pack on an approved internet connection (Python 3.9+)."""
from pathlib import Path
from urllib.request import urlopen, Request
import hashlib, json, shutil, zipfile

OUT = Path("discard-ai-offline")
OUT.mkdir(exist_ok=True)
MODEL = "https://huggingface.co/onnx-community/SmolLM2-135M-Instruct-ONNX-MHA/resolve/5b6682c/"
RUNTIME = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.5.2/"
FILES = {name: MODEL + name for name in ("config.json", "generation_config.json", "tokenizer.json", "tokenizer_config.json")}
FILES["model_int8.onnx"] = MODEL + "onnx/model_int8.onnx"
for name in ("transformers.min.js", "ort-wasm-simd-threaded.jsep.mjs", "ort-wasm-simd-threaded.jsep.wasm"):
    FILES[name] = RUNTIME + "dist/" + name
FILES["transformers-LICENSE"] = RUNTIME + "LICENSE"
checks = {}
for name, url in FILES.items():
    path = OUT / name
    temp = path.with_suffix(path.suffix + ".part")
    print("Downloading", name, flush=True)
    with urlopen(Request(url, headers={"User-Agent": "Discard-offline-pack/1"}), timeout=120) as response, temp.open("wb") as dest:
        shutil.copyfileobj(response, dest, length=1024 * 1024)
    if name.endswith(".json"):
        json.loads(temp.read_text(encoding="utf-8"))
    if name.endswith(".wasm"):
        with temp.open("rb") as f:
            assert f.read(4) == b"\x00asm", "Invalid WASM"
    if name.endswith(".onnx") and temp.stat().st_size < 100_000_000:
        raise ValueError("Invalid model file")
    temp.replace(path)
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    checks[name] = {"bytes": path.stat().st_size, "sha256": digest.hexdigest()}
(OUT / "pack-manifest.json").write_text(json.dumps({"model": "SmolLM2-135M-Instruct-ONNX-MHA", "runtime": "3.5.2", "files": checks}, indent=2))
(OUT / "README.txt").write_text("Discard AI offline pack. Use only where local AI and software installation are permitted. Model: SmolLM2 (Apache-2.0). Runtime: Transformers.js (Apache-2.0), ONNX Runtime (MIT). In Discard AI choose Import offline AI folder and select this extracted folder. No AI network service is used after import.")
with zipfile.ZipFile("discard-ai-offline.zip", "w", compression=zipfile.ZIP_STORED) as z:
    for p in OUT.iterdir():
        if p.is_file() and not p.name.endswith(".part"):
            z.write(p, OUT.name + "/" + p.name)
print("Created discard-ai-offline.zip")
