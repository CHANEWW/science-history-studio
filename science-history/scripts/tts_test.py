"""한국어 TTS 시험: Edge(무료)와 Qwen3-TTS를 같은 대본으로 합성하고 시간·음량·메모리를 TTS_RESULT.md에 기록."""
import resource
import sys
import time
import traceback
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engines.tts.edge import EdgeTTS
from engines.tts.qwen import QwenTTS
from engines.tts.text_ko import normalize
from validation import audio_check

SCRIPT = ("1610년 1월, 갈릴레이는 직접 만든 망원경으로 목성을 관측했습니다. "
          "그는 목성 곁에서 작은 별 네 개를 발견했습니다. "
          "며칠 동안 지켜본 결과, 이 별들은 목성을 따라 움직이고 있었습니다.")
out = ROOT / "samples"
out.mkdir(exist_ok=True)
rows = []


def peak_mb():
    r = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return r / 1e6 if sys.platform == "darwin" else r / 1e3   # darwin: bytes, linux: KB


def run(provider, filename):
    path = out / filename
    t = time.time()
    try:
        provider.generate(normalize(SCRIPT), path)
        el = time.time() - t
        dur = audio_check.duration(str(path))
        ld = audio_check.loudness(str(path))
        rows.append((provider.name, "성공", f"{el:.1f}초", f"{dur:.1f}초", f"{ld['lufs']:.1f} LUFS", f"{peak_mb():.0f} MB",
                     getattr(provider, "loaded_device", "-"), path.name))
    except Exception as e:
        traceback.print_exc()
        rows.append((provider.name, "실패", f"{time.time()-t:.1f}초", "-", "-", f"{peak_mb():.0f} MB", "-", str(e)[:150].replace("|", "/")))


run(EdgeTTS(), "galileo_edge.mp3")
run(QwenTTS(), "galileo_qwen.wav")

md = ["# TTS 시험 결과", "", f"대본(읽는 말로 변환 후): {normalize(SCRIPT)}", "",
      "| 엔진 | 결과 | 합성 시간 | 음성 길이 | 음량 | 최대 메모리 | 장치 | 비고/파일 |", "|---|---|---|---|---|---|---|---|"]
md += ["| " + " | ".join(r) + " |" for r in rows]
(ROOT / "TTS_RESULT.md").write_text("\n".join(md) + "\n", encoding="utf-8")
print("\n".join(md))
print("\n직접 들어볼 파일은 samples/ 폴더에 있습니다.")
