#!/bin/bash
# 도형 애니메이션(궤도·대포·역제곱) 설치 / 시사. 영상은 만들지 않습니다.
#   bash scenes.sh apply     (설치)
#   bash scenes.sh preview   (3종을 그려 mp4로 열기, 약 2~4분, Claude 호출 없음)
KIT="$(cd "$(dirname "$0")" && pwd)"
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:/Library/TeX/texbin:$PATH"
cd ~/Projects/ScienceHistoryStudio || exit 1
if [ "${1:-preview}" = "apply" ]; then
  [ -f scripts/sh-board-preview.ts ] && { echo "이미 적용되어 있습니다."; exit 0; }
  patch -p1 < "$KIT/scenes.patch" || { echo "패치 실패: 화면을 Claude에게 보내 주세요"; exit 1; }
  [ -f scripts/sh-board-preview.ts ] && echo "적용 완료" || { echo "적용 실패"; exit 1; }
  exit 0
fi
pnpm tsx scripts/sh-board-preview.ts
