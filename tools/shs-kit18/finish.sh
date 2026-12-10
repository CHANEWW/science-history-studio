#!/bin/bash
# 사용: bash finish.sh apply            (한국어 발음 사전 + 업로드 폴더 스크립트 적용)
#       bash finish.sh package <에피소드ID>   (업로드 준비 폴더 생성, Claude 호출 없음)
KIT="$(cd "$(dirname "$0")" && pwd)"
cd ~/Projects/ScienceHistoryStudio || { echo "프로젝트 폴더를 찾을 수 없습니다"; exit 1; }
case "$1" in
  apply)
    [ -f "$KIT/finish.patch" ] || { echo "❌ finish.patch 없음"; exit 1; }
    git apply "$KIT/finish.patch" || { echo "❌ 패치 실패 (이미 적용했을 수 있음)"; exit 1; }
    [ -f scripts/sh-package.ts ] || { echo "❌ 적용 확인 실패"; exit 1; }
    git add -A && git commit -qm "Korean lexicon, sh-package" && echo "✅ 적용 완료";;
  package)
    [ -n "$2" ] || { echo "에피소드 ID를 적어 주세요"; exit 1; }
    pnpm tsx scripts/sh-package.ts "$2";;
  *) echo "apply 또는 package <ID>";;
esac
