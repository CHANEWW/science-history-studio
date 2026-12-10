"""파이프라인용 TTS 명령줄: python tts_cli.py --text-file in.txt --out out.mp3 --mood calm|lively
실제로 만들어진 파일 경로(엔진에 따라 확장자가 바뀔 수 있음)를 `<out>.path` 파일에 적는다."""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from engines.tts.presets import make_router


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--text-file", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--mood", default="calm", choices=["calm", "lively"])
    a = ap.parse_args(argv)
    text = Path(a.text_file).read_text(encoding="utf-8").strip()
    out = Path(a.out)
    path, engine = make_router(a.mood).generate(text, out)
    Path(f"{a.out}.path").write_text(str(path), encoding="utf-8")
    print(f"engine={engine} file={path}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
