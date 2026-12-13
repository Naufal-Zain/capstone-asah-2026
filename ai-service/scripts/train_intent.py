"""Latih model klasifikasi intent (`/ai/chat`).

Alur:
  1. Baca dataset berlabel `data/intent_dataset.tsv` (kolom: teks, intent).
  2. Split stratifikasi 80% latih / 20% uji (random_state=42).
  3. TF-IDF kata (1–2 gram) + TF-IDF karakter (2–4 gram, `char_wb`) +
     Logistic Regression; nilai C dipilih lewat 5-fold cross-validation pada
     data latih (macro-F1). Fitur karakter membantu variasi imbuhan/typo.
  4. Evaluasi pada data uji: accuracy, macro-F1, per kelas, confusion matrix.
  5. Bandingkan dengan baseline aturan kata kunci (`classify_rules`).
  6. Simpan `models/intent_classifier.pkl` + `models/intent_classifier.metrics.json`.

Contoh:
    python -m scripts.train_intent
    python -m scripts.train_intent --dataset data/intent_dataset.tsv

Tanpa dependensi baru: scikit-learn + joblib sudah ada di requirements.txt.

Notebook pendamping: `notebooks/Training_Klasifikasi_Intent.ipynb` (alur sama,
plus tabel evaluasi dan confusion matrix).
"""
from __future__ import annotations

import argparse
import csv
import json
from collections import Counter
from datetime import datetime
from pathlib import Path

import joblib
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import FeatureUnion, Pipeline

from app.intent_classifier import classify_rules

RANDOM_STATE = 42
ROOT = Path(__file__).resolve().parents[1]
DATASET = ROOT / "data" / "intent_dataset.tsv"
ARTEFAK = ROOT / "models" / "intent_classifier.pkl"
METRIK_JSON = ROOT / "models" / "intent_classifier.metrics.json"

LABELS = ("tanya_produk", "tanya_penjualan", "pemesanan", "keluhan", "lainnya")

# Kandidat regularisasi; dipilih lewat cross-validation (bukan data uji).
C_GRID = (0.5, 1.0, 2.0, 4.0, 8.0)


def baca_dataset(path: Path) -> tuple[list[str], list[str]]:
    if not path.exists():
        raise SystemExit(f"Dataset tidak ditemukan: {path}")
    with path.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f, delimiter="\t"))
    teks = [(r.get("teks") or "").strip() for r in rows]
    label = [(r.get("intent") or "").strip() for r in rows]

    kosong = [i for i, t in enumerate(teks) if not t]
    if kosong:
        raise SystemExit(f"Ada {len(kosong)} baris tanpa teks (baris {kosong[:5]})")
    asing = sorted(set(label) - set(LABELS))
    if asing:
        raise SystemExit(f"Label tidak dikenal: {asing}. Label valid: {list(LABELS)}")

    duplikat = [t for t, n in Counter(teks).items() if n > 1]
    if duplikat:
        raise SystemExit(f"Ada {len(duplikat)} teks duplikat, mis.: {duplikat[:3]}")
    return teks, label


def buat_pipeline(c: float) -> Pipeline:
    return Pipeline([
        ("fitur", FeatureUnion([
            ("kata", TfidfVectorizer(
                lowercase=True,
                ngram_range=(1, 2),
                min_df=1,
                sublinear_tf=True,
                analyzer="word",
            )),
            ("karakter", TfidfVectorizer(
                lowercase=True,
                ngram_range=(2, 4),
                min_df=1,
                sublinear_tf=True,
                analyzer="char_wb",
            )),
        ])),
        ("clf", LogisticRegression(
            C=c,
            max_iter=2000,
            class_weight="balanced",
            random_state=RANDOM_STATE,
        )),
    ])


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset", type=Path, default=DATASET)
    parser.add_argument("--output", type=Path, default=ARTEFAK)
    parser.add_argument("--metrics", type=Path, default=METRIK_JSON)
    args = parser.parse_args()

    X, y = baca_dataset(args.dataset)
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=RANDOM_STATE, stratify=y
    )
    print(f"Dataset: {len(X)} kalimat | latih {len(X_train)} | uji {len(X_test)}")
    print("Distribusi:", dict(sorted(Counter(y).items())))

    # 1. Pilih C lewat 5-fold CV pada data latih saja.
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    skor_cv: dict[float, tuple[float, float]] = {}
    for c in C_GRID:
        skor = cross_val_score(
            buat_pipeline(c), X_train, y_train, cv=cv, scoring="f1_macro"
        )
        skor_cv[c] = (skor.mean(), skor.std())
        print(f"  C={c:<5} CV macro-F1 = {skor.mean():.4f} ± {skor.std():.4f}")
    c_terbaik = max(skor_cv, key=lambda k: skor_cv[k][0])
    cv_mean, cv_std = skor_cv[c_terbaik]
    print(f"C terbaik: {c_terbaik} (CV macro-F1 {cv_mean:.4f})")

    # 2. Latih ulang pada seluruh data latih, evaluasi pada data uji.
    pipeline = buat_pipeline(c_terbaik)
    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    accuracy = accuracy_score(y_test, y_pred)
    macro_f1 = f1_score(y_test, y_pred, average="macro")
    weighted_f1 = f1_score(y_test, y_pred, average="weighted")
    laporan = classification_report(
        y_test, y_pred, labels=list(LABELS), output_dict=True, zero_division=0
    )
    matrix = confusion_matrix(y_test, y_pred, labels=list(LABELS))

    # 3. Baseline aturan kata kunci pada data uji yang sama.
    #    Aturan mengembalikan "tidak_dikenali" untuk teks tanpa kata kunci;
    #    dipetakan ke "lainnya" agar sebanding dengan label dataset.
    aturan_pred = []
    for t in X_test:
        label = classify_rules(t)["intent"]
        aturan_pred.append("lainnya" if label == "tidak_dikenali" else label)
    aturan_accuracy = accuracy_score(y_test, aturan_pred)
    aturan_macro = f1_score(y_test, aturan_pred, average="macro")

    salah = [
        {"teks": t, "aktual": a, "prediksi": p}
        for t, a, p in zip(X_test, y_test, y_pred)
        if a != p
    ]

    metrics = {
        "nama_model": "tfidf-logreg",
        "trained_at": datetime.now().isoformat(timespec="seconds"),
        "dataset": {
            "path": str(args.dataset.relative_to(ROOT)) if args.dataset.is_relative_to(ROOT) else str(args.dataset),
            "jumlah": len(X),
            "per_kelas": dict(sorted(Counter(y).items())),
            "split": {
                "latih": len(X_train),
                "uji": len(X_test),
                "stratified": True,
                "random_state": RANDOM_STATE,
            },
        },
        "best_params": {"C": c_terbaik},
        "cv": {
            "folds": 5,
            "scoring": "macro_f1",
            "mean": round(float(cv_mean), 4),
            "std": round(float(cv_std), 4),
            "kandidat": {str(k): round(float(v[0]), 4) for k, v in skor_cv.items()},
        },
        "metrics": {
            "accuracy": round(float(accuracy), 4),
            "macro_f1": round(float(macro_f1), 4),
            "weighted_f1": round(float(weighted_f1), 4),
        },
        "per_kelas": {
            label: {
                "precision": round(float(laporan[label]["precision"]), 4),
                "recall": round(float(laporan[label]["recall"]), 4),
                "f1": round(float(laporan[label]["f1-score"]), 4),
                "support": int(laporan[label]["support"]),
            }
            for label in LABELS
        },
        "confusion_matrix": {
            "labels": list(LABELS),
            "matrix": matrix.tolist(),
        },
        "rules_baseline": {
            "accuracy": round(float(aturan_accuracy), 4),
            "macro_f1": round(float(aturan_macro), 4),
        },
        "contoh_salah": salah[:15],
        "catatan": (
            f"Dataset sintetis berlabel manual ({len(X)} kalimat, 5 kelas) yang "
            "meniru pola pertanyaan kasir/pemilik. Evaluasi memakai split "
            "stratifikasi 80/20; aturan kata kunci dijadikan baseline."
        ),
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump(
        {
            "schema_version": 1,
            "nama_model": "tfidf-logreg",
            "pipeline": pipeline,
            "labels": list(LABELS),
            "trained_at": metrics["trained_at"],
            "dataset": metrics["dataset"],
            "metrics": metrics["metrics"],
        },
        args.output,
    )
    args.metrics.write_text(
        json.dumps(metrics, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    # 4. Ringkasan untuk README.
    print("\n=== Hasil pada data uji ===")
    print(f"Accuracy    : {accuracy:.4f}")
    print(f"Macro-F1    : {macro_f1:.4f}")
    print(f"Weighted-F1 : {weighted_f1:.4f}")
    print(f"Baseline aturan: accuracy {aturan_accuracy:.4f}, macro-F1 {aturan_macro:.4f}")
    print("\nPer kelas:")
    print(classification_report(y_test, y_pred, labels=list(LABELS), zero_division=0))
    print("Confusion matrix (baris=aktual, kolom=prediksi):")
    print("             " + " ".join(f"{l[:12]:>12}" for l in LABELS))
    for label, row in zip(LABELS, matrix):
        print(f"{label:>12} " + " ".join(f"{n:>12}" for n in row))
    if salah:
        print(f"\nContoh salah klasifikasi ({len(salah)} dari {len(X_test)}):")
        for item in salah[:10]:
            print(f"  - [{item['aktual']} -> {item['prediksi']}] {item['teks']}")
    print(f"\nArtefak : {args.output}")
    print(f"Metrik  : {args.metrics}")


if __name__ == "__main__":
    main()
