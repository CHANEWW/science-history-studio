"""ffmpeg 기반 음량·길이 측정 (loudnorm 분석 모드)."""
import json
import re
import subprocess


def duration(path: str) -> float:
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "default=nw=1:nk=1", path], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


def loudness(path: str) -> dict:
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-af",
                        "loudnorm=print_format=json", "-f", "null", "-"], capture_output=True, text=True)
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", p.stderr, re.S)
    if not m:
        raise RuntimeError("loudnorm 결과를 읽지 못함")
    j = json.loads(m.group(0))
    return {"lufs": float(j["input_i"]), "true_peak": float(j["input_tp"])}


def check(path: str, target_lufs: float = -14.0, tolerance: float = 2.0) -> list[str]:
    issues, d = [], duration(path)
    if d < 1:
        issues.append(f"오디오가 너무 짧음({d:.1f}s)")
    l = loudness(path)
    if abs(l["lufs"] - target_lufs) > tolerance:
        issues.append(f"음량 {l['lufs']:.1f} LUFS (목표 {target_lufs}±{tolerance})")
    if l["true_peak"] > -1.0:
        issues.append(f"true peak {l['true_peak']:.1f} dBTP > -1.0")
    return issues
