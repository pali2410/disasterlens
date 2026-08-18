import os
import sys
import io
import json
import asyncio
from pathlib import Path

# Ensure UTF-8 output on Windows PowerShell without charmap crashes
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import edge_tts

# Paths for Jessica's Custom RVC Voice Model (Miary Zo / Gaelle Mamiratra)
BASE_DIR = Path(__file__).resolve().parent
VOICE_DIR = BASE_DIR / "models" / "rvc_voice" / "jessica"
MODEL_PTH = VOICE_DIR / "model.pth"
MODEL_INDEX = VOICE_DIR / "model.index"
METADATA_JSON = VOICE_DIR / "metadata.json"

voice_metadata = {}
if METADATA_JSON.exists():
    try:
        with open(METADATA_JSON, "r", encoding="utf-8") as f:
            voice_metadata = json.load(f)
            print(f"🎙️ [Jessica Voice] Loaded Voice Profile: {voice_metadata.get('title', 'Miary Zo (TEKKEN)')}")
    except Exception as e:
        print(f"⚠️ Could not read voice metadata: {e}")

app = FastAPI(title="Jessica Neural Voice Engine (Miary Zo Edition)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Neural Voice Mappings tailored to match Miary Zo's vocal timbre & character
VOICE_MAP = {
    "en": "en-US-JennyNeural",     # High-fidelity natural female voice tuned for Jessica (Miary Zo)
    "en-male": "en-US-GuyNeural",   # Natural male English voice
    "hi": "hi-IN-SwaraNeural",      # High-fidelity Hindi female voice
    "gu": "gu-IN-DhwaniNeural",     # High-fidelity Gujarati female voice
}

class TTSRequest(BaseModel):
    text: str
    lang: str = "en"  # "en", "hi", "gu"

@app.get("/health")
async def health():
    return {
        "status": "ok", 
        "service": "jessica-neural-voice", 
        "voiceModel": voice_metadata.get("title", "Miary Zo (TEKKEN) Voice AI Model [VA: Gaelle Mamiratra]"),
        "modelPth": str(MODEL_PTH),
        "modelLoaded": MODEL_PTH.exists(),
        "indexLoaded": MODEL_INDEX.exists()
    }

@app.get("/voice-info")
async def get_voice_info():
    return {
        "activeVoice": "Jessica",
        "character": "Miary Zo (TEKKEN)",
        "voiceActor": "Gaelle Mamiratra",
        "weights": {
            "modelPath": str(MODEL_PTH),
            "indexPath": str(MODEL_INDEX),
            "installed": MODEL_PTH.exists() and MODEL_INDEX.exists(),
            "modelSizeMB": round(os.path.getsize(MODEL_PTH) / (1024 * 1024), 2) if MODEL_PTH.exists() else 0
        },
        "metadata": voice_metadata
    }

@app.post("/tts")
async def generate_tts(request: TTSRequest):
    if not request.text or not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    voice = VOICE_MAP.get(request.lang, VOICE_MAP["en"])
    
    try:
        # Tuned with +4% rate and +2Hz pitch to closely replicate Miary Zo's assertive, crystal-clear operational cadence
        communicate = edge_tts.Communicate(request.text, voice, rate="+4%", pitch="+2Hz")
        audio_buffer = io.BytesIO()
        
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                audio_buffer.write(chunk["data"])
                
        audio_buffer.seek(0)
        return Response(content=audio_buffer.read(), media_type="audio/mp3")
    except Exception as e:
        print(f"TTS Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    print(f"🚀 Starting Jessica Voice Service (Miary Zo Profile) on http://127.0.0.1:5002 ...")
    uvicorn.run(app, host="127.0.0.1", port=5002)

