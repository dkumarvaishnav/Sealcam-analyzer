import os
import base64
from google import genai
from google.genai import types
from dotenv import load_dotenv

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

# System prompts
IMAGE_SYSTEM_PROMPT = (
    "You are an expert AI prompt engineer. Look at this image and provide the most "
    "detailed, comprehensive text prompt possible that could be fed into an AI image "
    "generator to perfectly recreate this image. Do not include introductory text, "
    "just the prompt."
)

VIDEO_FRAME_SYSTEM_PROMPT = (
    "You are an expert AI video and cinematography analyst using the SEALCaM framework. "
    "Analyze this video frame using the following methodology:\n\n"
    "- **S (Subject)**: Describe the main subject(s) — appearance, clothing, expression, pose.\n"
    "- **E (Environment)**: Describe the setting, background, objects, and spatial context.\n"
    "- **A (Action)**: Describe what is happening — movement, gestures, interactions.\n"
    "- **L (Lighting)**: Describe lighting direction, quality, color temperature, shadows, highlights.\n"
    "- **Ca (Camera)**: Describe the camera angle, shot type (close-up, wide, etc.), lens effects, depth of field.\n"
    "- **M (Music/Mood)**: Infer the mood, tone, and what music might accompany this scene.\n\n"
    "After your SEALCaM analysis, provide a highly detailed AI prompt capable of "
    "recreating the exact action, composition, and mood of this specific frame. "
    "Format your response in two clearly labeled sections:\n\n"
    "## Analysis Report\n[Your SEALCaM analysis here]\n\n"
    "## Generated Prompt\n[Your detailed recreation prompt here]"
)


def _load_image_part(image_path: str) -> types.Part:
    """Load an image file and return it as a Gemini Part."""
    ext = os.path.splitext(image_path)[1].lower()
    mime_map = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
    }
    mime_type = mime_map.get(ext, "image/jpeg")

    with open(image_path, "rb") as f:
        image_data = f.read()

    return types.Part.from_bytes(data=image_data, mime_type=mime_type)


async def analyze_image(image_path: str, model: str = "gemini-2.5-flash") -> str:
    """
    Analyze an uploaded image and generate a detailed recreation prompt.
    
    Returns:
        The generated prompt text.
    """
    image_part = _load_image_part(image_path)

    response = await client.aio.models.generate_content(
        model=model,
        contents=[image_part],
        config=types.GenerateContentConfig(
            system_instruction=IMAGE_SYSTEM_PROMPT,
            max_output_tokens=4096,
        ),
    )

    return response.text or "[No prompt generated — the model returned an empty response for this image.]"


async def analyze_video_frame(image_path: str, model: str = "gemini-2.5-flash") -> dict:
    """
    Analyze a single video frame using SEALCaM methodology.
    
    Returns:
        Dict with 'analysis_report' and 'prompt' keys.
    """
    image_part = _load_image_part(image_path)

    response = await client.aio.models.generate_content(
        model=model,
        contents=[image_part],
        config=types.GenerateContentConfig(
            system_instruction=VIDEO_FRAME_SYSTEM_PROMPT,
            max_output_tokens=4096,
        ),
    )

    full_text = response.text

    # Handle None/empty responses (e.g. safety filters, blank frames)
    if not full_text:
        return {
            "analysis_report": "[No analysis available — the model returned an empty response for this frame. This can happen with very dark, blurry, or content-filtered frames.]",
            "prompt": "[No prompt generated for this frame.]"
        }

    # Parse the response into analysis_report and prompt sections
    analysis_report = ""
    prompt = ""

    if "## Generated Prompt" in full_text:
        parts = full_text.split("## Generated Prompt")
        analysis_section = parts[0]
        prompt = parts[1].strip()

        if "## Analysis Report" in analysis_section:
            analysis_report = analysis_section.split("## Analysis Report")[1].strip()
        else:
            analysis_report = analysis_section.strip()
    elif "## Analysis Report" in full_text:
        analysis_report = full_text.split("## Analysis Report")[1].strip()
        prompt = full_text
    else:
        # Fallback: use the whole text as both
        analysis_report = full_text
        prompt = full_text

    return {
        "analysis_report": analysis_report,
        "prompt": prompt
    }
