import os
import sys
import io
import asyncio

# Ensure UTF-8 output on Windows PowerShell without charmap crashes
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import edge_tts

app = FastAPI(title="Dristi Neural Voice Engine (Studio Grade)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Neural Voice Mappings for Ultra-Realistic Human Speech
VOICE_MAP = {
    "en": "en-US-JennyNeural",     # High-fidelity natural female English voice
    "en-male": "en-US-GuyNeural",   # Natural male English voice
    "hi": "hi-IN-SwaraNeural",      # High-fidelity Hindi female voice
    "gu": "gu-IN-DhwaniNeural",     # High-fidelity Gujarati female voice
}

class TTSRequest(BaseModel):
    text: str
    lang: str = "en"  # "en", "hi", "gu"

@app.get("/health")
async def health():
    return {"status": "ok", "service": "dristi-neural-tts", "engine": "edge-tts"}

@app.post("/tts")
async def generate_tts(request: TTSRequest):
    if not request.text or not request.text.strip():
        raise HTTPException(status_code=400, detail="Text cannot be empty")

    voice = VOICE_MAP.get(request.lang, VOICE_MAP["en"])
    
    try:
        communicate = edge_tts.Communicate(request.text, voice, rate="+5%", pitch="+0Hz")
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
    print("Starting Dristi Studio-Grade Neural Voice Service on http://127.0.0.1:5002 ...")
    uvicorn.run(app, host="127.0.0.1", port=5002)
