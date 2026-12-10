"""SRT 검사: 시간 역전·겹침, 한 줄 글자 수, 너무 짧은/긴 표시 시간, 오디오 길이 초과."""
import re
from dataclasses import dataclass

_T = re.compile(r"(\d+):(\d\d):(\d\d)[,.](\d{3})\s*-->\s*(\d+):(\d\d):(\d\d)[,.](\d{3})")


@dataclass
class Cue:
    index: int
    start: float
    end: float
    text: str


def _sec(h, m, s, ms):
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000


def parse_srt(srt: str) -> list[Cue]:
    cues = []
    for block in re.split(r"\n\s*\n", srt.strip().replace("\r\n", "\n")):
        lines = block.split("\n")
        if len(lines) < 3:
            continue
        m = _T.match(lines[1])
        if m:
            g = m.groups()
            cues.append(Cue(int(lines[0]), _sec(*g[:4]), _sec(*g[4:]), "\n".join(lines[2:])))
    return cues


def check(srt: str, audio_duration: float | None = None, max_chars: int = 20,
          min_dur: float = 0.8, max_dur: float = 7.0) -> list[str]:
    cues, issues = parse_srt(srt), []
    if not cues:
        return ["자막 큐가 없음"]
    prev_end = 0.0
    for c in cues:
        tag = f"#{c.index}"
        if c.end <= c.start:
            issues.append(f"{tag} 종료 시각이 시작보다 빠름")
        if c.start < prev_end - 1e-3:
            issues.append(f"{tag} 이전 자막과 겹침")
        d = c.end - c.start
        if 0 < d < min_dur:
            issues.append(f"{tag} 표시 시간 {d:.2f}s < {min_dur}s")
        if d > max_dur:
            issues.append(f"{tag} 표시 시간 {d:.2f}s > {max_dur}s")
        for line in c.text.split("\n"):
            if len(line) > max_chars:
                issues.append(f"{tag} 한 줄 {len(line)}자 > {max_chars}자")
        prev_end = max(prev_end, c.end)
    if audio_duration is not None and cues[-1].end > audio_duration + 0.5:
        issues.append(f"마지막 자막({cues[-1].end:.1f}s)이 오디오({audio_duration:.1f}s)보다 김")
    return issues
