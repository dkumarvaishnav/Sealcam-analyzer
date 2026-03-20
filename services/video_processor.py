import subprocess
import json
import os
import uuid


def get_video_duration(video_path: str) -> float:
    """Get video duration in seconds using ffprobe."""
    cmd = [
        "ffprobe",
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        video_path
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, check=True)
    info = json.loads(result.stdout)
    return float(info["format"]["duration"])


def extract_frame(video_path: str, timestamp: float, output_path: str) -> str:
    """Extract a single JPEG frame at the given timestamp using ffmpeg."""
    cmd = [
        "ffmpeg",
        "-y",
        "-ss", str(timestamp),
        "-i", video_path,
        "-vframes", "1",
        "-q:v", "2",
        output_path
    ]
    subprocess.run(cmd, capture_output=True, text=True, check=True)
    return output_path


def process_video(video_path: str, fps: int = 2) -> list[dict]:
    """
    Extract frames from video at the specified FPS rate with uniform spacing.
    
    Args:
        video_path: Path to the source video file.
        fps: Number of frames to extract per second (default 2).
    
    Returns:
        List of dicts with 'timestamp' and 'frame_path' keys.
    """
    duration = get_video_duration(video_path)
    interval = 1.0 / fps  # e.g., 2 FPS → every 0.5s

    # Build list of timestamps with uniform spacing
    timestamps = []
    t = 0.0
    while t < duration:
        timestamps.append(round(t, 3))
        t += interval

    # Ensure we have at least one frame
    if not timestamps:
        timestamps = [0.0]

    # Create output directory for this session's frames
    base_dir = os.path.dirname(video_path)
    session_id = os.path.splitext(os.path.basename(video_path))[0]
    frames_dir = os.path.join(base_dir, f"{session_id}_frames")
    os.makedirs(frames_dir, exist_ok=True)

    frames = []
    for i, ts in enumerate(timestamps):
        frame_filename = f"frame_{i:04d}_{ts:.3f}s.jpg"
        frame_path = os.path.join(frames_dir, frame_filename)
        extract_frame(video_path, ts, frame_path)
        frames.append({
            "timestamp": ts,
            "frame_path": frame_path
        })

    return frames
