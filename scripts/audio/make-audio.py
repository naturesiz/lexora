"""Records the texts of the content packs with Kokoro-82M (Apache-2.0). Runs offline, costs nothing.

  pip install kokoro-onnx soundfile        (ffmpeg must be on PATH)
  Download onnx/model.onnx and voices/{bf_emma,af_bella}.bin from
  huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX into MODEL_DIR.

  node scripts/audio/texts.mjs > texts.json
  python scripts/audio/make-audio.py MODEL_DIR texts.json [part parts]

Existing files are kept, so a run after a content change records only what is new.
"""
import json
import os
import subprocess
import sys
import tempfile

import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

VOICES = {"emma": ("bf_emma", "en-gb"), "bella": ("af_bella", "en-us")}
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "audio")

model_dir, texts = sys.argv[1], json.load(open(sys.argv[2], encoding="utf-8"))
part, parts = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (0, 1)

with tempfile.TemporaryDirectory() as tmp:
    styles = os.path.join(tmp, "voices.npz")
    np.savez(styles, **{v: np.fromfile(os.path.join(model_dir, v + ".bin"), np.float32).reshape(510, 1, 256)
                        for v, _ in VOICES.values()})
    options = ort.SessionOptions()
    if parts > 1:
        options.intra_op_num_threads = 1
    kokoro = Kokoro.from_session(ort.InferenceSession(os.path.join(model_dir, "model.onnx"), options), styles)

for name, (voice, lang) in VOICES.items():
    os.makedirs(os.path.join(OUT, name), exist_ok=True)
    for item in texts[part::parts]:
        path = os.path.join(OUT, name, item["key"] + ".mp3")
        if os.path.exists(path):
            continue
        # A full stop keeps single words from being cut short; they are also read a little slower.
        text, speed = (item["text"] + ".", 0.9) if item["word"] else (item["text"], 1.0)
        samples, rate = kokoro.create(text, voice=voice, speed=speed, lang=lang)
        # Write under another name first: an interrupted run must not leave half a file behind.
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-",
                        "-af", "loudnorm=I=-18:TP=-2", "-ar", "24000", "-b:a", "32k", "-map_metadata", "-1",
                        "-f", "mp3", path + ".part"], input=np.asarray(samples, np.float32).tobytes(), check=True)
        os.replace(path + ".part", path)
        print(name, item["key"], round(len(samples) / rate, 2), flush=True)
