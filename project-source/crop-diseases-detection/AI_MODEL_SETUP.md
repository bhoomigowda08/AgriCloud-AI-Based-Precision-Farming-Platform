# AgriCloud AI Model Setup

## Verified State

The repository contains a configurable custom TensorFlow Vision Transformer, but no trained ViT checkpoint and no image dataset. The files under `public/models/final_deployed_model/` are legacy class/metadata files; they are not a usable model. The recorded legacy accuracy values are not verified by weights in this checkout and must not be used as current model performance.

The ViT is initialized from random weights and trained from scratch. No compatible pretrained ViT weights are included or downloaded automatically. Until training completes on real labeled images, Flask reports `modelReady: false` and `/api/predict` returns `MODEL_NOT_READY`.

## Environment

Use Python 3.11 for the verified TensorFlow 2.15 environment. Install dependencies from the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

The supported compatibility range pins TensorFlow below 2.16, NumPy below 2, and OpenCV below 4.11. The frontend build remains separate and can be verified with `npm run build`.

## Model Architecture

The custom ViT includes RGB resizing and normalization, 16x16 patch embedding, a learned class token and positional embeddings, configurable pre-normalized transformer encoder blocks with multi-head self-attention and MLP residuals, and a softmax classification head. Architecture size is configurable through the `train_vit.py` command-line options. It is not a pretrained or fine-tuned model.

## Start the API

From the project directory, after training or exporting a trained model:

```powershell
python api_server.py
```

The default model directory is `models/vit`. Set `VIT_MODEL_DIR` before starting Flask to load another directory containing `best_model.weights.h5`, `classes.json`, and `model_meta.json`. `MODEL_MIN_CONFIDENCE` defaults to `0.45` and must be between 0 and 1 for useful behavior.

Check `GET /api/health`. A healthy Flask process is not sufficient: inference is available only when `modelReady` is `true` and checkpoint metadata confirms measured test metrics.