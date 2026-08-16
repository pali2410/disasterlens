"""
dristi_setup.py
Downloads and installs all models for Dristi Voice AI:
  - faster-whisper (STT): multilingual, English + Hindi + Gujarati
  - Indic Parler-TTS (TTS): Hindi, Gujarati, English Indian voices
  - openWakeWord (Wake Word): open-source wake detection

Run with: python dristi_setup.py
"""
import subprocess
import sys
import os

# Use uv pip since the venv was created with uv
UV = "uv"
VENV_PYTHON = r"e:\SIH\venv\Scripts\python.exe"
PYTHON = VENV_PYTHON

def run(cmd, **kwargs):
    print(f"\n>>> {' '.join(str(c) for c in cmd)}\n")
    subprocess.run(cmd, check=True, **kwargs)

def pip_install(*packages):
    """Install packages into the uv-managed venv"""
    run([UV, "pip", "install", "--python", VENV_PYTHON, *packages])

def section(title):
    print("\n" + "="*60)
    print(f"  {title}")
    print("="*60)

# ── 1. Install faster-whisper (STT) ───────────────────────────────────────────
section("Step 1: Installing faster-whisper (STT)")
print("faster-whisper: offline speech recognition, runs on RTX 3050 GPU")
pip_install("faster-whisper")

# ── 2. Install Indic Parler-TTS (TTS) ────────────────────────────────────────
section("Step 2: Installing Indic Parler-TTS (TTS for Hindi/Gujarati/English)")
print("Indic Parler-TTS: made by AI4Bharat specifically for Indian languages")
pip_install("git+https://github.com/huggingface/parler-tts.git")
pip_install("soundfile", "sounddevice", "numpy", "transformers", "accelerate", "torch")

# ── 3. Install openWakeWord (Wake Word) ───────────────────────────────────────
section("Step 3: Installing openWakeWord (Wake word detection)")
print("openWakeWord: free offline wake word detection for 'Hey Dristi'")
pip_install("openwakeword")

# ── 4. Install FastAPI + uvicorn (local microservices) ───────────────────────
section("Step 4: Installing FastAPI + uvicorn (microservice framework)")
pip_install("fastapi", "uvicorn[standard]", "python-multipart", "httpx", "scipy")

# ── 5. Download Whisper model ─────────────────────────────────────────────────
section("Step 5: Downloading Whisper 'base' multilingual model (~150MB)")
print("This model supports English, Hindi, Gujarati and 97 other languages.")
print("It will be cached at: ~/.cache/huggingface/hub/")
whisper_download = """
from faster_whisper import WhisperModel
print("Downloading Whisper base multilingual model...")
model = WhisperModel("base", device="auto", compute_type="auto")
# Test with a silent segment to confirm it works
import numpy as np
dummy_audio = np.zeros(16000, dtype=np.float32)
segments, info = model.transcribe(dummy_audio, language=None)
list(segments)
print("SUCCESS: Whisper model ready!")
print(f"  Detected language support: 99 languages including en, hi, gu")
"""
run([PYTHON, "-c", whisper_download])

# ── 6. Download Indic Parler-TTS model ───────────────────────────────────────
section("Step 6: Downloading Indic Parler-TTS model (~1.5GB)")
print("This may take a few minutes depending on your internet speed.")
tts_download = """
from transformers import AutoTokenizer
from parler_tts import ParlerTTSForConditionalGeneration
print("Downloading Indic Parler-TTS model from Hugging Face...")
model_id = "ai4bharat/indic-parler-tts"
tokenizer = AutoTokenizer.from_pretrained(model_id)
model = ParlerTTSForConditionalGeneration.from_pretrained(model_id)
print("SUCCESS: Indic Parler-TTS model downloaded!")
print("  Supports: Hindi, Gujarati, English (Indian), Bengali, Tamil, Telugu + more")
"""
run([PYTHON, "-c", tts_download])

# ── 7. Download openWakeWord models ──────────────────────────────────────────
section("Step 7: Downloading openWakeWord pretrained models")
oww_download = """
import openwakeword
openwakeword.utils.download_models()
print("SUCCESS: openWakeWord models downloaded!")
"""
run([PYTHON, "-c", oww_download])

# ── Done ──────────────────────────────────────────────────────────────────────
section("ALL MODELS DOWNLOADED SUCCESSFULLY!")
print("""
What was installed:
  faster-whisper    -- STT: English, Hindi, Gujarati (offline, RTX 3050)
  Indic Parler-TTS  -- TTS: Hindi, Gujarati, English Indian voices (offline)
  openWakeWord      -- Wake word: "Hey Dristi" detection (offline)
  FastAPI + uvicorn -- Local microservices

Next steps:
  python dristi_stt_service.py    (starts on port 5001)
  python dristi_tts_service.py    (starts on port 5002)
""")
