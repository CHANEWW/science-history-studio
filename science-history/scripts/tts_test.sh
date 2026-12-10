#!/bin/bash
# 맥북에서 실행: 프로젝트 폴더 안에서  bash science-history/scripts/tts_test.sh
set -e
cd "$(dirname "$0")/../.."
VENV=.data/tools/tts-venv
[ -d "$VENV" ] || python3 -m venv "$VENV"
source "$VENV/bin/activate"
python -m pip install -q -U pip
echo "=== edge-tts 설치"; pip install -q edge-tts soundfile
echo "=== Qwen3-TTS 설치 (처음 한 번은 오래 걸리고 모델 파일을 내려받습니다)"
pip install -q -U qwen-tts || echo "(qwen-tts 설치 실패: 결과표에 실패로 기록됩니다)"
echo "=== 시험 실행"
python science-history/scripts/tts_test.py 2>&1 | tail -40
echo; echo "완료. 위 표를 Claude에게 붙여넣어 주세요."
open science-history/samples 2>/dev/null || true
