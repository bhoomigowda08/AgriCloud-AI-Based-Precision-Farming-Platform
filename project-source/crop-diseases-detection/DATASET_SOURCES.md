# Real training dataset record

## Selected source

The first real AgriCloud ViT checkpoint uses the color configuration of the official PlantVillage distribution by Mohanty, Hughes, and Salathé:

- Source: https://huggingface.co/datasets/mohanty/PlantVillage
- Original repository: https://github.com/spMohanty/PlantVillage-Dataset
- Paper: https://doi.org/10.3389/fpls.2016.01419
- Declared dataset licence: CC BY-SA 3.0 on the dataset card. Verify current terms before redistributing data or derived artifacts.
- Size: 54,306 images, 38 crop/disease-health classes, 14 crop species, 26 disease conditions plus healthy classes.
- Images: RGB leaf images, primarily collected under controlled backgrounds; field generalization is a known limitation.
- Leakage control: the source provides leaf-grouped train/test manifests and `leaf_id` metadata. `prepare_plantvillage.py` preserves the official test split and creates validation groups from the official training groups.

## Supported classes

Apple (Apple scab, Black rot, Cedar apple rust, healthy); Blueberry (healthy); Cherry (Powdery mildew, healthy); Corn/maize (Cercospora leaf spot/Gray leaf spot, Common rust, Northern Leaf Blight, healthy); Grape (Black rot, Esca/Black Measles, Leaf blight/Isariopsis Leaf Spot, healthy); Orange (Huanglongbing/Citrus greening); Peach (Bacterial spot, healthy); Bell pepper (Bacterial spot, healthy); Potato (Early blight, Late blight, healthy); Raspberry (healthy); Soybean (healthy); Squash (Powdery mildew); Strawberry (Leaf scorch, healthy); Tomato (Bacterial spot, Early blight, Late blight, Leaf Mold, Septoria leaf spot, Spider mites, Target Spot, Tomato Yellow Leaf Curl Virus, Tomato mosaic virus, healthy).

This is the verified scope for the trained model. The repository’s older claims about an additional 35-class Indian-crop dataset are not used until a separate licensed dataset is supplied and evaluated; no class is silently relabelled as another disease.

## Limitations

PlantVillage is a benchmark dataset with controlled imagery. A high held-out score on it must not be presented as field accuracy. The dashboard must keep the validation-derived reject threshold and show an uncertain result for low-confidence or unsupported imagery.
