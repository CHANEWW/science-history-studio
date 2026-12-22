#!/bin/bash
# 과학사 영상 한 줄 제작.
#   bash make.sh "주제"            주제 입력 → 자료 조사 → 대본 → 사실 확인 → 그림·음성·렌더 → 영상 열기 (끝까지 자동)
#   bash make.sh "주제" --pause    대본·사실 확인까지만 하고 멈춤 (대본을 먼저 보고 싶을 때)
#   bash make.sh --continue        --pause 로 멈춘 영상을 이어서 끝까지 제작
# 환경변수: MIN=2(분)  BUDGET=10(달러 상한, API 환산값)  VOICE=calm|lively
cd "$HOME/Projects/ScienceHistoryStudio" || exit 1
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
caffeinate -i -w $$ &
LOG=/tmp/shs-make.log
step(){ echo; echo "=== $1  ($(date +%H:%M:%S))"; }
run(){ pnpm ys "$@" 2>&1 | grep -v "^\s*$" | tee -a "$LOG" | tail -${TAIL:-12}; return ${PIPESTATUS[0]}; }

TOPIC=""; PAUSE=0; CONT=0
for a in "$@"; do case "$a" in --pause) PAUSE=1;; --continue) CONT=1;; *) TOPIC="$a";; esac; done
[ $CONT = 0 ] && [ -z "$TOPIC" ] && { echo '사용: bash make.sh "주제" [--pause]   또는   bash make.sh --continue'; exit 1; }
[ -f scripts/sh-research.ts ] || { echo "먼저 shs-kit13/research.sh apply 를 실행하세요 (자료 조사 기능 설치)"; exit 1; }
[ -f scripts/accept-rejected.ts ] || { echo "scripts/accept-rejected.ts 가 없습니다 (go3.sh 로 설치됨)"; exit 1; }

if [ $CONT = 0 ]; then
  step "1. 에피소드 만들기: $TOPIC"
  pnpm ys episode new --topic "$TOPIC" --lang ko --minutes "${MIN:-2}" --motion vector --voice "${VOICE:-calm}" --budget "${BUDGET:-10}" --manual 2>&1 | tee /tmp/shs-new.txt
  ID=$(grep -Eo '[0-9]{4}-[0-9]{2}-[0-9]{2}-[^ ]+' /tmp/shs-new.txt | tail -1)
  [ -z "$ID" ] && { echo "에피소드 ID를 찾지 못했습니다. 위 화면을 Claude에게 보내 주세요."; exit 1; }
  echo "$ID" > .last-episode
  # 쇼츠(세로 영상)도 본편과 함께 만든다 (2026-12-16 규칙): input.short 를 끄지 않는다.
  step "2. 자료 조사 (위키백과 출처 등록)"
  # SH_QUERIES: 줄바꿈으로 구분한 추가 검색어(위키 문서 제목 등). 자동 제작에서 정확한 출처를 모으는 데 쓴다.
  EXTRA=(); while IFS= read -r q; do [ -n "$q" ] && EXTRA+=("$q"); done <<< "${SH_QUERIES:-}"
  pnpm tsx scripts/sh-research.ts fetch "$ID" "${EXTRA[@]}" 2>&1 | tee -a "$LOG" | tail -20
  step "3. 대본 작성"
  TAIL=20 run episode run "$ID" --until script
  step "4. 사실 확인 (주장 ↔ 출처 대조)"
  pnpm tsx scripts/sh-research.ts verify "$ID" 2>&1 | tee -a "$LOG"
  if [ $PAUSE = 1 ]; then
    run episode show "$ID"
    echo; echo "대본·사실 확인까지 끝. 확인 후 이어서:  bash make.sh --continue"; exit 0
  fi
fi

ID=$(cat .last-episode); echo "에피소드: $ID"

# 검증 게이트 (2026-12-22 규칙): 돈·시간이 드는 그림·음성·렌더 전에 사실 확인을 통과해야 한다.
# 기준: 출처와 다른 주장 0건, 전체 주장 중 확인됨 80% 이상. 못 미치면 여기서 종료 코드 3.
step "4.5 검증 게이트"
SH_VERIFY_KINDS=fact,estimate,quotation,reconstruction,interpretation pnpm tsx scripts/sh-research.ts verify "$ID" 2>&1 | tee -a "$LOG" | tail -30
STAT=$(pnpm tsx scripts/sh-research.ts status "$ID" 2>&1 | tail -1); echo "$STAT"
SUP=$(echo "$STAT" | grep -oE "supported: *[0-9]+" | grep -oE "[0-9]+" | head -1)
DIS=$(echo "$STAT" | grep -oE "(disputed|contradicted)[^0-9]*[0-9]+" | grep -oE "[0-9]+" | head -1)
TOT=$(echo "$STAT" | grep -oE "주장 [0-9]+" | grep -oE "[0-9]+")
if [ "${DIS:-0}" -gt 0 ] || [ "${TOT:-0}" -eq 0 ] || [ $(( ${SUP:-0} * 100 / ${TOT:-1} )) -lt 80 ]; then
  echo "검증 기준 미달: 그림·음성·렌더를 시작하지 않았습니다. 대본을 고치거나 출처를 보강한 뒤  bash make.sh --continue"
  exit 3
fi
step "5. 대본 승인 → 인물·장소 그림 (가장 오래 걸림)"
run episode approve "$ID" script
TAIL=20 run episode run "$ID"
step "6. 거부된 그림 수락 → 컨셉 승인 → 음성·장면"
pnpm tsx scripts/accept-rejected.ts "$ID" 2>&1 | tee -a "$LOG" | tail -5
run episode approve "$ID" concept || { echo "컨셉 승인 실패: 위 화면을 Claude에게 보내 주세요"; exit 1; }
TAIL=25 run episode run "$ID"
step "6.5 실제 역사 사료 삽입 (퍼블릭 도메인, 그림을 직접 보고 검증)"
if [ -f scripts/sh-archive.ts ]; then pnpm tsx scripts/sh-archive.ts auto "$ID" 2>&1 | tee -a "$LOG" | tail -30 || true; TAIL=8 run episode run "$ID"; else echo "(sh-archive 미설치: 건너뜀)"; fi
step "6.8 자막·음성 싱크 점검 (낱말 시간표 이상 구간)"
pnpm tsx scripts/sh-sync-check.ts "$ID" 2>&1 | tee -a "$LOG" | tail -20
step "7. 프리뷰 승인 → 렌더링"
run episode approve "$ID" preview
TAIL=15 run episode run "$ID"
step "8. 결과"
run episode show "$ID"
run cost --episode "$ID"
pnpm tsx scripts/sh-research.ts status "$ID" 2>&1 | tail -2
VIDEO=$(pnpm ys episode show "$ID" 2>/dev/null | grep -E "^Video:" | sed 's/^Video: *//')
echo; if [ -n "$VIDEO" ] && [ -f "$VIDEO" ]; then echo "완성: $VIDEO"; [ -z "${NO_OPEN:-}" ] && open "$VIDEO"; else echo "아직 영상이 없습니다. 이 화면 전체를 Claude에게 붙여넣어 주세요."; fi
echo "※ 업로드 전 확인: 위 4단계의 '출처 없음/출처와 다름' 주장은 직접 검토하세요. 로그: $LOG"
