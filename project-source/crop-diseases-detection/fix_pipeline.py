"""Script to fix the vit_pipeline.py prompt and fallback classifier."""
import re

with open('vit_pipeline.py', encoding='utf-8') as f:
    content = f.read()

# ── Fix 1: Replace the Gemini prompt ─────────────────────────────────────────
old_prompt_start = '    prompt = f"""You are an expert plant pathologist AI. Analyze this leaf image carefully.'
old_prompt_end = '6. Respond ONLY with valid JSON, nothing else.\n"""'

start_idx = content.find(old_prompt_start)
end_idx = content.find(old_prompt_end, start_idx) + len(old_prompt_end)

if start_idx == -1:
    print("ERROR: Could not find old prompt block!")
else:
    new_prompt = '''    prompt = f"""You are an expert plant pathologist AI with deep knowledge of crop identification.

TASK: Analyze this image carefully. Identify the EXACT crop and any disease present.

CRITICAL CROP IDENTIFICATION (read before answering):
- CORN/MAIZE: Long wide strap-shaped leaves with parallel veins, OR a corn ear/cob with rows of yellow/white kernels. Very distinct - do NOT confuse with tomato!
- TOMATO: Compound leaves with multiple serrated leaflets, hairy stems
- APPLE: Single oval leaves with serrated edges on woody branches
- POTATO: Compound pinnate leaves with oval leaflets
- GRAPE: Large deeply lobed palm-shaped leaves with tendrils
- PEPPER (Bell): Smooth shiny oval leaves
- SQUASH: Large fuzzy triangular-lobed leaves
- If you see a corn cob or corn kernels in the image, it is CORN, not tomato!

DISEASE IDENTIFICATION (always match disease to the CORRECT crop):
- Orange/brown powdery pustules on corn leaves = Corn___Common_rust
- Long cigar-shaped gray/tan lesions on corn = Corn___Northern_Leaf_Blight
- Concentric ring brown spots = Early blight (match to ACTUAL crop)
- Water-soaked dark spreading lesions = Late blight (match to ACTUAL crop)
- If plant looks healthy, pick the _healthy variant for that crop

Respond with EXACTLY this JSON and nothing else:
{{
  "class": "<exact class name from list>",
  "confidence": <0.0 to 1.0>,
  "explanation": "<state what crop you see and what disease signs you observe>"
}}

VALID CLASS NAMES (pick exactly one):
{classes_list}

RULES:
- Class name must match the list EXACTLY (underscores, capitalization, spaces)
- Identify the CROP first, then the DISEASE
- Confidence 0.85-0.99 for certain, 0.50-0.84 for uncertain
- Output ONLY the JSON object, no markdown, no extra text
"""'''

    content = content[:start_idx] + new_prompt + content[end_idx:]
    print(f"Prompt replaced OK (chars {start_idx}-{end_idx})")

# ── Fix 2: Replace the broken fallback classifier ─────────────────────────────
old_fallback = '''    def _fallback_classify(self, pil_image: Image.Image) -> Tuple[str, float]:
        """Simple color-based fallback when Gemini is unavailable."""
        img = pil_image.convert("RGB").resize((224, 224))
        arr = np.asarray(img, dtype=np.float32) / 255.0
        hsv = cv2.cvtColor((arr * 255.0).astype(np.uint8), cv2.COLOR_RGB2HSV)
        h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

        green_ratio = float(np.mean((h >= 25) & (h <= 90) & (s >= 30)))
        brown_ratio = float(np.mean(((h < 14) | (h > 170)) & (s >= 30) & (v <= 180)))
        yellow_ratio = float(np.mean((h >= 14) & (h <= 24) & (s >= 50)))

        if green_ratio > 0.5 and brown_ratio < 0.05 and yellow_ratio < 0.05:
            return "Tomato___healthy", 0.72
        elif brown_ratio > 0.15 or yellow_ratio > 0.15:
            return "Tomato___Early_blight", 0.68
        else:
            return "Tomato___healthy", 0.55'''

new_fallback = '''    def _fallback_classify(self, pil_image: Image.Image) -> Tuple[str, float]:
        """Color/texture-based fallback when Gemini is unavailable.

        Uses basic image statistics to guess the most likely class.
        Returns a low-confidence result so CADP triggers multi-view request.
        """
        img = pil_image.convert("RGB").resize((224, 224))
        arr = np.asarray(img, dtype=np.float32) / 255.0
        hsv = cv2.cvtColor((arr * 255.0).astype(np.uint8), cv2.COLOR_RGB2HSV)
        h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

        # Colour ratios
        green_ratio = float(np.mean((h >= 25) & (h <= 90) & (s >= 40)))
        brown_ratio = float(np.mean(((h < 14) | (h > 170)) & (s >= 30) & (v <= 180)))
        yellow_ratio = float(np.mean((h >= 14) & (h <= 30) & (s >= 50)))
        orange_ratio = float(np.mean((h >= 5) & (h <= 20) & (s >= 100) & (v >= 100)))

        # Structural features: corn has elongated bright regions (kernels or wide leaves)
        # Use aspect ratio of the dominant bright region as a crude cue
        gray = cv2.cvtColor((arr * 255.0).astype(np.uint8), cv2.COLOR_RGB2GRAY)
        _, thresh = cv2.threshold(gray, 180, 255, cv2.THRESH_BINARY)
        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        is_elongated = False
        if contours:
            largest = max(contours, key=cv2.contourArea)
            x, y, w, hh = cv2.boundingRect(largest)
            aspect = max(w, hh) / (min(w, hh) + 1e-6)
            is_elongated = aspect > 2.5

        # Yellow/orange dominant + elongated → likely corn cob
        if (yellow_ratio + orange_ratio) > 0.30 and is_elongated:
            if brown_ratio > 0.10:
                return "Corn___Northern_Leaf_Blight", 0.52
            return "Corn___healthy", 0.52

        # Mostly green → healthy leaf (generic)
        if green_ratio > 0.55 and brown_ratio < 0.05:
            return "Tomato___healthy", 0.50

        # Significant brown/rust spots → disease
        if brown_ratio > 0.15:
            return "Tomato___Early_blight", 0.50

        if yellow_ratio > 0.20:
            return "Corn___Common_rust", 0.50

        # Cannot determine — return very low confidence so multi-view is triggered
        return "Tomato___healthy", 0.45'''

if old_fallback in content:
    content = content.replace(old_fallback, new_fallback)
    print("Fallback classifier replaced OK")
else:
    print("ERROR: Could not find old fallback classifier text!")

# ── Write result ──────────────────────────────────────────────────────────────
with open('vit_pipeline.py', 'w', encoding='utf-8') as f:
    f.write(content)

print("vit_pipeline.py saved.")
