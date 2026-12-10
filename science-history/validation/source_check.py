"""sources.json 검사: 실제 자료와 AI 재현 이미지를 구분하고, 출처·라이선스 누락을 찾는다."""
ORIGINS = {"archive", "ai_generated", "diagram", "animation"}
KINDS = {"primary", "secondary", "tertiary"}


def check(data: dict) -> list[str]:
    issues = []
    for i, s in enumerate(data.get("sources", [])):
        for key in ("title", "url", "kind"):
            if not s.get(key):
                issues.append(f"sources[{i}] '{key}' 누락")
        if s.get("kind") and s["kind"] not in KINDS:
            issues.append(f"sources[{i}] kind는 {sorted(KINDS)} 중 하나여야 함")
    for i, a in enumerate(data.get("assets", [])):
        o = a.get("origin")
        if o not in ORIGINS:
            issues.append(f"assets[{i}] origin은 {sorted(ORIGINS)} 중 하나여야 함")
        elif o == "archive" and not (a.get("source_url") and a.get("license")):
            issues.append(f"assets[{i}] 실제 자료인데 source_url/license 누락")
        elif o == "ai_generated" and not a.get("label_on_screen"):
            issues.append(f"assets[{i}] AI 재현 이미지는 화면 표기(label_on_screen) 필요")
    for i, c in enumerate(data.get("claims", [])):
        if c.get("status") == "supported" and not c.get("source_ids"):
            issues.append(f"claims[{i}] supported인데 근거 source_ids 없음")
    return issues
