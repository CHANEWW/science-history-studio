"""에피소드 폴더 골격을 만든다: python workflow/create_episode.py galileo-jupiter-moons"""
import json
import sys
from datetime import date
from pathlib import Path

DIRS = ["assets/images", "assets/video", "assets/audio", "animations", "narration", "subtitles", "render", "final"]
FILES = {"research.md": "", "script.md": "", "storyboard.json": {"scenes": []},
         "sources.json": {"sources": [], "assets": [], "claims": []}, "metadata.json": {}}


def create(slug: str, root: Path = Path("episodes")) -> Path:
    n = len(list(root.glob(f"{date.today().year}-*"))) + 1 if root.exists() else 1
    ep = root / f"{date.today().year}-{n:03d}-{slug}"
    for d in DIRS:
        (ep / d).mkdir(parents=True, exist_ok=True)
    for name, body in FILES.items():
        (ep / name).write_text(body if isinstance(body, str) else json.dumps(body, ensure_ascii=False, indent=2), encoding="utf-8")
    return ep


if __name__ == "__main__":
    print(create(sys.argv[1]))
