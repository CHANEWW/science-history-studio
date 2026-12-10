#!/bin/bash
set -e
cd "$(dirname "$0")/../.."
source .data/tools/tts-venv/bin/activate
python science-history/scripts/voice_compare.py 2>&1 | grep -v -i "flash-attn\|\*\*\*\|pad_token\|Fetching\|Please install" | tail -20
open science-history/samples
echo; echo "완료. 샘플 폴더가 열렸습니다. 들어 보시고 마음에 드는 목소리 이름을 알려주세요."
