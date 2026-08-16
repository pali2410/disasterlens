import os
import sys
import io
import asyncio
import numpy as np
import logging

# Ensure UTF-8 output on Windows PowerShell without charmap crashes
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

# Inject NVIDIA CUDA 12 DLL paths into Windows PATH and DLL directory
base_dir = os.path.dirname(os.path.abspath(__file__))
site_pkgs = os.path.join(base_dir, ".venv", "Lib", "site-packages")
nvidia_paths = [
    os.path.join(site_pkgs, "nvidia", "cublas", "bin"),
    os.path.join(site_pkgs, "nvidia", "cudnn", "bin"),
    os.path.join(site_pkgs, "nvidia", "cuda_nvrtc", "bin"),
    os.path.join(site_pkgs, "nvidia", "cuda_runtime", "bin"),
]
for p in nvidia_paths:
    if os.path.exists(p):
        os.environ["PATH"] = p + os.pathsep + os.environ.get("PATH", "")
        if hasattr(os, 'add_dll_directory'):
            try:
                os.add_dll_directory(p)
            except Exception:
                pass

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from faster_whisper import WhisperModel
import ctranslate2
import uvicorn

app = FastAPI(title="Dristi STT & Wake Word Service (Offline / Local)")

MODELS_TO_TRY = [
    ("medium.en", "Whisper Medium English (769M Parameters - High Precision Heavy Model)"),
    ("Systran/faster-distil-whisper-large-v3", "Distil-Whisper Large V3 (756M Parameters)"),
    ("small.en", "Whisper Small English (244M High Accuracy & Fast CPU Inference)"),
    ("base.en", "Whisper Base English (39M Realtime CPU)")
]

has_cuda = ctranslate2.get_cuda_device_count() > 0
device = "cuda" if has_cuda else "cpu"
compute_type = "float16" if has_cuda else "int8"
cpu_threads = 6 if not has_cuda else 4

print(f"🚀 STT Hardware Acceleration: Device='{device}', ComputeType='{compute_type}'", flush=True)

whisper_model = None
for model_id, desc in MODELS_TO_TRY:
    if has_cuda:
        try:
            print(f"⚡ Testing {desc} on CUDA GPU (float16)...", flush=True)
            test_m = WhisperModel(model_id, device="cuda", compute_type="float16")
            # Dry-run 1 frame to verify CUDA DLLs (cublas64_12.dll) exist
            _ = list(test_m.transcribe(np.zeros(16000, dtype=np.float32))[0])
            whisper_model = test_m
            print(f"✅ Active STT Engine: {desc} verified & ready on CUDA GPU!", flush=True)
            break
        except Exception:
            print("ℹ️ CUDA runtime DLL (cublas64_12.dll) not in PATH -> Auto-routing to Multi-Core CPU Engine...", flush=True)

    try:
        print(f"⚡ Loading {desc} [{model_id}] on 8 CPU cores (int8)...", flush=True)
        test_m = WhisperModel(model_id, device="cpu", compute_type="int8", cpu_threads=8)
        # Dry-run 1 frame on CPU
        _ = list(test_m.transcribe(np.zeros(16000, dtype=np.float32))[0])
        whisper_model = test_m
        print(f"✅ Active STT Engine: {desc} verified & ready on CPU!", flush=True)
        break
    except Exception as cpu_err:
        print(f"⚠️ Could not load {model_id} on CPU: {cpu_err}", flush=True)

if whisper_model is None:
    # Final reliable fallback to base.en
    print("⚡ Falling back to Whisper Base.en (CPU int8)...", flush=True)
    whisper_model = WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=8)
    print("✅ Active STT Engine: Whisper Base.en ready on CPU!", flush=True)

DISASTER_INITIAL_PROMPT = (
    "Emergency dashboard assistant voice commands: "
    "Open AI Risk Forecast, Close AI Risk Forecast, AI Risk Forecast, "
    "Open Real-Time Intelligence Feed, Close Real-Time Intelligence Feed, "
    "Open Global AI Feed, Close Global AI Feed, "
    "Open Global Target Filters, Close Global Target Filters, "
    "Open DisasterLens AI, Close DisasterLens AI, "
    "predict disaster for India, select next disaster, previous disaster, "
    "zoom in, zoom out, zoom in globe, zoom out globe, "
    "exit focus mode, switch to satellite mode, 3D globe, "
    "reset all highlights, set priority to critical, high, medium, low, "
    "tell me details and precautions about this disaster."
)

def sync_transcribe(audio_chunk):
    # Ensure minimum audio length of 0.35 seconds (5600 samples at 16kHz)
    if len(audio_chunk) < 5600:
        return ""
        
    try:
        # Measure RMS energy to prevent decoding quiet/dead background noise
        rms = np.sqrt(np.mean(audio_chunk**2))
        if rms < 0.003:
            return ""

        # Dynamic volume normalization for low-gain microphones
        peak = np.max(np.abs(audio_chunk))
        if 0.005 < peak < 0.35:
            audio_chunk = audio_chunk * (0.85 / peak)

        segments, _ = whisper_model.transcribe(
            audio_chunk,
            beam_size=3,
            best_of=3,
            temperature=0.0,
            compression_ratio_threshold=2.4,
            no_speech_threshold=0.6,
            vad_filter=False,
            condition_on_previous_text=False,
            initial_prompt=DISASTER_INITIAL_PROMPT,
            language="en",
            without_timestamps=True
        )
        texts = [s.text for s in segments if getattr(s, 'no_speech_prob', 0) < 0.65]
        raw_result = " ".join(texts).strip()
        
        # Suppress Whisper silence/politeness hallucinations
        HALLUCINATIONS = {
            "thank you", "thank you.", "thank you very much", "thank you very much.",
            "thanks for watching", "thanks for watching.", "you're welcome", "you're welcome.",
            "subtitles by", "bye", "bye.", "bye-bye", "please subscribe", "thank you so much",
            "thank you so much.", "thanks.", "thanks"
        }
        clean_text = raw_result.strip().lower()
        if clean_text in HALLUCINATIONS or clean_text.rstrip(".!?,") in HALLUCINATIONS:
            return ""

        # Filter repeating prompt hallucinations
        if "reset all highlights" in raw_result.lower() and raw_result.lower().count("reset all highlights") > 2:
            return "reset all"
            
        return raw_result
    except Exception as e:
        print(f"STT Error: {e}")
        return ""

@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "dristi-local-stt", "engine": "faster-whisper"}

@app.websocket("/listen")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("🎙️ Client connected to Local STT Engine (/listen)")
    
    is_command_mode = False
    audio_buffer = []
    
    try:
        while True:
            data = await websocket.receive()
            
            if data["type"] == "websocket.disconnect":
                print("Client disconnected cleanly")
                break
                
            if "bytes" in data and data["bytes"] is not None and is_command_mode:
                pcm_data = np.frombuffer(data["bytes"], dtype=np.int16)
                float32_audio = pcm_data.astype(np.float32) / 32768.0
                audio_buffer.append(float32_audio)
                    
            elif "text" in data and data["text"] is not None:
                msg = data["text"]
                if msg == "start_listening":
                    if not is_command_mode:
                        is_command_mode = True
                        audio_buffer = []
                        print("🎙️ Voice command recording started...")
                elif msg == "end_command" and is_command_mode:
                    is_command_mode = False
                    if len(audio_buffer) > 0:
                        full_audio = np.concatenate(audio_buffer)
                        transcript = await asyncio.to_thread(sync_transcribe, full_audio)
                        print(f"⚡ Transcript: \"{transcript}\"")
                        await websocket.send_json({"type": "transcript", "text": transcript})
                    else:
                        print("⚡ Transcript: (empty buffer)")
                        await websocket.send_json({"type": "transcript", "text": ""})
                    audio_buffer = []
                    print("🎙️ Voice command completed & stopped.")
                    
    except WebSocketDisconnect:
        print("Client disconnected cleanly")
    except Exception as e:
        print(f"Server Error: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    print("Starting Dristi Local STT Service on http://127.0.0.1:5001 ...")
    uvicorn.run(app, host="127.0.0.1", port=5001, log_level="info")
