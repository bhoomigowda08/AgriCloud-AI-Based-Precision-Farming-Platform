"""AgriCloud Severity Estimator Module.

Estimates leaf infection severity percentage and classifies lesion stages
using computer vision leaf segmentation and lesion colorimetry.
Based on AgriCloud Precision Farming Platform specifications.
"""

from __future__ import annotations

import base64
import cv2
import numpy as np


def estimate_infection(bgr_image: np.ndarray) -> dict:
    """Analyze a crop leaf image in BGR format and estimate infection severity.

    Returns:
        dict containing affected area percentage, healthy area percentage,
        severity category, lesion count, visual mask overlay (base64),
        and recommended action.
    """
    if bgr_image is None or bgr_image.size == 0:
        return {
            "affectedAreaPercentage": 0.0,
            "healthyAreaPercentage": 100.0,
            "severity": "Unknown",
            "stage": "None",
            "status": "Invalid Image",
            "lesionCount": 0,
            "recommendedAction": "Upload a valid crop leaf image.",
            "visualMask": "",
        }

    # Ensure fixed working dimensions for consistent analysis
    work_img = cv2.resize(bgr_image, (256, 256))
    hsv = cv2.cvtColor(work_img, cv2.COLOR_BGR2HSV)
    lab = cv2.cvtColor(work_img, cv2.COLOR_BGR2LAB)

    # 1. Segment the leaf from background (leaves have distinct green/yellow/brown range)
    # Plant tissue mask: Hue in [20, 95] (green-yellow) with saturation > 25, value > 25
    # Also include yellowish/brownish foliage [10, 25] with higher saturation
    mask_green = cv2.inRange(hsv, np.array([25, 30, 30]), np.array([95, 255, 255]))
    mask_chlorotic = cv2.inRange(hsv, np.array([12, 35, 35]), np.array([25, 255, 255]))
    mask_brown = cv2.inRange(hsv, np.array([5, 40, 25]), np.array([20, 220, 180]))

    leaf_mask = cv2.bitwise_or(mask_green, cv2.bitwise_or(mask_chlorotic, mask_brown))

    # Morphological cleanup on leaf mask
    kernel_clean = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
    leaf_mask = cv2.morphologyEx(leaf_mask, cv2.MORPH_CLOSE, kernel_clean)
    leaf_mask = cv2.morphologyEx(leaf_mask, cv2.MORPH_OPEN, kernel_clean)

    total_leaf_pixels = int(np.count_nonzero(leaf_mask))
    total_pixels = work_img.shape[0] * work_img.shape[1]

    # If the leaf mask is too small or covers whole frame (e.g., solid color/noise)
    if total_leaf_pixels < 500:
        # Fallback to whole frame minus near-white/near-black background
        gray = cv2.cvtColor(work_img, cv2.COLOR_BGR2GRAY)
        _, leaf_mask = cv2.threshold(gray, 240, 255, cv2.THRESH_BINARY_INV)
        total_leaf_pixels = max(int(np.count_nonzero(leaf_mask)), 1)

    # 2. Segment diseased lesions (necrotic brown/black spots, yellow rust/halos)
    # Healthy green tissue mask:
    healthy_green = cv2.inRange(hsv, np.array([33, 45, 40]), np.array([85, 255, 230]))

    # Lesions are leaf parts that deviate from healthy green
    potential_lesion = cv2.bitwise_and(leaf_mask, cv2.bitwise_not(healthy_green))

    # Refine lesion mask using color thresholds for necrosis, rust, and blights
    # Dark necrotic spots (low luminance, higher a* in Lab)
    l_chan, a_chan, _b_chan = cv2.split(lab)
    necrotic_dark = cv2.bitwise_and(
        cv2.inRange(l_chan, 10, 120),
        cv2.inRange(hsv, np.array([0, 30, 20]), np.array([28, 255, 170]))
    )
    # Yellow chlorotic halos
    yellow_chlorotic = cv2.inRange(hsv, np.array([16, 50, 90]), np.array([32, 255, 255]))

    lesion_mask = cv2.bitwise_or(necrotic_dark, yellow_chlorotic)
    lesion_mask = cv2.bitwise_and(lesion_mask, potential_lesion)
    lesion_mask = cv2.bitwise_and(lesion_mask, leaf_mask)

    # Filter out single pixel noise
    kernel_lesion = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    lesion_mask = cv2.morphologyEx(lesion_mask, cv2.MORPH_OPEN, kernel_lesion)

    diseased_pixels = int(np.count_nonzero(lesion_mask))
    affected_pct = round((diseased_pixels / float(total_leaf_pixels)) * 100.0, 2)
    # Clamp to realistic bounds
    affected_pct = min(max(affected_pct, 0.0), 100.0)
    healthy_pct = round(100.0 - affected_pct, 2)

    # 3. Connected components to count distinct lesion spots
    num_labels, _labels, stats, _centroids = cv2.connectedComponentsWithStats(lesion_mask, connectivity=8)
    # Exclude background label 0 and small noise (< 4 pixels)
    valid_lesions = [s for s in stats[1:] if s[cv2.CC_STAT_AREA] >= 4]
    lesion_count = len(valid_lesions)

    # 4. Severity classification tiers based on precision agricultural standards
    if affected_pct < 1.0 and lesion_count <= 1:
        severity = "Healthy"
        stage = "Healthy Tissue"
        status = "Healthy"
        action = "Crop leaf tissue is healthy. Maintain normal irrigation, balanced nutrition, and routine crop scouting."
    elif affected_pct < 8.0:
        severity = "Mild"
        stage = "Early Stage (Phase 1)"
        status = "Infected"
        action = "Early disease onset detected. Isolate affected plants, prune symptomatic lower leaves, and apply preventive bio-fungicide or neem oil."
    elif affected_pct < 22.0:
        severity = "Moderate"
        stage = "Established Infection (Phase 2)"
        status = "Infected"
        action = "Active foliar infection spreading. Apply targeted fungicide/bactericide spray, eliminate overhead sprinkling, and ensure canopy ventilation."
    else:
        severity = "Severe"
        stage = "Advanced / Critical (Phase 3)"
        status = "Infected"
        action = "Critical lesion coverage exceeding 22%. Immediate curative systemic treatment recommended. Contact local agricultural extension officer."

    # 5. Create visualization mask overlay
    overlay = work_img.copy()
    # Highlight lesions with bright coral/red color
    overlay[lesion_mask > 0] = [30, 40, 230]  # BGR: Vivid reddish coral
    blended = cv2.addWeighted(work_img, 0.65, overlay, 0.35, 0)

    # Draw contours around lesions for clear bounding
    contours, _ = cv2.findContours(lesion_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(blended, contours, -1, (0, 255, 255), 1)  # Yellow border around lesions

    # Encode blended image to base64 JPEG
    _, buffer = cv2.imencode(".jpg", blended, [cv2.IMWRITE_JPEG_QUALITY, 85])
    visual_b64 = "data:image/jpeg;base64," + base64.b64encode(buffer).decode("utf-8")

    return {
        "affectedAreaPercentage": affected_pct,
        "healthyAreaPercentage": healthy_pct,
        "severity": severity,
        "stage": stage,
        "status": status,
        "lesionCount": lesion_count,
        "leafAreaPixels": total_leaf_pixels,
        "diseasedPixels": diseased_pixels,
        "recommendedAction": action,
        "visualMask": visual_b64,
    }
