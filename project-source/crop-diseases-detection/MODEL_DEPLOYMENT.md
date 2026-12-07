# Model Deployment

## Export a Trained ViT

After `train_vit.py` finishes successfully, validate and copy the measured model artifacts:

```powershell
python deploy_model.py
```

The exporter refuses to run without a `.keras` model, matching weights/classes/config/metrics, `trained: true`, a held-out test evaluation, and measured test samples. It writes `best_model.keras`, `best_model.weights.h5`, `classes.json`, `model_meta.json`, `training_config.json`, `metrics.json`, and measured `model_info.json` under `public/models/final_deployed_model/`.

The Flask service loads the custom ViT weights. To serve the exported directory, set the model directory before starting the API:

```powershell
$env:VIT_MODEL_DIR = "public/models/final_deployed_model"
python api_server.py
```

By default, the API loads `models/vit`. The frontend calls `http://localhost:5000/api`; set `VITE_API_URL` to the Flask origin when deploying elsewhere.

## API Behavior

- `GET /api/health` reports Flask status and the independent `modelReady` flag.
- `POST /api/predict` accepts multipart form field `image` (JPEG, PNG, WEBP, BMP; maximum 8 MB).
- Accepted predictions include crop, disease, confidence, model, `inference_time_ms`, healthy status, and top predictions.
- A prediction below `MODEL_MIN_CONFIDENCE` (default `0.45`) is rejected with HTTP 422 and code `LOW_CONFIDENCE`.
- Missing/untrained weights return HTTP 503 with code `MODEL_NOT_READY`.
- Invalid image data is rejected; no client or server fallback invents a diagnosis.

Never deploy without a successfully trained checkpoint and its measured evaluation artifacts. The checked-in legacy metadata is not evidence that a trained model is available.