# Dataset Setup

## Availability

No training images are present in this repository checkout. The research description of 54,305 images, 14 crop types, and 26 disease classes has not been independently verified here; it is not represented as a dataset included with this code. Obtain and review a real labeled dataset and its license before training.

PlantVillage is an external dataset. The existing dataset notes link to [PlantVillage on Kaggle](https://www.kaggle.com/datasets/emmarex/plantdisease); download and extract it yourself. This project does not download data or fabricate samples.

## Source Layout

Place source images in one directory per class:

```text
datasets/raw/
  Tomato___healthy/
    image-001.jpg
  Tomato___Early_blight/
    image-002.jpg
  Potato___Late_blight/
    image-003.jpg
```

Nested image files are accepted beneath each class directory. Supported extensions are JPG, JPEG, PNG, BMP, and WEBP. Optional class aliases can be declared in a JSON object mapping source folder names to canonical class names, for example `{"Tomato_Early_Blight":"Tomato___Early_blight"}`.

## Prepare Reproducible Splits

```powershell
python prepare_dataset.py --source datasets/raw --output datasets/unified --seed 42
```

With a class map:

```powershell
python prepare_dataset.py --source datasets/raw --output datasets/unified --class-map datasets/class_map.json --seed 42
```

The script verifies image readability, deduplicates identical file content by SHA-256, rejects identical content assigned to conflicting labels, and creates stratified `train/`, `val/`, and `test/` class folders at approximately 70/10/20 per class. It writes `dataset_manifest.json` with counts and seed. Each class must have at least three unique readable images. Existing non-empty output is preserved unless `--overwrite` is explicitly supplied.

The test split is kept separate from training and validation. The split is image-level; when a dataset contains multiple views of the same leaf/plant, group those files before using this script to prevent subject-level leakage.