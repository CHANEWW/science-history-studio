"""목소리 규칙 (사용자 결정, 2026-12-15): 영상 목소리는 무조건 Edge 현수(남) 하나로 고정한다.

분위기(calm/lively)와 상관없이 현수만 쓴다. 실패해도 다른 목소리(Qwen 등)로 바꾸지 않는다
(한 영상 안에서 목소리가 섞였음: 베게너 편). Edge가 실패하면 EdgeTTS가 먼저 여러 번 다시 시도하고,
그래도 안 되면 멈춘다. 다시 돌리면 이미 만든 장면은 건너뛰고 남은 장면만 만든다.
Qwen(engines/tts/qwen.py)은 목소리 비교 시험용으로만 남겨 둔다.

Azure 키(AZURE_SPEECH_KEY, AZURE_SPEECH_REGION)가 .env에 있으면 같은 현수 목소리를 Azure 정식 API로 먼저 받고,
실패하면 Edge 현수로 넘어간다(둘 다 같은 목소리라 섞이지 않는다). 키가 없으면 Edge만 쓴다.
"""
from .azure import AzureTTS
from .edge import EdgeTTS
from .router import TTSRouter

HYUNSU = "ko-KR-HyunsuMultilingualNeural"


def make_router(mood: str = "calm", log_path=None) -> TTSRouter:
    if mood not in ("calm", "lively"):
        raise ValueError(f"알 수 없는 분위기: {mood} (calm 또는 lively)")
    providers = [EdgeTTS(voice=HYUNSU)]
    if AzureTTS.configured():
        providers.insert(0, AzureTTS(voice=HYUNSU))
    return TTSRouter(providers, log_path)
