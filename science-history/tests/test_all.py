import sys
import subprocess
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from engines.tts import text_ko
from engines.tts.base import TTSProvider, TTSUnavailable
from engines.tts.router import TTSRouter
from engines.tts.qwen import QwenTTS
from validation import subtitle_check, source_check, audio_check
from workflow.create_episode import create


class Korean(unittest.TestCase):
    def test_sino(self):
        for n, s in [(0, "영"), (10, "십"), (100, "백"), (1610, "천육백십"), (2024, "이천이십사"), (10000, "만"), (12345, "만이천삼백사십오")]:
            self.assertEqual(text_ko.sino(n), s)

    def test_normalize(self):
        self.assertEqual(text_ko.normalize("1610년"), "천육백십 년")
        self.assertEqual(text_ko.normalize("위성 4개"), "위성 네 개")
        self.assertEqual(text_ko.normalize("20명"), "스무 명")
        self.assertEqual(text_ko.normalize("3.14"), "삼 점 일사")
        self.assertEqual(text_ko.normalize("약 300km"), "약 삼백 킬로미터")
        self.assertEqual(text_ko.normalize("50%"), "오십 퍼센트")

    def test_months(self):
        self.assertEqual(text_ko.normalize("1610년 1월"), "천육백십 년 일월")
        self.assertEqual(text_ko.normalize("6월 10월 12월"), "유월 시월 십이월")
        self.assertEqual(text_ko.normalize("3월 7일"), "삼월 칠 일")

    def test_presets(self):
        from engines.tts.presets import make_router
        self.assertEqual([p.name for p in make_router("calm").providers], ["edge"])
        self.assertEqual([p.name for p in make_router("lively").providers], ["edge"])
        with self.assertRaises(ValueError): make_router("x")

    def test_azure_preset_only_with_key(self):
        import os
        from unittest import mock
        from engines.tts.presets import make_router
        with mock.patch.dict(os.environ, {"AZURE_SPEECH_KEY": "k", "AZURE_SPEECH_REGION": "koreacentral"}):
            self.assertEqual([p.name for p in make_router("calm").providers], ["azure", "edge"])
        with mock.patch.dict(os.environ, {}, clear=True):
            self.assertEqual([p.name for p in make_router("calm").providers], ["edge"])

    def test_azure_engine(self):
        import tempfile, urllib.error
        from pathlib import Path
        from engines.tts.azure import AzureTTS
        from engines.tts.base import TTSUnavailable
        calls = []
        class Res:
            def __init__(s, b): s.b = b
            def read(s): return s.b
            def __enter__(s): return s
            def __exit__(s, *a): return False
        def flaky(req, timeout=0):
            calls.append(req)
            if len(calls) < 3: raise urllib.error.HTTPError(req.full_url, 503, "x", {}, None)
            return Res(b"mp3")
        with tempfile.TemporaryDirectory() as d:
            e = AzureTTS(key="k", region="koreacentral", wait=0, opener=flaky)
            out = e.generate("A & B <c>", Path(d) / "a.mp3")
            self.assertEqual(out.read_bytes(), b"mp3")
            self.assertEqual(len(calls), 3)
            body = calls[0].data.decode()
            self.assertIn("ko-KR-HyunsuMultilingualNeural", body)
            self.assertIn("A &amp; B &lt;c&gt;", body)
            self.assertEqual(calls[0].headers["Ocp-apim-subscription-key"], "k")
            def denied(req, timeout=0): raise urllib.error.HTTPError(req.full_url, 401, "x", {}, None)
            with self.assertRaises(TTSUnavailable): AzureTTS(key="k", region="r", wait=0, opener=denied).generate("a", Path(d) / "b.mp3")
            with self.assertRaises(TTSUnavailable): AzureTTS(key="", region="").generate("a", Path(d) / "c.mp3")


class Fake(TTSProvider):
    def __init__(self, name, ok): self.name, self.ok = name, ok
    def generate(self, text, output_path, style=None):
        if not self.ok: raise TTSUnavailable("down")
        self.seen = text
        return Path(output_path)


class Router(unittest.TestCase):
    def test_fallback_and_normalize(self):
        b = Fake("b", True)
        path, used = TTSRouter([Fake("a", False), b, Fake("c", True)]).generate("1610년", Path("x.wav"))
        self.assertEqual(used, "b"); self.assertEqual(b.seen, "천육백십 년")

    def test_edge_network_error_falls_through(self):
        from unittest import mock
        from engines.tts.edge import EdgeTTS
        fake = mock.MagicMock()
        fake.Communicate.return_value.save = mock.AsyncMock(side_effect=ConnectionError("offline"))
        b = Fake("b", True)
        with tempfile.TemporaryDirectory() as d, mock.patch.dict(sys.modules, {"edge_tts": fake}):
            _, used = TTSRouter([EdgeTTS(), b]).generate("안녕", Path(d) / "x.wav")
            self.assertEqual(used, "b")
            self.assertEqual(list(Path(d).iterdir()), [])   # 빈 파일이 남지 않음

    def test_all_down(self):
        with self.assertRaises(RuntimeError): TTSRouter([Fake("a", False)]).generate("a", Path("x"))

    def test_qwen_missing_package_falls_through(self):
        # qwen_tts가 설치된 환경(맥북)에서도 같은 결과가 나오도록 "없는 상태"를 흉내 낸다
        from unittest import mock
        QwenTTS._models.clear()
        with mock.patch.dict(sys.modules, {"qwen_tts": None}):
            with self.assertRaises(TTSUnavailable): QwenTTS().generate("a", Path("x"))


SRT = "1\n00:00:00,000 --> 00:00:02,000\n안녕하세요\n\n2\n00:00:01,500 --> 00:00:01,800\n겹침과 너무 짧은 자막입니다 정말로 길게 쓰면 줄 수 초과\n"


class Validation(unittest.TestCase):
    def test_subtitle(self):
        msgs = " ".join(subtitle_check.check(SRT, audio_duration=1.0))
        for key in ("겹침", "표시 시간", "한 줄", "오디오"): self.assertIn(key, msgs)
        self.assertEqual(subtitle_check.check("1\n00:00:00,000 --> 00:00:02,000\n정상 자막\n"), [])

    def test_sources(self):
        bad = {"sources": [{"title": "t", "url": "", "kind": "x"}],
               "assets": [{"origin": "archive"}, {"origin": "ai_generated"}],
               "claims": [{"status": "supported"}]}
        self.assertEqual(len(source_check.check(bad)), 5)
        ok = {"sources": [{"title": "t", "url": "u", "kind": "primary"}],
              "assets": [{"origin": "archive", "source_url": "u", "license": "PD"}, {"origin": "ai_generated", "label_on_screen": True}],
              "claims": [{"status": "supported", "source_ids": [0]}]}
        self.assertEqual(source_check.check(ok), [])

    def test_audio(self):
        with tempfile.TemporaryDirectory() as d:
            f = Path(d) / "t.wav"
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "sine=f=440:d=3", str(f)], check=True)
            self.assertAlmostEqual(audio_check.duration(str(f)), 3.0, places=1)
            self.assertTrue(any("LUFS" in i for i in audio_check.check(str(f))))  # 풀스케일 사인파 → 목표 음량 초과

    def test_episode_skeleton(self):
        with tempfile.TemporaryDirectory() as d:
            ep = create("galileo", Path(d))
            self.assertTrue((ep / "assets/images").is_dir()); self.assertTrue((ep / "sources.json").exists())


if __name__ == "__main__":
    unittest.main()
