"""분위기별 목소리 프리셋 (사용자가 직접 들어보고 선택, 2026-12-09).

calm   : 잔잔한 다큐 → Edge 현수(남). 빠르고 무료.
lively : 발랄한 영상 → Qwen Aiden(남). 느리지만 맥북 안에서 실행. 실패 시 현수로 대체.
"""
from .edge import EdgeTTS
from .qwen import QwenTTS
from .router import TTSRouter

HYUNSU = "ko-KR-HyunsuMultilingualNeural"


def make_router(mood: str = "calm", log_path=None) -> TTSRouter:
    if mood == "calm":
        providers = [EdgeTTS(voice=HYUNSU), QwenTTS(speaker="Aiden")]
    elif mood == "lively":
        providers = [QwenTTS(speaker="Aiden"), EdgeTTS(voice=HYUNSU)]
    else:
        raise ValueError(f"알 수 없는 분위기: {mood} (calm 또는 lively)")
    return TTSRouter(providers, log_path)
