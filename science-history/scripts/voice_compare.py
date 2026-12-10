"""남자 목소리 비교: Edge(InJoon, Hyunsu) + Qwen(Uncle_Fu, Ryan, Aiden)이 같은 대본을 읽는다."""
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from engines.tts.edge import EdgeTTS
from engines.tts.qwen import QwenTTS
from engines.tts.text_ko import normalize
from validation import audio_check

TEXT = normalize("1610년 1월, 갈릴레이는 직접 만든 망원경으로 목성을 관측했습니다. "
                 "그는 목성 곁에서 작은 별 네 개를 발견했습니다. 며칠 동안 지켜본 결과, 이 별들은 목성을 따라 움직이고 있었습니다.")
out = ROOT / "samples"
out.mkdir(exist_ok=True)
jobs = [
    ("Edge InJoon(남)", EdgeTTS(voice="ko-KR-InJoonNeural"), "male_edge_injoon.mp3"),
    ("Edge Hyunsu(남)", EdgeTTS(voice="ko-KR-HyunsuMultilingualNeural"), "male_edge_hyunsu.mp3"),
]
q = QwenTTS()
for spk, desc in [("Uncle_Fu", "낮고 부드러운 중년 남성(중국어 화자)"), ("Ryan", "리듬감 있는 남성(영어 화자)"), ("Aiden", "밝은 남성(영어 화자)")]:
    jobs.append((f"Qwen {spk}", q, f"male_qwen_{spk.lower()}.wav", {"speaker": spk}, desc))

rows = []
for job in jobs:
    name, prov, fn = job[0], job[1], job[2]
    style = job[3] if len(job) > 3 else None
    t = time.time()
    try:
        prov.generate(TEXT, out / fn, style)
        d = audio_check.duration(str(out / fn))
        rows.append(f"| {name} | 성공 | {time.time()-t:.1f}초 | {d:.1f}초 | {fn} |")
    except Exception as e:
        rows.append(f"| {name} | 실패 | - | - | {str(e)[:100].replace('|','/')} |")
    print(rows[-1], flush=True)
print("\n| 목소리 | 결과 | 시간 | 길이 | 파일/사유 |\n|---|---|---|---|---|\n" + "\n".join(rows))
