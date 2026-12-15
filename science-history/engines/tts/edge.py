import asyncio
import sys
import time
from pathlib import Path
from .base import TTSProvider, TTSUnavailable


class EdgeTTS(TTSProvider):
    """무료 대체 엔진(edge-tts, 인터넷 필요). 한국어 기본 음성: ko-KR-SunHiNeural."""
    name = "edge"
    ext = ".mp3"

    def __init__(self, voice: str = "ko-KR-SunHiNeural", rate: str = "-5%", tries: int = 4, wait: float = 3.0):
        self.voice, self.rate, self.tries, self.wait = voice, rate, tries, wait

    def generate(self, text, output_path, style=None):
        try:
            import edge_tts
        except ImportError as e:
            raise TTSUnavailable("edge-tts 미설치: pip install edge-tts") from e
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        voice = (style or {}).get("voice", self.voice)
        # 일시적인 네트워크·서비스 오류는 몇 번 다시 시도한다(실패하면 다른 목소리로 넘어가 영상 안에서 목소리가 섞인다).
        last = None
        for attempt in range(1, self.tries + 1):
            try:
                asyncio.run(edge_tts.Communicate(text, voice, rate=self.rate).save(str(output_path)))
                last = None
                break
            except Exception as e:
                output_path.unlink(missing_ok=True)
                last = e
                print(f"Edge 합성 실패 {attempt}/{self.tries}: {type(e).__name__}: {str(e)[:200]}", file=sys.stderr)
                if attempt < self.tries:
                    time.sleep(self.wait * attempt)
        if last is not None:
            raise TTSUnavailable(f"Edge 합성 실패(인터넷 확인): {type(last).__name__}: {str(last)[:200]}") from last
        if not output_path.exists() or output_path.stat().st_size == 0:
            output_path.unlink(missing_ok=True)
            raise TTSUnavailable("Edge가 빈 파일을 만듦")
        return output_path
