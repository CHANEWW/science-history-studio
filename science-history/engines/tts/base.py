from abc import ABC, abstractmethod
from pathlib import Path


class TTSUnavailable(RuntimeError):
    """엔진을 쓸 수 없을 때(패키지·모델 없음). 라우터가 다음 엔진으로 넘어간다."""


class TTSProvider(ABC):
    name = "base"
    ext = ".wav"   # 이 엔진이 만드는 파일 확장자

    @abstractmethod
    def generate(self, text: str, output_path: Path, style: dict | None = None) -> Path:
        """text를 output_path(wav/mp3)로 합성하고 경로를 돌려준다."""
