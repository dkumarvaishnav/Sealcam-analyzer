# Media Analyzer

A sleek, robust web application to process, analyze, and extract generative prompts from images and videos using Google's incredible **Gemini** API.

Built with a lightning-fast FastAPI backend and a beautiful modern **Glassmorphism** frontend, Media Analyzer is powerful enough to handle concurrent video frame analysis smoothly without breaking API rate limits.

## ✨ Features

- **Media Support**: Upload both images (JPG, PNG, WEBP) and videos (MP4, MOV, MKV, AVI).
- **Concurrent Video Processing**: Analyzes frames of your video simultaneously (with safety limits) skipping the dreaded sequential wait.
- **Fast Frame Extraction**: Integrates seamlessly with FFmpeg to extract multiple FPS (Frames Per Second) flawlessly.
- **Beautiful UI**: Highly responsive Glassmorphism design with elegant dark themes and micro-animations.
- **Click-to-Copy & Download**: Export generated prompts directly to your clipboard or download analyzed frames to your machine.

## 🚀 Prerequisites

1. **Python 3.9+**
2. **FFmpeg**: Must be installed and accessible in your system's `PATH`. ([Download here](https://ffmpeg.org/download.html))
3. **Gemini API Key**: Grab one from [Google AI Studio](https://aistudio.google.com/).

## 🛠️ Setup & Installation

1. **Clone the repository:**
   ```bash
   git clone https://github.com/your-username/video-analyzer.git
   cd video-analyzer
   ```

2. **Create a virtual environment (Recommended):**
   ```bash
   python -m venv venv
   # On Windows
   venv\Scripts\activate
   # On Mac/Linux
   source venv/bin/activate
   ```

3. **Install the dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Environment Variables:**
   Rename `.env.example` to `.env` and fill in your Gemini API key:
   ```bash
   GEMINI_API_KEY=your_api_key_here
   ```

## 💻 Usage

Run the local FastAPI server using `uvicorn`:

```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```
Then, open your browser and navigate to `http://localhost:8000`.

## 📁 Repository Structure

```
video-analyzer/
│
├── main.py                # FastAPI server & route handlers
├── services/              # Business logic (video processing, AI modeling)
├── static/                # Frontend assets (HTML, CSS, JS)
├── temp_uploads/          # Ignored folder where user uploads temporarily exist
├── .env.example           # Example environment variables
├── .gitignore             # Git ignore file
└── requirements.txt       # Python dependencies
```

## 🔒 Privacy & Security
Files uploaded to `temp_uploads` are deleted by the system immediately once the user closes the session or a new file is uploaded, preventing server bloat or privacy leaks. `temp_uploads` is thoroughly ignored in `.gitignore`.
