# Models Folder

## Verified Status

This checkout contains no trained model weights. Historical MobileNet descriptions and accuracy values previously listed here cannot be verified against an artifact in the repository and are not current performance claims. The Flask service uses the custom ViT pipeline in `vit_pipeline.py`; it refuses inference until a trained, evaluated checkpoint exists.

## Structure

```
models/
└── vit/                      # Created only by a real completed training run
    ├── best_model.keras
    ├── best_model.weights.h5
    ├── classes.json
    └── model_meta.json
```

## Trained Models

No model download source or compatible pretrained ViT weights are configured. Prepare a real dataset and train the custom ViT:

```bash
python prepare_dataset.py --source datasets/raw --output datasets/unified --seed 42
python train_vit.py --data datasets/unified
```

## Architecture and Metrics

The AgriCloud ViT uses patch embedding, learned positional encoding, transformer encoder blocks, multi-head self-attention, residual MLP blocks, and a softmax head. Image size, patch size, embedding width, depth, attention heads, and MLP width are configurable. There are no current measured metrics because no dataset or trained checkpoint is included.

## Model Files

Each trained model directory contains:

1. **best_model.keras** - The exported full Keras ViT model
2. **best_model.weights.h5** - Weights loaded by Flask
3. **classes.json** - Class index to name mapping
4. **model_meta.json** - Architecture and measured held-out test metrics

## Usage

### Load Model in Python

```python
from tensorflow import keras
import json

# Load the ViT after registering its custom classes
from vit_pipeline import TransformerBlock, ViTClassifier
model = keras.models.load_model(
    'models/vit/best_model.keras',
    custom_objects={'ViTClassifier': ViTClassifier, 'TransformerBlock': TransformerBlock},
)

# Load class names
with open('models/crop_disease_real/classes.json') as f:
    classes = json.load(f)

# Model input is RGB with values in [0, 255]; resize and normalization are in-model.
probabilities = model.predict(image_array)
predicted_class = classes[str(probabilities.argmax())]
```

### Use with API Server

```bash
# Model is automatically loaded by the API server
python api_server.py
```

## Model Deployment

Trained models are deployed to:
- `public/models/final_deployed_model/` - For production API use
- Flask API server at `http://localhost:5000`
- React frontend integration

## Training New Models

See `DATASET_SETUP.md` and `MODEL_TRAINING_GUIDE.md` for the supported ViT workflow.

Quick start:
```bash
# Install dependencies
pip install -r requirements.txt

# Train model
python train_vit.py --data datasets/unified

# Test model
python test_all_models.py
```
