# Product Requirements Document (PRD): Media Analysis Web Interface

## 1. Project Overview
**Goal**: Build a standalone, lightweight web application that allows a user to upload either an image or a video. The application acts as a reverse-engineering tool for AI prompts. 
- **Image Upload**: Generates the most detailed prompt possible to recreate the uploaded image.
- **Video Upload**: Analyzes the video using the SEALCaM framework. Complex/long videos are mathematically divided into sub-chunks, with individual frames extracted and analyzed to provide a frame-specific report and corresponding generated prompt.

**Target Audience**: AI content creators and prompt engineers.

---

## 2. Tech Stack Requirements
The AI building this project should adhere to the following stack:
- **Backend Framework**: Python with **FastAPI** (for excellent async handling of file uploads and API calls).
- **Frontend Framework**: **Vanilla HTML, CSS, and Vanilla JavaScript**. Do not use bulky frontend frameworks like React or TailwindCSS.
- **Styling Aesthetic**: Premium, modern UI. The AI must use Glassmorphism (translucent backgrounds with blur), vibrant subtle gradients, modern typography (e.g., Google Fonts like Inter or Outfit), and smooth micro-animations on hover. It must not look like a basic MVP.
- **Dependencies**: 
  - `fastapi`, `uvicorn`, `python-multipart` (API & Server)
  - `google-genai` (Gemini API for analysis)
  - `ffmpeg-python` or standard `subprocess` with [ffmpeg](file:///c:/Users/dkuma/Desktop/Creative%20Cloner/tools/combine_all.py#21-49) installed on OS (Frame chunking & extraction)

---

## 3. Core Logic & Algorithms (CRITICAL)

### 3.1 Upload Handling
- The UI must have a clean drag-and-drop zone that accepts `.jpg`, `.png`, `.mp4`.
- The backend must save uploads temporarily in a `temp_uploads/` directory.

### 3.2 Image Processing Pipeline
If an image is uploaded:
1. Pass the image to `gemini-2.5-flash` or `gemini-2.5-pro` using the `google-genai` SDK.
2. **System Prompt Instruction**: "You are an expert AI prompt engineer. Look at this image and provide the most detailed, comprehensive text prompt possible that could be fed into an AI image generator to perfectly recreate this image. Do not include introductory text, just the prompt."
3. Return the generated prompt to the frontend.

### 3.3 Video Processing & Chunking Pipeline
If a video is uploaded, determine its total duration $D$ in seconds. Apply the following chunking logic based on the user's explicit rules:
- **Rule**: If $D \le 3$ seconds, the video is treated as 1 single scene.
- **Rule**: If $D > 3$ seconds, divide it into segments of primarily 2s or 3s.
  - *Example 4s*: 2s, 2s.
  - *Example 5s*: 3s, 2s.
  - *Example 7s*: 3s, 2s, 2s.
  - *Algorithm constraint*: Divide the duration sequentially, prioritizing chunks of 3s and 2s to perfectly sum up to the total duration without leaving remainder chunks of 1s.

**For every chunk generated:**
1. **Frame Extraction**: Calculate the middle timestamp of the chunk (e.g., if a chunk is 0-3s, extract at 1.5s). Use [ffmpeg](file:///c:/Users/dkuma/Desktop/Creative%20Cloner/tools/combine_all.py#21-49) to extract exactly 1 `.jpg` frame from the original source video at this timestamp. Do not use AI to generate new frames.
2. **Gemini Analysis**: Pass the extracted original frame to the Gemini API.
   - **System Prompt Instruction**: Use the SEALCaM (Subject, Environment, Action, Lighting, Camera, Music) methodology. Provide a descriptive analysis report for this specific frame, and then output a highly detailed AI prompt capable of recreating the action in this specific frame.
3. **Compilation**: The backend compiles a JSON list containing `[ { chunk_time, image_url, analysis_report, prompt } ]` and returns it to the frontend.

---

## 4. Frontend UI/UX Specifications

### 4.1 Results Display
- The UI must dynamically render the results payload in a responsive grid or list.
- **Image Display**: Each extracted frame must be clearly visible.
- **Text Display**: The Analysis Report and Generated Prompt must be displayed cleanly formatted next to or below their corresponding image.

### 4.2 Interactivity Features
For every result block (or the single result if it was a photo), the UI must include two critical buttons:
1. **Copy Prompt**: Copies the generated text prompt to the user's OS clipboard.
2. **Copy Image**: Copies the actual image blob directly to the user's OS clipboard (using `navigator.clipboard.write`).
3. **Download Image**: Triggers an anchor tag download of the extracted `.jpg`.

---

## 5. Implementation Roadmap steps for the AI Agent

> **Instructions for the Antigravity Agent building this:**
> Please follow these exact steps sequentially when building the codebase from this PRD.

1. **Initialize Project Directory**: Create the folder structure:
   - [main.py](file:///c:/Users/dkuma/Desktop/Creative%20Cloner/media_analyzer/main.py)
   - [requirements.txt](file:///c:/Users/dkuma/Desktop/Creative%20Cloner/requirements.txt)
   - `services/video_processor.py`
   - `services/ai_analyzer.py`
   - `static/index.html`, `static/styles.css`, `static/app.js`
2. **Setup Dependencies**: Write [requirements.txt](file:///c:/Users/dkuma/Desktop/Creative%20Cloner/requirements.txt) and ensure [ffmpeg](file:///c:/Users/dkuma/Desktop/Creative%20Cloner/tools/combine_all.py#21-49) is properly invoked.
3. **Build Video Chunking Logic**: In `video_processor.py`, write the math logic that splits duration integers into arrays of 2s and 3s, and use `subprocess.run` to call FFmpeg `"-ss {timestamp} -vframes 1"` to extract and save the frames to disk.
4. **Build AI Analyzer**: In `ai_analyzer.py`, implement the Gemini API calls utilizing the system prompts detailed in Section 3.
5. **Build FastAPI Endpoints**: In [main.py](file:///c:/Users/dkuma/Desktop/Creative%20Cloner/media_analyzer/main.py), construct the `/upload` API routing to glue the video processor and AI analyzer together, parsing the returning JSON payloads.
6. **Construct the Vanilla Frontend**: Write the HTML, CSS, and JS. Ensure the design is premium (Glassmorphism, dark/slate mode) and the clipboards functions (`navigator.clipboard`) are fully operational.
7. **Verify & Test**: Auto-run test uploads (1 photo, 1 video > 4 seconds) to ensure pipelines complete without error.
