#!/bin/bash
# 과학 원리 애니메이션(Manim 수식·그래프 보드) 설치 + 점검. 영상은 만들지 않습니다.
#   bash manim-setup.sh check     설치 상태만 확인 (아무것도 바꾸지 않음)
#   bash manim-setup.sh install   부족한 것 설치 (Homebrew, 비밀번호를 물을 수 있음, 10~20분)
#   bash manim-setup.sh test      수식+그래프 보드를 실제로 1개 그려 보기 (약 1분)
cd "$HOME/Projects/ScienceHistoryStudio" || exit 1
export PATH="/opt/homebrew/opt/node@24/bin:/opt/homebrew/bin:/Library/TeX/texbin:$PATH"
M="${1:-check}"
VENV=".data/tools/manim-venv"
have_manim(){ [ -x "$VENV/bin/manim" ]; }
have_latex(){ command -v latex >/dev/null 2>&1; }
have_cairo(){ command -v brew >/dev/null 2>&1 && brew list cairo >/dev/null 2>&1 && brew list pango >/dev/null 2>&1; }

if [ "$M" = "check" ]; then
  command -v brew >/dev/null 2>&1 && echo "✅ Homebrew" || echo "❌ Homebrew 없음 (https://brew.sh)"
  have_cairo && echo "✅ cairo/pango" || echo "❌ cairo/pango 없음"
  have_latex && echo "✅ LaTeX ($(command -v latex))" || echo "❌ LaTeX 없음"
  have_manim && echo "✅ Manim ($VENV)" || echo "❌ Manim 없음"
  grep -q "^YS_LATEX_BIN=" .env 2>/dev/null && echo "✅ .env YS_LATEX_BIN" || echo "❌ .env 에 YS_LATEX_BIN 없음"
  exit 0
fi

if [ "$M" = "install" ]; then
  command -v brew >/dev/null 2>&1 || { echo "Homebrew가 필요합니다: https://brew.sh"; exit 1; }
  have_cairo || { echo "== cairo/pango 설치"; brew install pkg-config cairo pango || exit 1; }
  if ! have_latex; then
    echo "== BasicTeX 설치 (관리자 비밀번호를 물을 수 있습니다)"
    brew install --cask basictex || exit 1
    export PATH="/Library/TeX/texbin:$PATH"
  fi
  have_latex || { echo "LaTeX를 찾지 못했습니다. 터미널을 닫고 다시 열어 이 명령을 다시 실행하세요."; exit 1; }
  echo "== LaTeX 패키지 (Manim용)"
  sudo tlmgr update --self
  sudo tlmgr install standalone preview doublestroke ms setspace rsfs relsize ragged2e fundus-calligra microtype wasysym physics dvisvgm jknapltx wasy cm-super babel-english gnu-freefont mathastext cbfonts-fd xcolor amsmath amsfonts
  if ! have_manim; then
    echo "== Manim 설치 (가상환경)"
    PY=$(command -v python3.13 || command -v python3.12 || command -v python3.11 || command -v python3)
    mkdir -p .data/tools && "$PY" -m venv "$VENV" && "$VENV/bin/pip" install -q --upgrade pip manim || exit 1
  fi
  if ! grep -q "^YS_LATEX_BIN=" .env 2>/dev/null; then echo "YS_LATEX_BIN=/Library/TeX/texbin" >> .env; echo ".env 에 YS_LATEX_BIN 추가"; fi
  echo "설치 끝. 이어서:  bash manim-setup.sh test"
  exit 0
fi

if [ "$M" = "test" ]; then
  have_manim && have_latex || { echo "먼저 install 을 실행하세요 (check 로 상태 확인)"; exit 1; }
  T=$(mktemp -d); cat > "$T/t.py" <<'PY'
from manim import *
class T(Scene):
    def construct(self):
        eq = MathTex(r"F = G \frac{m_1 m_2}{r^2}", color="#f4f1ea")
        self.play(Write(eq)); self.wait(0.5)
        ax = Axes(x_range=[0, 4, 1], y_range=[0, 4, 1], x_length=6, y_length=3.5, tips=False)
        self.play(eq.animate.to_edge(UP), Create(ax)); self.wait(0.5)
PY
  ( cd "$T" && "$OLDPWD/$VENV/bin/manim" render t.py T -ql --transparent --format webm -v WARNING --progress_bar none ) 2>&1 | tail -15
  F=$(find "$T" -name "T.webm" | head -1)
  [ -n "$F" ] && echo "✅ 성공: 수식·그래프 보드가 그려집니다 ($F)" || echo "❌ 실패: 위 오류 화면을 Claude에게 보내 주세요"
  exit 0
fi
echo "사용: bash manim-setup.sh check|install|test"
