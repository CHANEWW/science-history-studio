import json
from pathlib import Path
from .base import TTSProvider, TTSUnavailable
from .text_ko import normalize


class TTSRouter:
    """우선순위대로 시도하고, 실패하면 다음 엔진으로. 어떤 엔진이 썼는지 기록한다."""

    def __init__(self, providers: list[TTSProvider], log_path: Path | None = None):
        self.providers, self.log_path = providers, log_path

    def generate(self, text: str, output_path: Path, style: dict | None = None) -> tuple[Path, str]:
        spoken = normalize(text)
        errors = []
        for p in self.providers:
            try:
                path = p.generate(spoken, Path(output_path).with_suffix(p.ext), style)
                self._log({"engine": p.name, "text": text, "spoken": spoken, "out": str(path)})
                return path, p.name
            except TTSUnavailable as e:
                errors.append(f"{p.name}: {e}")
        raise RuntimeError("사용 가능한 TTS 엔진이 없음 → " + " | ".join(errors))

    def _log(self, row: dict):
        if self.log_path:
            self.log_path.parent.mkdir(parents=True, exist_ok=True)
            with self.log_path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(row, ensure_ascii=False) + "\n")
