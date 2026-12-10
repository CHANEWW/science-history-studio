"""한국어 TTS 전처리: 숫자·단위를 읽는 말로 바꾼다 (자막 원문은 그대로 두고 TTS 입력에만 적용)."""
import re

_D = "영일이삼사오육칠팔구"
_NATIVE_UNITS = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"]
_NATIVE_TENS = ["", "열", "스물", "서른", "마흔", "쉰", "예순", "일흔", "여든", "아흔"]
_NATIVE_COUNTERS = "개|명|번|가지|대|마리|권|곳|척|바퀴|시간"
_UNITS = {
    "km": "킬로미터", "kg": "킬로그램", "cm": "센티미터", "mm": "밀리미터", "m": "미터",
    "g": "그램", "s": "초", "%": "퍼센트", "℃": "도", "°C": "도",
}


def _under_10000(n: int) -> str:
    s = ""
    for d, name in ((1000, "천"), (100, "백"), (10, "십")):
        q, n = divmod(n, d)
        if q:
            s += ("" if q == 1 else _D[q]) + name
    return s + (_D[n] if n else "")


def sino(n: int) -> str:
    """한자어 수: 1610 → 천육백십."""
    if n == 0:
        return "영"
    out = ""
    for base, name in ((10**12, "조"), (10**8, "억"), (10**4, "만")):
        q, n = divmod(n, base)
        if q:
            out += ("" if (name == "만" and q == 1) else sino(q)) + name
    return out + _under_10000(n)


def native_determiner(n: int) -> str:
    """고유어 수(관형형): 4 → 네, 20 → 스무, 33 → 서른세. 1~99만 지원."""
    if not 1 <= n <= 99:
        return sino(n)
    tens, unit = divmod(n, 10)
    if n == 20:
        return "스무"
    return _NATIVE_TENS[tens] + _NATIVE_UNITS[unit]


_MONTHS = ["", "일월", "이월", "삼월", "사월", "오월", "유월", "칠월", "팔월", "구월", "시월", "십일월", "십이월"]


def normalize(text: str) -> str:
    # 월: 불규칙 읽기 (6월 → 유월, 10월 → 시월). 일반 숫자 변환보다 먼저.
    text = re.sub(r"(?<!\d)(1[0-2]|[1-9])\s*월", lambda m: _MONTHS[int(m.group(1))], text)
    # 고유어 수 + 단위명사: 4개 → 네 개
    text = re.sub(
        rf"(\d{{1,2}})\s*({_NATIVE_COUNTERS})",
        lambda m: f"{native_determiner(int(m.group(1)))} {m.group(2)}", text)
    # 소수: 3.14 → 삼 점 일사
    text = re.sub(r"(\d+)\.(\d+)",
                  lambda m: f"{sino(int(m.group(1)))} 점 {''.join(_D[int(c)] for c in m.group(2))}", text)
    # 숫자 + 단위(영문/기호)
    for u in sorted(_UNITS, key=len, reverse=True):
        pat = rf"(\d[\d,]*)\s*{re.escape(u)}(?![A-Za-z가-힣])"
        text = re.sub(pat, lambda m, u=u: f"{sino(int(m.group(1).replace(',', '')))} {_UNITS[u]}", text)
    # 남은 정수(연도·세기 등): 1610년 → 천육백십 년
    text = re.sub(r"\d[\d,]*", lambda m: sino(int(m.group(0).replace(",", ""))), text)
    return re.sub(r"(\S)(년|일|세기)\b", r"\1 \2", text)
