# Science History Studio — 저장소 분석 및 진행 보고 (2026-12-09)

## 1. 현재 구현된 기능 (AI-Video-Factory v0.7.8, 직접 확인)
- 단계: style → story → script →(승인)→ cast → concept →(승인)→ voice → shots → keyframes → clips → timeline →(프리뷰 승인)→ render → package → short → review. 각 단계는 멱등이며 중간 저장되어 이어서 실행 가능.
- 4개 모션 모드: vector(Claude가 SVG를 그리고 코드로 애니메이션, 이미지/영상 API 불필요) / still / mixed / animated.
- Remotion 렌더, 청크 캐시, SRT·썸네일·YouTube 패키지 생성, 프레임 검수(8/10 미만 장면 재계획).
- 조사 장부(research book: sources/claims, 상태 supported·disputed·needs-source), 아카이브 검색(NASA·시카고·클리블랜드 미술관) + 출처 장부(sources.json), Manim 보드(`pipeline/src/manim.ts`, LaTeX 허용 목록 검증), Three.js 3D, ComfyUI 공급자, Whisper 정렬.
- 미디어 공급자: fal, Gemini, ElevenLabs, ComfyUI(로컬). 키가 없으면 해당 공급자는 비활성.

## 2. 한국어를 위해 수정/추가할 것
| 항목 | 상태 |
|---|---|
| 언어 코드 | 스키마는 BCP-47 정규식이라 `ko` 허용. **Studio 4개 폼 목록에 `ko` 추가(완료)** |
| TTS | 기본은 ElevenLabs/Gemini(유료)뿐. **Qwen3-TTS/Edge 어댑터·라우터·한국어 숫자 전처리 골격 추가(완료, Qwen은 미검증)** |
| 자막 폰트 | **미해결.** 번들 폰트(WOFF 14종)는 라틴 전용. Mac은 시스템 폰트로 대체되지만 Linux/렌더 서버는 한글이 깨질 수 있음 → Noto Sans KR 등 OFL 폰트 번들 필요 |
| 입모양(vizem)/단어 정렬 | `visemes.ts`는 터키어 철자 기반. 한글에는 부정확 → 한글 음절 분해 규칙 추가 또는 vector 인물 입모양 끄기 |
| 발음 사전(`pronounce.ts` LEXICON) | `ko` 항목 없음 → 과학 용어/외래어 사전 추가 |
| 에이전트 프롬프트 | 영어 지시 + 서사 언어는 에피소드 언어를 따름. 과학사 전용(조사/사실검증/대본/스토리보드) 프롬프트 초안 추가(완료) — 실제 파이프라인 연결은 미완 |
| 승인 지점 3곳 | script, concept, preview 승인 필요. "무개입" 목표와 충돌 → 자동 통과 옵션 설계 필요 |

## 3. 재사용할 기존 에이전트
research/claims 장부, 스토리/대본, 캐스트·컨셉(vector 도안), 샷 플래너, 프레임 검수(review), pronouncer, package(썸네일·설명). 과학사용 사실검증 에이전트는 신규.

## 4. 추가한 모듈 (`science-history/`, 기존 코드 변경 없음, 테스트 9개 통과)
- `engines/tts/{base,edge,qwen,router,text_ko}.py`: 교체 가능한 TTS, 폴백, 숫자·단위 읽기("1610년→천육백십 년", "4개→네 개")
- `validation/{subtitle,source,audio}_check.py`: 자막 겹침·글자수·길이, 출처·라이선스·AI 표기 누락, 음량(LUFS)/true peak
- `workflow/create_episode.py`: 영상별 폴더 골격 / `config/*.yaml` / `agents/*.md`

## 5. 실행 가능 범위
- 이 컨테이너(Linux, Node 24 설치함): 설치, `doctor`, typecheck, 전체 테스트 **2765 통과**, 데모 렌더(10초 MP4, $0) 성공.
- 이 컨테이너에서 불가: Qwen3-TTS(GPU/Mac 필요), 실제 Claude 에이전트 에피소드(구독/키 필요), 영상 육안 품질 확인.
- M1 Pro에서 직접 검증 필요: Qwen3-TTS 0.6B 로드·속도, Manim+LaTeX 설치(`doctor`가 현재 warn), 3D(`YS_RENDER_GL=angle`) 렌더 속도.

## 6. 외부 비용/키
- 필수: Claude Code 구독 또는 API 키.
- 선택(유료): fal/Gemini(이미지·영상), ElevenLabs/Gemini TTS. vector 모드 + 아카이브 + Qwen/Edge TTS 조합이면 추가 비용 없음.
- 피클AI: API 제공 여부 미확인 → 필수 의존성으로 두지 않음(수동 투입 경로 유지).

## 7. 설치 중 겪은 문제와 해결
1. Node 22 → 24 필요: `n 24`로 설치.
2. Chrome 경로: `YS_BROWSER_EXECUTABLE` 지정 필요.
3. 렌더 시 Chrome 소켓 경로가 너무 길어 SIGABRT → 저장소를 짧은 경로(/r)로 복사해 해결. (Mac은 보통 경로 길이 문제 없음, 단 `~/Documents/AI-Projects/...` 깊은 경로 주의)
4. 컨테이너에 GPU 없음 → `YS_RENDER_GL=swangle`.

## 8. 다음 단계
1) 맥북에서 clone → doctor → render-demo → Qwen3-TTS 시험  2) Hangul 폰트 번들  3) `ko` 발음 사전·vizem 처리  4) 과학사 에이전트를 pipeline 단계로 연결(research→fact-check→script)  5) 승인 자동 통과 옵션  6) 갈릴레이 주제 vector 모드 통합 테스트
