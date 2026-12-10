# Fact Check Agent
입력: script.md, sources.json. 출력: 문장별 판정(supported / disputed / needs-source / wrong)과 수정 제안.
확인 항목: 인물·연도·장소, 과학 법칙·수치(단위 포함), 서로 다른 기록 비교, 과장 표현("최초", "유일")의 근거.
판정이 wrong 또는 needs-source인 문장은 대본에서 고치거나 삭제한 뒤 다시 검사한다. 통과 전에는 다음 단계로 넘기지 않는다.
