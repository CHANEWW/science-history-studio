import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from xml.sax.saxutils import escape
from .base import TTSProvider, TTSUnavailable


class AzureTTS(TTSProvider):
    """Azure AI Speech 정식 API(REST, SDK 없음). Edge가 쓰는 것과 같은 현수 목소리를 공식 서비스로 받는다.
    키는 환경변수 AZURE_SPEECH_KEY, 지역은 AZURE_SPEECH_REGION(예: koreacentral). 코드·커밋에 키를 넣지 않는다."""
    name = "azure"
    ext = ".mp3"
    FORMAT = "audio-24khz-48kbitrate-mono-mp3"  # Edge와 같은 형식

    def __init__(self, voice: str = "ko-KR-HyunsuMultilingualNeural", rate: str = "-5%", key: str | None = None,
                 region: str | None = None, tries: int = 4, wait: float = 3.0, opener=None):
        self.voice, self.rate, self.tries, self.wait = voice, rate, tries, wait
        self.key = key if key is not None else os.environ.get("AZURE_SPEECH_KEY", "")
        self.region = region if region is not None else os.environ.get("AZURE_SPEECH_REGION", "")
        self.opener = opener or urllib.request.urlopen

    @classmethod
    def configured(cls) -> bool:
        return bool(os.environ.get("AZURE_SPEECH_KEY") and os.environ.get("AZURE_SPEECH_REGION"))

    def ssml(self, text: str, voice: str) -> bytes:
        return (f'<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ko-KR">'
                f'<voice name="{voice}"><prosody rate="{self.rate}">{escape(text)}</prosody></voice></speak>').encode("utf-8")

    def generate(self, text, output_path, style=None):
        if not self.key or not self.region:
            raise TTSUnavailable("Azure 키 없음: .env에 AZURE_SPEECH_KEY, AZURE_SPEECH_REGION")
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        voice = (style or {}).get("voice", self.voice)
        url = f"https://{self.region}.tts.speech.microsoft.com/cognitiveservices/v1"
        last = None
        for attempt in range(1, self.tries + 1):
            req = urllib.request.Request(url, data=self.ssml(text, voice), method="POST", headers={
                "Ocp-Apim-Subscription-Key": self.key, "Content-Type": "application/ssml+xml",
                "X-Microsoft-OutputFormat": self.FORMAT, "User-Agent": "science-history-studio"})
            try:
                with self.opener(req, timeout=120) as res:
                    data = res.read()
                if not data:
                    raise RuntimeError("빈 응답")
                output_path.write_bytes(data)
                return output_path
            except urllib.error.HTTPError as e:
                last = f"HTTP {e.code}"
                if e.code in (400, 401, 403):  # 키·요청이 잘못됨: 다시 해도 소용없다
                    break
            except Exception as e:
                last = f"{type(e).__name__}: {str(e)[:150]}"
            print(f"Azure 합성 실패 {attempt}/{self.tries}: {last}", file=sys.stderr)
            if attempt < self.tries:
                time.sleep(self.wait * attempt)
        raise TTSUnavailable(f"Azure 합성 실패: {last}")
