#!/usr/bin/env python3
"""Persistent Whisper worker for fast speech-to-text.

Loads the model once at startup, then accepts audio file paths via stdin
and returns transcriptions via stdout. This avoids the ~5-10s model loading
overhead on every transcription request.

Protocol (JSON lines over stdin/stdout):
  → stdin:  {"audio": "/path/to/file.webm"}
  ← stdout: {"text": "transcribed text"} or {"error": "message"}
  ← stdout: {"status": "ready"} on startup
"""

import sys
import json
import os

def main():
    use_faster = False

    try:
        from faster_whisper import WhisperModel

        # Use 'base' model with int8 quantization for speed
        # CTranslate2 int8 is ~4x faster than standard Whisper
        model = WhisperModel(
            "base",
            device="cpu",
            compute_type="int8",
            cpu_threads=os.cpu_count() or 4,
        )
        use_faster = True
    except ImportError:
        # Fallback to standard whisper if faster-whisper not available
        import whisper
        model = whisper.load_model("base")

    # Signal ready
    print(json.dumps({"status": "ready"}), flush=True)

    # Process requests from stdin
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue

        try:
            request = json.loads(line)
            audio_path = request.get("audio", "")

            if not audio_path or not os.path.exists(audio_path):
                print(json.dumps({"error": f"File not found: {audio_path}"}), flush=True)
                continue

            if use_faster:
                # faster-whisper returns segments iterator
                segments, _info = model.transcribe(
                    audio_path,
                    language="en",
                    beam_size=1,           # Fastest decoding
                    best_of=1,
                    vad_filter=True,       # Skip silence for speed
                    vad_parameters=dict(min_silence_duration_ms=500),
                )
                text = " ".join(seg.text.strip() for seg in segments)
            else:
                # Standard openai-whisper
                result = model.transcribe(audio_path, fp16=False, language="en")
                text = result["text"].strip()

            print(json.dumps({"text": text}), flush=True)

        except Exception as e:
            print(json.dumps({"error": str(e)}), flush=True)


if __name__ == "__main__":
    main()
