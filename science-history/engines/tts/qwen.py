from pathlib import Path
from .base import TTSProvider, TTSUnavailable


class QwenTTS(TTSProvider):
    """Qwen3-TTS 어댑터. API는 공식 README(QwenLM/Qwen3-TTS) 기준: Qwen3TTSModel.generate_custom_voice.

    상태: 코드는 공식 문서대로 작성했으나 **M1 Pro 실행은 아직 검증 전**이다(공식 예제는 CUDA 기준).
    맥북에서 `bash scripts/tts_test.sh`로 검증하고 결과는 TTS_RESULT.md에 기록한다.
    Apple Silicon: device mps → 실패 시 cpu로 자동 전환, flash-attn 없이 sdpa 사용.
    """
    name = "qwen"
    _models: dict = {}

    def __init__(self, model: str = "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice", speaker: str = "Sohee",
                 language: str = "Korean", device: str = "auto"):
        self.model_id, self.speaker, self.language, self.device = model, speaker, language, device

    def _load(self):
        key = (self.model_id, self.device)
        if key in self._models:
            return self._models[key]
        try:
            import torch
            from qwen_tts import Qwen3TTSModel
        except ImportError as e:
            raise TTSUnavailable("qwen-tts 미설치: pip install -U qwen-tts soundfile") from e
        devices = [self.device] if self.device != "auto" else (["mps"] if torch.backends.mps.is_available() else []) + ["cpu"]
        last = None
        for dev in devices:
            try:
                m = Qwen3TTSModel.from_pretrained(self.model_id, device_map=dev, dtype=torch.float32,
                                                  attn_implementation="sdpa")
                self._models[key] = m
                self.loaded_device = dev
                return m
            except Exception as e:  # 장치/메모리 문제 → 다음 장치 시도
                last = e
        raise TTSUnavailable(f"Qwen3-TTS 모델 로드 실패: {last}")

    def generate(self, text, output_path, style=None):
        model = self._load()
        try:
            import soundfile as sf
        except ImportError as e:
            raise TTSUnavailable("soundfile 미설치: pip install soundfile") from e
        s = style or {}
        try:
            wavs, sr = model.generate_custom_voice(text=text, language=s.get("language", self.language),
                                                   speaker=s.get("speaker", self.speaker),
                                                   **({"instruct": s["instruct"]} if s.get("instruct") else {}))
        except Exception as e:
            raise TTSUnavailable(f"Qwen3-TTS 합성 실패: {e}") from e
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        sf.write(str(output_path), wavs[0], sr)
        return output_path
