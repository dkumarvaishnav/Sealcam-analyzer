import os
import uuid
import json
import shutil
import logging
import traceback
import asyncio
import magic
import aiofiles
from fastapi import FastAPI, UploadFile, File, Form, BackgroundTasks
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, StreamingResponse
from dotenv import load_dotenv

from services.video_processor import process_video
from services.ai_analyzer import analyze_image, analyze_video_frame

load_dotenv()

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("media_analyzer")

app = FastAPI(title="Media Analyzer", version="1.0.0")

# Directories
TEMP_DIR = os.path.join(os.path.dirname(__file__), "temp_uploads")
STATIC_DIR = os.path.join(os.path.dirname(__file__), "static")
os.makedirs(TEMP_DIR, exist_ok=True)
os.makedirs(STATIC_DIR, exist_ok=True)

# Mount static files
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
app.mount("/temp_uploads", StaticFiles(directory=TEMP_DIR), name="temp_uploads")

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".avi", ".mkv"}

# Allowed MIME types mapped to their expected extensions
ALLOWED_MIMES = {
    "image/jpeg": {".jpg", ".jpeg"},
    "image/png": {".png"},
    "image/webp": {".webp"},
    "video/mp4": {".mp4"},
    "video/quicktime": {".mov"},
    "video/x-msvideo": {".avi"},
    "video/x-matroska": {".mkv"},
}


def cleanup_session(session_dir: str, file_path: str):
    """Remove session files after response is sent."""
    try:
        if os.path.isdir(session_dir):
            shutil.rmtree(session_dir)
        if os.path.isfile(file_path):
            os.remove(file_path)
    except Exception:
        pass


@app.post("/upload")
async def upload_media(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    model: str = Form("gemini-2.5-flash"),
    fps: int = Form(2),
):
    """Handle image or video upload and return AI analysis."""
    # Validate model
    allowed_models = {"gemini-2.5-flash", "gemini-2.5-pro"}
    if model not in allowed_models:
        return JSONResponse(
            status_code=400,
            content={"error": f"Invalid model. Choose from: {', '.join(allowed_models)}"}
        )

    # Validate FPS
    fps = max(1, min(5, fps))

    # Save uploaded file — stream in chunks to avoid loading entire file into RAM
    session_id = str(uuid.uuid4())[:8]
    ext = os.path.splitext(file.filename)[1].lower()
    saved_filename = f"{session_id}{ext}"
    saved_path = os.path.join(TEMP_DIR, saved_filename)

    async with aiofiles.open(saved_path, "wb") as f:
        while chunk := await file.read(1024 * 1024):  # 1 MB chunks
            await f.write(chunk)

    # Validate file type via magic bytes (not just the user-supplied extension)
    detected_mime = magic.from_file(saved_path, mime=True)
    if detected_mime not in ALLOWED_MIMES or ext not in ALLOWED_MIMES.get(detected_mime, set()):
        os.remove(saved_path)
        return JSONResponse(
            status_code=400,
            content={"error": f"File content mismatch: extension is '{ext}' but detected type is '{detected_mime}'."}
        )

    # Build the session dir path used by video processing (for cleanup)
    session_dir = os.path.join(TEMP_DIR, f"{session_id}_frames")

    try:
        if ext in IMAGE_EXTENSIONS:
            # --- IMAGE PIPELINE ---
            prompt = await analyze_image(saved_path, model)

            # Keep the image accessible for the frontend
            image_url = f"/temp_uploads/{saved_filename}"

            # Schedule cleanup after response is sent
            background_tasks.add_task(cleanup_session, session_dir, saved_path)

            return JSONResponse(content={
                "type": "image",
                "prompt": prompt,
                "image_url": image_url,
            })

        elif ext in VIDEO_EXTENSIONS:
            # --- VIDEO PIPELINE ---
            logger.info(f"Processing video: {saved_filename} at {fps} FPS")

            # Extract frames
            try:
                frames_data = process_video(saved_path, fps)
                logger.info(f"Extracted {len(frames_data)} frames")
            except Exception as e:
                logger.error(f"Frame extraction failed: {e}")
                logger.error(traceback.format_exc())
                return JSONResponse(
                    status_code=500,
                    content={"error": f"Frame extraction failed: {str(e)}"}
                )

            results = []
            total = len(frames_data)

            # Use a semaphore to limit concurrent API calls to 5 at a time
            semaphore = asyncio.Semaphore(5)

            async def process_frame(i: int, frame: dict) -> dict:
                frame_path = frame["frame_path"]
                timestamp = frame["timestamp"]
                logger.info(f"Analyzing frame {i+1}/{total} at {timestamp}s...")

                # Analyze frame with Gemini (concurrently with semaphore)
                try:
                    async with semaphore:
                        analysis = await analyze_video_frame(frame_path, model)
                except Exception as e:
                    logger.error(f"Gemini analysis failed for frame {i+1}: {e}")
                    logger.error(traceback.format_exc())
                    return {"error": f"AI analysis failed on frame {i+1}/{total} at {timestamp}s: {str(e)}"}

                # Build relative URL for the frame image
                rel_path = os.path.relpath(frame_path, TEMP_DIR).replace("\\", "/")
                image_url = f"/temp_uploads/{rel_path}"

                logger.info(f"Frame {i+1}/{total} done.")
                
                return {
                    "timestamp": timestamp,
                    "image_url": image_url,
                    "analysis_report": analysis["analysis_report"],
                    "prompt": analysis["prompt"],
                }

            # Run all frame analyses concurrently
            tasks = [process_frame(i, frame) for i, frame in enumerate(frames_data)]
            processed_results = await asyncio.gather(*tasks)

            # Collect results — embed per-frame errors gracefully instead of failing everything
            for res in processed_results:
                results.append(res)

            logger.info(f"Video analysis complete: {total} frames processed.")

            # Schedule cleanup after response is sent
            background_tasks.add_task(cleanup_session, session_dir, saved_path)

            return JSONResponse(content={
                "type": "video",
                "total_frames": len(results),
                "frames": results,
            })

        else:
            # Cleanup immediately for invalid files
            os.remove(saved_path)
            return JSONResponse(
                status_code=400,
                content={"error": f"Unsupported file type: {ext}. Accepted: .jpg, .png, .mp4"}
            )

    except Exception as e:
        logger.error(f"Unexpected error: {e}")
        logger.error(traceback.format_exc())
        return JSONResponse(
            status_code=500,
            content={"error": str(e)}
        )


@app.get("/")
async def root():
    """Serve the main HTML page."""
    html_path = os.path.join(STATIC_DIR, "index.html")
    with open(html_path, "r", encoding="utf-8") as f:
        html_content = f.read()
    from fastapi.responses import HTMLResponse
    return HTMLResponse(content=html_content)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True, reload_excludes=["temp_uploads/*"])
