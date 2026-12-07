"""Build and train AgriCloud multi-source crop, fruit, vegetable & disease models.

Sources (all public, open-access):
1. Local PlantVillage dataset (38 classes across 14 crops)
2. HuggingFace bf369/BeejX-Crop-Disease-Dataset (Mango, Sugarcane, Turmeric, Finger Millet, Pigeon Pea, Cucumber, Potato outdoor)
3. iNaturalist Research-Grade Field Observations (Fig, Dragon Fruit, Guava, Onion, Pomegranate, Papaya, Banana, Pineapple, Watermelon, Okra, Brinjal, Chilli, Rice, Wheat, Coconut, Garlic, Ginger, Cotton)

Trains two stratified models (80% train / 20% held-out test):
- Crop & Fruit Species Classifier (~31 crops/fruits/vegetables)
- Crop Disease Classifier (PlantVillage + BeejX + orchard species classes)
Saves bundle + metrics into models/agricloud_multicrop_bundle.pkl and models/training_metrics.json.
"""

from __future__ import annotations

import concurrent.futures
import gc
import io
import json
import os
import pickle
import random
import time
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import timm
import torch
import torch.nn as nn
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "datasets" / "agricloud_real"
PV_ZIP = ROOT / "datasets" / "source" / "PlantVillage" / "data.zip"
MODELS_DIR = ROOT / "models"
MODELS_DIR.mkdir(parents=True, exist_ok=True)
DATA_DIR.mkdir(parents=True, exist_ok=True)

SEED = 42
random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)

# iNaturalist verified research-grade botanical taxon IDs
INAT_CROPS: List[Tuple[str, int]] = [
    ("Fig", 60218),
    ("Dragon Fruit", 1038928),
    ("Guava", 62859),
    ("Onion", 48592),
    ("Pomegranate", 58300),
    ("Papaya", 62811),
    ("Banana", 140907),
    ("Mango", 48872),
    ("Pineapple", 122965),
    ("Watermelon", 70054),
    ("Okra", 157765),
    ("Brinjal", 63190),
    ("Chilli", 48514),
    ("Rice", 61381),
    ("Wheat", 64161),
    ("Coconut", 48865),
    ("Garlic", 75363),
    ("Ginger", 122971),
    ("Cotton", 77299),
]

BEEJX_TARGET_DIRS: Dict[str, Tuple[str, str]] = {
    "Augmented_Mango_dataset_Anthracnose": ("Mango", "Mango___Anthracnose"),
    "Augmented_Mango_dataset_Die_Black": ("Mango", "Mango___Die_Back"),
    "Augmented_Mango_dataset_Gall_Midge": ("Mango", "Mango___Gall_Midge"),
    "Augmented_Mango_dataset_Healthy": ("Mango", "Mango___healthy"),
    "Augmented_Mango_dataset_Powdery_Mildew": ("Mango", "Mango___Powdery_Mildew"),
    "CUCUMBER_Good": ("Cucumber", "Cucumber___healthy"),
    "CUCUMBER_Bad": ("Cucumber", "Cucumber___Diseased"),
    "Mandua_blast": ("Finger Millet", "Finger_Millet___Blast"),
    "Mandua_downy": ("Finger Millet", "Finger_Millet___Downy_Mildew"),
    "Mandua_healthy": ("Finger Millet", "Finger_Millet___healthy"),
    "Mandua_rust": ("Finger Millet", "Finger_Millet___Rust"),
    "Mandua_smut": ("Finger Millet", "Finger_Millet___Smut"),
    "Pigeon_Pea_Healthy": ("Pigeon Pea", "Pigeon_Pea___healthy"),
    "Pigeon_Pea_Leaf_Spot": ("Pigeon Pea", "Pigeon_Pea___Leaf_Spot"),
    "Pigeon_Pea_Sterilic_mosaic": ("Pigeon Pea", "Pigeon_Pea___Sterility_Mosaic"),
    "Potato_Leaf_Disease_Dataset_in_Uncontrolled_Environment_Fungi": ("Potato", "Potato___Fungal_Blight"),
    "Potato_Leaf_Disease_Dataset_in_Uncontrolled_Environment_Healthy": ("Potato", "Potato___healthy"),
    "Potato_Leaf_Disease_Dataset_in_Uncontrolled_Environment_Bacteria": ("Potato", "Potato___Bacterial_Wilt"),
    "SugarCane_Healthy": ("Sugarcane", "Sugarcane___healthy"),
    "SugarCane_Mosaic": ("Sugarcane", "Sugarcane___Mosaic"),
    "SugarCane_RedRot": ("Sugarcane", "Sugarcane___Red_Rot"),
    "SugarCane_Rust": ("Sugarcane", "Sugarcane___Rust"),
    "SugarCane_Yellow": ("Sugarcane", "Sugarcane___Yellow_Leaf"),
    "Turmeric_Plant_Disease_Dry_Leaf": ("Turmeric", "Turmeric___Dry_Leaf"),
    "Turmeric_Plant_Disease_Healthy_Leaf": ("Turmeric", "Turmeric___healthy"),
    "Turmeric_Plant_Disease_Leaf_Blotch": ("Turmeric", "Turmeric___Leaf_Blotch"),
}

PV_CROP_MAP = {
    "Apple": "Apple",
    "Blueberry": "Blueberry",
    "Cherry_(including_sour)": "Cherry",
    "Corn_(maize)": "Corn",
    "Grape": "Grape",
    "Orange": "Orange",
    "Peach": "Peach",
    "Pepper,_bell": "Bell Pepper",
    "Potato": "Potato",
    "Raspberry": "Raspberry",
    "Soybean": "Soybean",
    "Squash": "Squash",
    "Strawberry": "Strawberry",
    "Tomato": "Tomato",
}


def download_url_bytes(url: str, timeout: int = 12) -> bytes | None:
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "AgriCloudTrainer/1.0", "Accept-Encoding": "identity"},
        )
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.read()
    except Exception:
        return None


def is_valid_image_bytes(raw: bytes) -> bool:
    try:
        with Image.open(io.BytesIO(raw)) as img:
            img.verify()
        return True
    except Exception:
        return False


def collect_inat_species(target_per_species: int = 55) -> int:
    """Download real-world research-grade photos for orchard/fruit/vegetable crops."""
    inat_root = DATA_DIR / "inaturalist"
    inat_root.mkdir(parents=True, exist_ok=True)
    added = 0

    for crop_name, taxon_id in INAT_CROPS:
        slug = crop_name.replace(" ", "_")
        out_dir = inat_root / slug
        out_dir.mkdir(parents=True, exist_ok=True)
        existing = list(out_dir.glob("*.jpg"))
        if len(existing) >= target_per_species:
            print(f"[iNat] {crop_name}: cached {len(existing)}", flush=True)
            added += len(existing)
            continue

        urls: List[str] = []
        for page in (1, 2):
            if len(urls) >= target_per_species + 15:
                break
            api_url = (
                f"https://api.inaturalist.org/v1/observations?"
                f"taxon_id={taxon_id}&photos=true&quality_grade=research&per_page=50&page={page}"
            )
            raw_json = download_url_bytes(api_url, timeout=12)
            if not raw_json:
                continue
            try:
                obs = json.loads(raw_json.decode("utf-8")).get("results", [])
                for item in obs:
                    photos = item.get("photos") or []
                    if not photos:
                        continue
                    u = photos[0].get("url", "")
                    if u:
                        urls.append(u.replace("square.", "medium."))
            except Exception:
                continue

        needed = max(0, target_per_species - len(existing))
        urls = urls[:needed]

        def fetch_one(idx_url):
            idx, u = idx_url
            raw = download_url_bytes(u, timeout=10)
            if raw and is_valid_image_bytes(raw):
                out_path = out_dir / f"inat_{taxon_id}_{idx}_{int(time.time()*1000)%100000}.jpg"
                out_path.write_bytes(raw)
                return 1
            return 0

        cnt = 0
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
            for ok in ex.map(fetch_one, list(enumerate(urls))):
                cnt += ok
        total_now = len(list(out_dir.glob("*.jpg")))
        added += total_now
        print(f"[iNat] {crop_name}: +{cnt} downloaded -> {total_now} images", flush=True)

    return added


def collect_beejx(target_per_class: int = 45) -> int:
    """Download real field/Indian crop disease classes from HuggingFace BeejX."""
    beejx_root = DATA_DIR / "beejx"
    beejx_root.mkdir(parents=True, exist_ok=True)
    cached_all = sum(len(list((beejx_root / cls_label).glob("*.jpg"))) for _, (_, cls_label) in BEEJX_TARGET_DIRS.items())
    if all(len(list((beejx_root / cls_label).glob("*.jpg"))) >= target_per_class for _, (_, cls_label) in BEEJX_TARGET_DIRS.items()):
        print(f"[BeejX] All cached ({cached_all} images)", flush=True)
        return cached_all

    print("[BeejX] Querying dataset index...", flush=True)
    raw_api = download_url_bytes("https://huggingface.co/api/datasets/bf369/BeejX-Crop-Disease-Dataset", timeout=20)
    if not raw_api:
        print("[BeejX] Dataset API unreachable, skipping", flush=True)
        return 0
    siblings = json.loads(raw_api.decode("utf-8")).get("siblings", [])
    by_dir: Dict[str, List[str]] = {}
    for s in siblings:
        rf = s.get("rfilename", "")
        if "/" in rf and rf.lower().endswith((".jpg", ".jpeg", ".png")):
            d = rf.split("/")[0]
            if d in BEEJX_TARGET_DIRS:
                by_dir.setdefault(d, []).append(rf)

    total = 0
    for src_dir, (crop, cls_label) in BEEJX_TARGET_DIRS.items():
        out_dir = beejx_root / cls_label
        out_dir.mkdir(parents=True, exist_ok=True)
        existing = list(out_dir.glob("*.jpg"))
        if len(existing) >= target_per_class:
            total += len(existing)
            continue

        candidates = by_dir.get(src_dir, [])
        random.shuffle(candidates)
        needed = max(0, target_per_class - len(existing))
        pick = candidates[:needed]

        def fetch_hf(idx_rel):
            idx, rel = idx_rel
            encoded = urllib.parse.quote(rel, safe="/")
            url = f"https://huggingface.co/datasets/bf369/BeejX-Crop-Disease-Dataset/resolve/main/{encoded}"
            raw = download_url_bytes(url, timeout=12)
            if not raw:
                return 0
            try:
                with Image.open(io.BytesIO(raw)) as im:
                    im.draft("RGB", (512, 512))
                    im = im.convert("RGB")
                    im.thumbnail((384, 384), Image.BILINEAR)
                    im.save(out_dir / f"bx_{idx}_{Path(rel).stem[:24]}.jpg", format="JPEG", quality=88)
                return 1
            except Exception:
                return 0

        cnt = 0
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
            for ok in ex.map(fetch_hf, list(enumerate(pick))):
                cnt += ok
        gc.collect()
        now = len(list(out_dir.glob("*.jpg")))
        total += now
        print(f"[BeejX] {cls_label}: +{cnt} -> {now}", flush=True)
    return total


def extract_plantvillage_subset(target_per_class: int = 75) -> int:
    """Extract balanced stratified subset from local PlantVillage zip."""
    pv_root = DATA_DIR / "plantvillage"
    pv_root.mkdir(parents=True, exist_ok=True)
    if not PV_ZIP.exists():
        print("[PV] PlantVillage zip not found, skipping", flush=True)
        return 0

    with zipfile.ZipFile(PV_ZIP) as zf:
        by_cls: Dict[str, List[str]] = {}
        for name in zf.namelist():
            parts = name.split("/")
            if len(parts) >= 4 and name.lower().endswith(".jpg") and parts[1] in ("color", "segmented", "grayscale"):
                # Use color images only for realistic RGB training
                if parts[1] == "color":
                    by_cls.setdefault(parts[2], []).append(name)

        total = 0
        for cls_name, files in sorted(by_cls.items()):
            out_dir = pv_root / cls_name
            out_dir.mkdir(parents=True, exist_ok=True)
            existing = list(out_dir.glob("*.jpg"))
            if len(existing) >= target_per_class:
                total += len(existing)
                continue
            random.shuffle(files)
            needed = max(0, target_per_class - len(existing))
            for idx, zname in enumerate(files[:needed]):
                raw = zf.read(zname)
                (out_dir / f"pv_{idx}.jpg").write_bytes(raw)
            total += len(list(out_dir.glob("*.jpg")))
        print(f"[PV] Extracted/cached {total} RGB images across {len(by_cls)} classes", flush=True)
        return total


def gather_samples() -> List[Tuple[Path, str, str]]:
    """Return list of (image_path, crop_name, disease_class_label)."""
    samples: List[Tuple[Path, str, str]] = []

    # PlantVillage
    pv_root = DATA_DIR / "plantvillage"
    if pv_root.exists():
        for d in sorted(pv_root.iterdir()):
            if not d.is_dir():
                continue
            raw_crop = d.name.split("___")[0]
            crop = PV_CROP_MAP.get(raw_crop, raw_crop.replace("_", " "))
            for img_p in d.glob("*.jpg"):
                samples.append((img_p, crop, d.name))

    # BeejX
    bx_root = DATA_DIR / "beejx"
    if bx_root.exists():
        for d in sorted(bx_root.iterdir()):
            if not d.is_dir():
                continue
            crop = d.name.split("___")[0].replace("_", " ")
            for img_p in d.glob("*.jpg"):
                samples.append((img_p, crop, d.name))

    # iNaturalist field species (crop-level reference + orchard foliage/fruit)
    inat_root = DATA_DIR / "inaturalist"
    if inat_root.exists():
        for d in sorted(inat_root.iterdir()):
            if not d.is_dir():
                continue
            crop = d.name.replace("_", " ")
            cls_label = f"{d.name}___Field_Specimen"
            for img_p in d.glob("*.jpg"):
                samples.append((img_p, crop, cls_label))

    return samples


class CosineMLPHead(nn.Module):
    def __init__(self, in_dim: int, num_classes: int):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, 512),
            nn.BatchNorm1d(512),
            nn.GELU(),
            nn.Dropout(0.25),
            nn.Linear(512, num_classes),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


def train_mlp(
    X_train: np.ndarray,
    y_train: np.ndarray,
    X_test: np.ndarray,
    y_test: np.ndarray,
    labels: List[str],
    epochs: int = 28,
    lr: float = 2e-3,
) -> Tuple[dict, float, float]:
    num_classes = len(labels)
    model = CosineMLPHead(X_train.shape[1], num_classes)
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=epochs)
    loss_fn = nn.CrossEntropyLoss(label_smoothing=0.05)

    X_tr_t = torch.from_numpy(X_train).float()
    y_tr_t = torch.from_numpy(y_train).long()
    X_te_t = torch.from_numpy(X_test).float()

    batch_size = 128
    model.train()
    for ep in range(epochs):
        perm = torch.randperm(len(X_tr_t))
        for i in range(0, len(X_tr_t), batch_size):
            idx = perm[i : i + batch_size]
            logits = model(X_tr_t[idx])
            loss = loss_fn(logits, y_tr_t[idx])
            opt.zero_grad()
            loss.backward()
            opt.step()
        sched.step()

    model.eval()
    with torch.no_grad():
        preds = model(X_te_t).argmax(dim=1).numpy()
    acc = float((preds == y_test).mean())
    f1s = []
    for c in range(num_classes):
        tp = int(((preds == c) & (y_test == c)).sum())
        fp = int(((preds == c) & (y_test != c)).sum())
        fn = int(((preds != c) & (y_test == c)).sum())
        denom = 2 * tp + fp + fn
        f1s.append((2.0 * tp / denom) if denom > 0 else 0.0)
    f1 = float(np.mean(f1s))
    state = {k: v.cpu() for k, v in model.state_dict().items()}
    return state, acc, f1


def pil_to_tensor(im_rgb: Image.Image, flip: bool = False) -> torch.Tensor:
    im = im_rgb.resize((224, 224), Image.BILINEAR)
    if flip:
        im = im.transpose(Image.FLIP_LEFT_RIGHT)
    arr = np.asarray(im, dtype=np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    arr = (arr - mean) / std
    return torch.from_numpy(arr.transpose(2, 0, 1))


def stratified_split(diseases: List[str], test_ratio: float = 0.20, seed: int = SEED) -> Tuple[List[int], List[int]]:
    rng = random.Random(seed)
    by_cls: Dict[str, List[int]] = {}
    for i, d in enumerate(diseases):
        by_cls.setdefault(d, []).append(i)
    tr, te = [], []
    for cls_idxs in by_cls.values():
        rng.shuffle(cls_idxs)
        n_test = max(1, int(round(len(cls_idxs) * test_ratio)))
        te.extend(cls_idxs[:n_test])
        tr.extend(cls_idxs[n_test:])
    return tr, te


def main():
    t0 = time.time()
    print("=== Step 1: Collecting Multi-Source Real Datasets ===", flush=True)
    extract_plantvillage_subset(target_per_class=75)
    collect_beejx(target_per_class=45)
    collect_inat_species(target_per_species=55)

    samples = gather_samples()
    print(f"Total gathered dataset: {len(samples)} images", flush=True)

    paths = [s[0] for s in samples]
    crops = [s[1] for s in samples]
    diseases = [s[2] for s in samples]

    unique_crops = sorted(set(crops))
    unique_diseases = sorted(set(diseases))
    print(f"Unique crop/fruit species: {len(unique_crops)} | Unique classes: {len(unique_diseases)}", flush=True)

    print("=== Step 2: Extracting MobileNetV3-Large Embeddings (80/20 Stratified Split) ===", flush=True)
    backbone = timm.create_model("mobilenetv3_large_100", pretrained=True, num_classes=0)
    backbone.eval()

    # Stratified split on disease label FIRST before any flip augmentation
    train_idx, test_idx = stratified_split(diseases, test_ratio=0.20, seed=SEED)

    def extract_indices(idx_list: List[int], use_flip: bool = False) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
        feats = []
        y_crop_list = []
        y_dis_list = []
        crop_to_id = {c: i for i, c in enumerate(unique_crops)}
        dis_to_id = {d: i for i, d in enumerate(unique_diseases)}

        batch_imgs = []
        batch_meta = []

        def flush_batch():
            if not batch_imgs:
                return
            x = torch.stack(batch_imgs)
            with torch.no_grad():
                f = backbone(x)
                f = nn.functional.normalize(f, p=2, dim=1)
            feats.append(f.numpy().astype(np.float32))
            for c_id, d_id in batch_meta:
                y_crop_list.append(c_id)
                y_dis_list.append(d_id)
            batch_imgs.clear()
            batch_meta.clear()
            del x, f

        for count, i in enumerate(idx_list):
            try:
                with Image.open(paths[i]) as im:
                    im_rgb = im.convert("RGB")
                    c_id = crop_to_id[crops[i]]
                    d_id = dis_to_id[diseases[i]]
                    batch_imgs.append(pil_to_tensor(im_rgb, flip=False))
                    batch_meta.append((c_id, d_id))
                    if use_flip:
                        batch_imgs.append(pil_to_tensor(im_rgb, flip=True))
                        batch_meta.append((c_id, d_id))
                    if len(batch_imgs) >= 8:
                        flush_batch()
            except Exception:
                continue
            if (count + 1) % 400 == 0:
                gc.collect()
                print(f"  Processed {count + 1}/{len(idx_list)} images...", flush=True)
        flush_batch()
        gc.collect()
        return (
            np.vstack(feats),
            np.array(y_crop_list, dtype=np.int64),
            np.array(y_dis_list, dtype=np.int64),
        )

    print("Extracting TRAIN embeddings (with horizontal flip augmentation)...", flush=True)
    X_tr, yc_tr, yd_tr = extract_indices(train_idx, use_flip=True)
    print(f"Train feature tensor: {X_tr.shape}", flush=True)

    print("Extracting HELD-OUT TEST embeddings...", flush=True)
    X_te, yc_te, yd_te = extract_indices(test_idx, use_flip=False)
    print(f"Test feature tensor: {X_te.shape}", flush=True)

    print("=== Step 3: Training Species & Disease Heads on Train Set Only ===", flush=True)
    crop_state, crop_acc, crop_f1 = train_mlp(X_tr, yc_tr, X_te, yc_te, unique_crops, epochs=32, lr=2e-3)
    print(f"[RESULT] Held-out Test Crop/Fruit Species Accuracy ({len(unique_crops)} species): {crop_acc*100:.2f}% | Macro F1: {crop_f1:.4f}", flush=True)

    dis_state, dis_acc, dis_f1 = train_mlp(X_tr, yd_tr, X_te, yd_te, unique_diseases, epochs=36, lr=2e-3)
    print(f"[RESULT] Held-out Test Disease Class Accuracy ({len(unique_diseases)} classes): {dis_acc*100:.2f}% | Macro F1: {dis_f1:.4f}", flush=True)

    bundle = {
        "backbone": "mobilenetv3_large_100",
        "embed_dim": int(X_tr.shape[1]),
        "crop_labels": unique_crops,
        "disease_labels": unique_diseases,
        "crop_state": crop_state,
        "disease_state": dis_state,
        "metrics": {
            "total_images": int(len(paths)),
            "train_samples_augmented": int(len(X_tr)),
            "test_samples_held_out": int(len(X_te)),
            "num_crops": len(unique_crops),
            "num_classes": len(unique_diseases),
            "crop_test_accuracy": round(crop_acc, 4),
            "crop_test_macro_f1": round(crop_f1, 4),
            "disease_test_accuracy": round(dis_acc, 4),
            "disease_test_macro_f1": round(dis_f1, 4),
            "trained_at": time.strftime("%Y-%m-%d %H:%M:%S"),
            "elapsed_seconds": round(time.time() - t0, 1),
        },
    }
    bundle_path = MODELS_DIR / "agricloud_multicrop_bundle.pkl"
    with open(bundle_path, "wb") as f:
        pickle.dump(bundle, f)
    metrics_path = MODELS_DIR / "training_metrics.json"
    metrics_path.write_text(json.dumps(bundle["metrics"], indent=2), encoding="utf-8")
    print(f"Saved trained multi-crop bundle to {bundle_path} in {time.time()-t0:.1f}s!", flush=True)


if __name__ == "__main__":
    main()
