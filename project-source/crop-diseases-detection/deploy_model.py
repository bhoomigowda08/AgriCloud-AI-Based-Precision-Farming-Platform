#!/usr/bin/env python3
"""Export an evaluated AgriCloud ViT checkpoint for Flask deployment."""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path

import tensorflow as tf
from tensorflow import keras

from vit_pipeline import TransformerBlock, ViTClassifier


SOURCE_DIR = Path(os.environ.get("VIT_MODEL_DIR", "models/vit"))
OUTPUT_DIR = Path(os.environ.get("VIT_EXPORT_DIR", "public/models/final_deployed_model"))
REQUIRED_FILES = (
    "best_model.keras",
    "best_model.weights.h5",
    "classes.json",
    "model_meta.json",
    "training_config.json",
    "metrics.json",
)


def main() -> None:
    if not SOURCE_DIR.is_dir():
        raise SystemExit(f"ViT training directory not found: {SOURCE_DIR}")
    missing = [name for name in REQUIRED_FILES if not (SOURCE_DIR / name).is_file()]
    if missing:
        raise SystemExit(f"Cannot export; missing training artifacts: {', '.join(missing)}")

    meta = json.loads((SOURCE_DIR / "model_meta.json").read_text(encoding="utf-8"))
    metrics = json.loads((SOURCE_DIR / "metrics.json").read_text(encoding="utf-8"))
    classes = json.loads((SOURCE_DIR / "classes.json").read_text(encoding="utf-8"))
    measured = meta.get("metrics") or {}
    if not meta.get("trained") or meta.get("evaluation_split") != "test":
        raise SystemExit("Refusing to export: checkpoint is not marked trained after held-out test evaluation.")
    if not isinstance(measured.get("accuracy"), (float, int)) or metrics.get("test_images", 0) <= 0:
        raise SystemExit("Refusing to export: measured held-out test metrics are missing.")
    if len(classes) != int(meta.get("num_classes", -1)):
        raise SystemExit("Class map size does not match model metadata.")

    try:
        model = keras.models.load_model(
            SOURCE_DIR / "best_model.keras",
            custom_objects={"ViTClassifier": ViTClassifier, "TransformerBlock": TransformerBlock},
            compile=False,
        )
    except (OSError, ValueError) as exc:
        raise SystemExit(f"Trained ViT export could not be loaded: {exc}") from exc
    image_size = int(meta.get("img_size", 224))
    output_shape = model(
        tf.zeros((1, image_size, image_size, 3), dtype=tf.float32),
        training=False,
    ).shape
    if len(output_shape) != 2 or output_shape[-1] != len(classes):
        raise SystemExit("Exported model output size does not match its class map.")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for name in REQUIRED_FILES:
        shutil.copy2(SOURCE_DIR / name, OUTPUT_DIR / name)
    model_info = {
        "name": "AgriCloud-ViT",
        "version": meta.get("version"),
        "architecture": meta.get("architecture"),
        "num_classes": len(classes),
        "input_shape": [meta.get("img_size", 224), meta.get("img_size", 224), 3],
        "metrics": measured,
        "evaluation_split": "test",
        "source": str(SOURCE_DIR.resolve()),
    }
    (OUTPUT_DIR / "model_info.json").write_text(json.dumps(model_info, indent=2), encoding="utf-8")
    print(json.dumps({"exported": str(OUTPUT_DIR.resolve()), "model": model_info}, indent=2))


if __name__ == "__main__":
    main()
