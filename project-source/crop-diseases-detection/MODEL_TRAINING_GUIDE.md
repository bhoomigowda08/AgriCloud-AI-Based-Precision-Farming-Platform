# Model Training Guide

## Prerequisites

Prepare real labeled images as described in [DATASET_SETUP.md](DATASET_SETUP.md). Training requires `train/`, `val/`, and `test/` directories with the same class-folder names. Do not train or export with a missing split or synthetic labels.

## Train

```powershell
python prepare_dataset.py --source datasets/raw --output datasets/unified --seed 42
python train_vit.py --data datasets/unified --epochs 40 --batch-size 16 --seed 42
```

The custom ViT uses CPU automatically or a visible TensorFlow GPU. Deterministic seeds, early stopping, validation-loss learning-rate reduction, and best-validation checkpointing are enabled. Training augmentation is applied only to the training batches. Set architecture and optimizer parameters with `--img-size`, `--patch-size`, `--embed-dim`, `--depth`, `--num-heads`, `--mlp-dim`, `--dropout-rate`, and `--learning-rate`.

## Evaluation and Outputs

After selecting the best validation checkpoint, the script evaluates the held-out test split and writes to `models/vit/`:

- `best_model.keras` and `best_model.weights.h5`
- `classes.json` with the exact output-index mapping
- `model_meta.json` marked trained only after a measured test evaluation
- `training_config.json`, `training_history.json`, and `metrics.json`
- `classification_report.json`, `confusion_matrix.json`, `training_history.png`, and `confusion_matrix.png`

Accuracy, macro precision/recall/F1, loss, and per-class metrics are computed from this run. No metric is hardcoded, and no research-paper accuracy is assumed. The trainer will not produce a trained marker if training does not produce a best checkpoint.