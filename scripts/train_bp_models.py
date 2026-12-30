#!/usr/bin/env python3
"""
Train the camera-based blood-pressure screening models used by the EMR
`vitals-camera` control.

Data: VitalDB (open access, CC BY-NC-SA 4.0). Commercial use of models trained
on VitalDB requires a separate commercial data license from Seoul National
University Hospital. This is a screening/research model, not a clinical BP
measurement.

Usage:
    python train_bp_models.py --cases 100
    python train_bp_models.py --cases 800 --out ../../public/emr/heartbeat
"""

from __future__ import annotations

import argparse
import os

from concurrent.futures import ThreadPoolExecutor, as_completed

import numpy as np
import pandas as pd
import vitaldb
from onnxmltools import convert_sklearn, convert_xgboost
from onnxmltools.convert.common.data_types import FloatTensorType
from scipy.signal import butter, filtfilt
from sklearn.ensemble import GradientBoostingRegressor
from sklearn.metrics import mean_absolute_error
from sklearn.model_selection import GroupShuffleSplit

try:
    from xgboost import XGBRegressor

    HAS_XGBOOST = True
except Exception:  # pragma: no cover - depends on local libomp
    XGBRegressor = None
    HAS_XGBOOST = False

TARGET_FS = 125
CASES_URL = "https://api.vitaldb.net/cases"


# ==============================================================================
# 1. EXACT MATCH OF JAVASCRIPT extractMorphologicalFeatures()
# ==============================================================================
def moving_average(arr, window_size=5):
    half = window_size // 2
    out = np.zeros_like(arr, dtype=np.float32)
    for i in range(len(arr)):
        start = max(0, i - half)
        end = min(len(arr), i + half + 1)
        out[i] = np.mean(arr[start:end])
    return out


def derivative(arr):
    out = np.zeros_like(arr, dtype=np.float32)
    if len(arr) < 2:
        return out
    out[1:-1] = (arr[2:] - arr[:-2]) / 2.0
    out[0] = arr[1] - arr[0]
    out[-1] = arr[-1] - arr[-2]
    return out


def find_peaks_js_match(arr, min_distance):
    threshold = np.mean(arr) + 0.3 * np.std(arr)
    candidates = [
        i
        for i in range(1, len(arr) - 1)
        if arr[i] > threshold and arr[i] > arr[i - 1] and arr[i] >= arr[i + 1]
    ]
    peaks = []
    for idx in candidates:
        if not peaks or (idx - peaks[-1]) >= min_distance:
            peaks.append(idx)
        elif arr[idx] > arr[peaks[-1]]:
            peaks[-1] = idx
    return peaks


def compute_pulse_width(arr, start, peak, end, threshold):
    left_idx = peak
    while left_idx > start and arr[left_idx] > threshold:
        left_idx -= 1
    right_idx = peak
    while right_idx < end and arr[right_idx] > threshold:
        right_idx += 1
    return right_idx - left_idx


def extract_morphological_features(sig_125hz):
    """Expects a 125Hz 1D numpy array (e.g., 9s = 1125 samples)."""
    if len(sig_125hz) < 3 or np.std(sig_125hz) < 1e-5:
        return None
    sig = (sig_125hz - np.mean(sig_125hz)) / np.std(sig_125hz)

    smooth = moving_average(sig, 5)
    d1 = derivative(smooth)
    d2 = derivative(d1)

    peaks = find_peaks_js_match(smooth, int(0.35 * TARGET_FS))
    if len(peaks) < 3:
        return None

    beat_metrics = []
    for i in range(len(peaks) - 1):
        p1, p2 = peaks[i], peaks[i + 1]
        beat_period_sec = (p2 - p1) / TARGET_FS
        if beat_period_sec < 0.33 or beat_period_sec > 1.5:
            continue

        foot_start = max(0, p1 - int(0.35 * TARGET_FS)) + int(
            np.argmin(smooth[max(0, p1 - int(0.35 * TARGET_FS)) : p1 + 1])
        )
        foot_end = p1 + int(np.argmin(smooth[p1 : p2 + 1]))

        foot_val = smooth[foot_start]
        peak_val = smooth[p1]
        pulse_amp = peak_val - foot_val
        if pulse_amp <= 1e-5:
            continue

        # Timing features
        systolic_upstroke = (p1 - foot_start) / TARGET_FS
        diastolic_decay = (foot_end - p1) / TARGET_FS
        crest_ratio = systolic_upstroke / beat_period_sec

        # Pulse widths
        pw25 = (
            compute_pulse_width(
                smooth, foot_start, p1, foot_end, foot_val + 0.25 * pulse_amp
            )
            / TARGET_FS
        )
        pw50 = (
            compute_pulse_width(
                smooth, foot_start, p1, foot_end, foot_val + 0.50 * pulse_amp
            )
            / TARGET_FS
        )
        pw66 = (
            compute_pulse_width(
                smooth, foot_start, p1, foot_end, foot_val + 0.66 * pulse_amp
            )
            / TARGET_FS
        )
        pw75 = (
            compute_pulse_width(
                smooth, foot_start, p1, foot_end, foot_val + 0.75 * pulse_amp
            )
            / TARGET_FS
        )

        # Dicrotic notch
        notch_start = p1 + int(0.08 * TARGET_FS)
        notch_end = min(foot_end, p1 + int(0.45 * TARGET_FS))
        if notch_end > notch_start:
            notch_idx = notch_start + int(
                np.argmax(d2[notch_start : notch_end + 1])
            )
        else:
            notch_idx = notch_start

        notch_amp_ratio = (smooth[notch_idx] - foot_val) / pulse_amp
        notch_to_peak_time = (notch_idx - p1) / TARGET_FS

        # APG 2nd derivative wave ratios (a, b, c, d)
        a_idx = foot_start + int(np.argmax(d2[foot_start : p1 + 1]))
        a_val = d2[a_idx] if abs(d2[a_idx]) > 1e-6 else 1e-6

        b_end = min(foot_end, a_idx + int(0.15 * TARGET_FS))
        b_idx = a_idx + int(np.argmin(d2[a_idx : b_end + 1]))
        b_ratio = d2[b_idx] / a_val

        c_end = min(foot_end, b_idx + int(0.15 * TARGET_FS))
        c_idx = b_idx + int(np.argmax(d2[b_idx : c_end + 1]))
        c_ratio = d2[c_idx] / a_val

        d_end = min(foot_end, c_idx + int(0.15 * TARGET_FS))
        d_idx = c_idx + int(np.argmin(d2[c_idx : d_end + 1]))
        d_ratio = d2[d_idx] / a_val

        max_slope_norm = np.max(d1[foot_start : p1 + 1]) / pulse_amp

        beat_metrics.append(
            [
                60.0 / beat_period_sec,
                beat_period_sec * 1000.0,  # temporarily stores beat period for SDNN
                systolic_upstroke,
                diastolic_decay,
                crest_ratio,
                pw25,
                pw50,
                pw66,
                pw75,
                notch_amp_ratio,
                notch_to_peak_time,
                b_ratio,
                c_ratio,
                d_ratio,
                max_slope_norm,
            ]
        )

    if len(beat_metrics) < 2:
        return None

    mat = np.array(beat_metrics, dtype=np.float32)
    sdnn_ms = np.std(mat[:, 1])
    means = np.mean(mat, axis=0)
    means[1] = sdnn_ms
    return means


# ==============================================================================
# 2. FETCH & BUILD DATASET FROM VITALDB
# ==============================================================================
def bandpass_ppg(sig, fs=TARGET_FS):
    b, a = butter(2, [0.7 / (0.5 * fs), 4.0 / (0.5 * fs)], btype="band")
    return filtfilt(b, a, sig)


def load_cases_table():
    df = pd.read_csv(CASES_URL)
    # The API may return gzip bytes despite the URL lacking .gz; pandas handles
    # it when the server sets Content-Encoding: gzip. If not, fall back to
    # requests with explicit decompression.
    return df


def extract_case_windows(row, window_seconds=9):
    """Load one VitalDB case and return (X_rows, sbp_list, dbp_list)."""
    cid = int(row["caseid"])
    window_samples = window_seconds * TARGET_FS
    try:
        vals = vitaldb.load_case(cid, ["SNUADC/PLETH", "SNUADC/ART"], 1.0 / TARGET_FS)
        if vals is None or vals.ndim != 2 or vals.shape[0] < window_samples:
            return [], [], []
        ppg, abp = vals[:, 0], vals[:, 1]
    except Exception:
        return [], [], []

    age = pd.to_numeric(row["age"], errors="coerce")
    height = pd.to_numeric(row["height"], errors="coerce")
    weight = pd.to_numeric(row["weight"], errors="coerce")
    if not (np.isfinite(age) and np.isfinite(height) and np.isfinite(weight)):
        return [], [], []
    gender = 1.0 if str(row["sex"]).upper() in ("M", "MALE", "1") else 0.0
    bmi = float(weight) / ((float(height) / 100.0) ** 2)
    demo_vec = np.array(
        [float(age), gender, float(height), float(weight), bmi], dtype=np.float32
    )

    x_rows, sbp_rows, dbp_rows = [], [], []
    start_min = min(TARGET_FS * 60, max(0, len(ppg) - window_samples))
    for start in range(start_min, len(ppg) - window_samples, window_samples * 2):
        seg_ppg = ppg[start : start + window_samples]
        seg_abp = abp[start : start + window_samples]
        if np.isnan(seg_ppg).any() or np.isnan(seg_abp).any():
            continue
        abp_peaks = find_peaks_js_match(seg_abp, int(0.35 * TARGET_FS))
        if len(abp_peaks) < 3:
            continue
        sbp_vals = seg_abp[abp_peaks]
        dbp_vals = [
            np.min(seg_abp[abp_peaks[i] : abp_peaks[i + 1]])
            for i in range(len(abp_peaks) - 1)
        ]
        if not dbp_vals:
            continue
        sbp = float(np.median(sbp_vals))
        dbp = float(np.median(dbp_vals))
        if not (70 <= sbp <= 210 and 40 <= dbp <= 130 and (sbp - dbp) >= 20):
            continue
        try:
            clean_ppg = bandpass_ppg(seg_ppg, TARGET_FS)
        except Exception:
            continue
        morph_feats = extract_morphological_features(clean_ppg)
        if morph_feats is None or np.isnan(morph_feats).any():
            continue
        x_rows.append(np.concatenate([demo_vec, morph_feats]))
        sbp_rows.append(sbp)
        dbp_rows.append(dbp)
    return x_rows, sbp_rows, dbp_rows


def build_dataset(max_cases=100, window_seconds=9, workers=6):
    print("Querying VitalDB for cases with PPG + Arterial BP + demographics...")
    df_cases = load_cases_table()
    track_cases = set(vitaldb.find_cases(["SNUADC/PLETH", "SNUADC/ART"]))

    valid_cases = df_cases[
        df_cases["caseid"].isin(track_cases)
        & df_cases["age"].notna()
        & df_cases["sex"].notna()
        & df_cases["height"].notna()
        & df_cases["weight"].notna()
    ].head(max_cases)

    X, y_sbp, y_dbp, groups = [], [], [], []
    rows = [row for _, row in valid_cases.iterrows()]
    processed = 0
    with ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        futures = {pool.submit(extract_case_windows, row, window_seconds): row for row in rows}
        for future in as_completed(futures):
            row = futures[future]
            processed += 1
            try:
                x_rows, sbp_rows, dbp_rows = future.result()
            except Exception:
                x_rows, sbp_rows, dbp_rows = [], [], []
            for x, sbp, dbp in zip(x_rows, sbp_rows, dbp_rows):
                X.append(x)
                y_sbp.append(sbp)
                y_dbp.append(dbp)
                groups.append(int(row["caseid"]))
            if processed % 10 == 0 or processed == len(rows):
                print(f"  {processed}/{len(rows)} cases scanned, {len(X)} windows")

    return (
        np.array(X, dtype=np.float32),
        np.array(y_sbp, dtype=np.float32),
        np.array(y_dbp, dtype=np.float32),
        np.array(groups),
    )

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cases", type=int, default=100)
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument("--out", default="../public/emr/heartbeat")
    args = parser.parse_args()

    X, y_sbp, y_dbp, groups = build_dataset(max_cases=args.cases, workers=args.workers)
    if len(X) < 10:
        raise SystemExit(
            f"Not enough clean windows ({len(X)}). Try more cases or check VitalDB access."
        )
    print(
        f"Extracted {len(X)} clean {9}s windows across {len(np.unique(groups))} patients."
    )

    if len(np.unique(groups)) < 5:
        split = int(len(X) * 0.8)
        train_idx = np.arange(split)
        test_idx = np.arange(split, len(X))
    else:
        gss = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=42)
        train_idx, test_idx = next(gss.split(X, y_sbp, groups))

    if HAS_XGBOOST:
        model_params = dict(
            n_estimators=300,
            max_depth=5,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            random_state=42,
            n_jobs=4,
        )
        sbp_model = XGBRegressor(**model_params).fit(X[train_idx], y_sbp[train_idx])
        dbp_model = XGBRegressor(**model_params).fit(X[train_idx], y_dbp[train_idx])
        exporter = convert_xgboost
    else:
        model_params = dict(
            n_estimators=300,
            max_depth=3,
            learning_rate=0.05,
            subsample=0.8,
            random_state=42,
        )
        sbp_model = GradientBoostingRegressor(**model_params).fit(
            X[train_idx], y_sbp[train_idx]
        )
        dbp_model = GradientBoostingRegressor(**model_params).fit(
            X[train_idx], y_dbp[train_idx]
        )
        exporter = convert_sklearn

    print(
        f"Validation SBP MAE: {mean_absolute_error(y_sbp[test_idx], sbp_model.predict(X[test_idx])):.2f} mmHg"
    )
    print(
        f"Validation DBP MAE: {mean_absolute_error(y_dbp[test_idx], dbp_model.predict(X[test_idx])):.2f} mmHg"
    )

    os.makedirs(args.out, exist_ok=True)
    initial_type = [("float_input", FloatTensorType([None, X.shape[1]]))]
    convert_kwargs = {"initial_types": initial_type, "target_opset": 17}
    onnx_sbp = exporter(sbp_model, **convert_kwargs)
    sbp_path = os.path.join(args.out, "sbp_model.onnx")
    with open(sbp_path, "wb") as f:
        f.write(onnx_sbp.SerializeToString())

    onnx_dbp = exporter(dbp_model, **convert_kwargs)
    dbp_path = os.path.join(args.out, "dbp_model.onnx")
    with open(dbp_path, "wb") as f:
        f.write(onnx_dbp.SerializeToString())

    print(f"Saved {sbp_path} ({os.path.getsize(sbp_path)} bytes)")
    print(f"Saved {dbp_path} ({os.path.getsize(dbp_path)} bytes)")


if __name__ == "__main__":
    main()
