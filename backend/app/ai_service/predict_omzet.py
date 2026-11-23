#!/usr/bin/env python3
"""
Inference script untuk Asisten AI Omzet Harian Bacitul
Membaca model_prediksi_omzet_harian_v2.pkl dan mengembalikan prediksi omzet 7 hari ke depan.
"""
import sys
import json
import pickle
import warnings
import numpy as np
import pandas as pd
from datetime import datetime, timedelta
from pathlib import Path

# Suppress sklearn warnings untuk output JSON bersih
warnings.filterwarnings('ignore')

MODEL_PATH = Path(__file__).parent.parent.parent / "storage" / "app" / "models" / "model_prediksi_omzet_harian_v2.pkl"

def load_model():
    if not MODEL_PATH.exists():
        # Fallback ke path OneDrive jika belum disalin
        alt_path = Path("/mnt/c/Users/Asus/OneDrive/File/Program ASAH/Capstone Project/model/model_prediksi_omzet_harian_v2.pkl")
        if alt_path.exists():
            with open(alt_path, 'rb') as f:
                return pickle.load(f)
        raise FileNotFoundError(f"Model not found at {MODEL_PATH} or {alt_path}")
    
    with open(MODEL_PATH, 'rb') as f:
        return pickle.load(f)

def predict_next_days(last_date_str, lag1, lag3, lag7, days=7):
    model = load_model()
    last_date = datetime.strptime(last_date_str, "%Y-%m-%d")
    base_date = datetime(2026, 4, 1) # tanggal awal dataset
    
    current_lag1 = lag1
    current_lag3 = lag3
    current_lag7 = lag7
    
    predictions = []
    
    for i in range(1, days + 1):
        target_date = last_date + timedelta(days=i)
        hari_ke = (target_date - base_date).days
        hari_minggu = target_date.weekday()
        adalah_weekend = 1 if hari_minggu >= 5 else 0
        
        feature_cols = ['hari_ke', 'hari_minggu', 'adalah_weekend', 'omzet_lag1', 'omzet_lag3', 'omzet_lag7']
        features = pd.DataFrame([[hari_ke, hari_minggu, adalah_weekend, current_lag1, current_lag3, current_lag7]], columns=feature_cols)
        pred_omzet = model.predict(features)[0]
        
        predictions.append({
            "tanggal": target_date.strftime("%Y-%m-%d"),
            "hari": target_date.strftime("%A"),
            "prediksi_omzet": round(float(pred_omzet), -3) # pembulatan ribuan terdekat
        })
        
        # Shift lags untuk hari berikutnya
        current_lag7 = current_lag3
        current_lag3 = current_lag1
        current_lag1 = pred_omzet
        
    return predictions

if __name__ == "__main__":
    # Contoh testing dengan data dummy terakhir
    # Tanggal terakhir di dataset: 2026-10-31, omzet terakhir ~2.5 juta
    last_date = "2026-10-31"
    lag1 = 2500000.0
    lag3 = 2300000.0
    lag7 = 2100000.0
    
    if len(sys.argv) > 1:
        last_date = sys.argv[1]
        lag1 = float(sys.argv[2])
        lag3 = float(sys.argv[3])
        lag7 = float(sys.argv[4])
        
    preds = predict_next_days(last_date, lag1, lag3, lag7)
    print(json.dumps(preds, indent=2))
