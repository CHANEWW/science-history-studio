import asyncio
from pathlib import Path
from .base import TTSProvider, TTSUnavailable


class EdgeTTS(TTSProvider):
    """무료 대체 엔진(edge-tts, 인터넷 필요). 한국어 기본 음성: ko-KR-SunHiNeural."""
    name = "edge"
    ext = ".mp3"

    def __init__(self, voice: str = "ko-KR-SunHiNeural", rate: str = "-5%"):
        self.voice, self.rate = voice, rate

    def generate(self, text, output_path, style=None):
        try:
            import edge_tts
        except ImportError as e:
            raise TTSUnavailable("edge-tts 미설치: pip install edge-tts") from e
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        voice = (style or {}).get("voice", self.voice)
        try:
            asyncio.run(edge_tts.Communicate(text, voice, rate=self.rate).save(str(output_path)))
        except Exception as e:  # 인터넷 끊김·서비스 오류 → 다음 엔진으로 넘어가도록
            output_path.unlink(missing_ok=True)
            raise TTSUnavailable(f"Edge 합성 실패(인터넷 확인): {type(e).__name__}") from e
        if not output_path.exists() or output_path.stat().st_size == 0:
            output_path.unlink(missing_ok=True)
            raise TTSUnavailable("Edge가 빈 파일을 만듦")
        return output_path
