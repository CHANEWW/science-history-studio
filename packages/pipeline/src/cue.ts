import type { VectorShot, WordTiming } from "@ys/core";

/** 낱말 비교용: 글자와 숫자만 남긴다. */
const fold = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const ENTRANCES = new Set(["fade_in", "slide_in", "pop", "draw_on"]);
/** 낱말이 들리기 조금 전에 그림이 보이기 시작한다. */
export const CUE_LEAD_MS = 150;

/** 낱말 구간 [from, to) 안에서 cue가 시작되는 시각 (장면 기준 ms). 없으면 undefined. */
function spokenAt(words: readonly WordTiming[], cue: string): number | undefined {
  const target = fold(cue);
  if (!target) return undefined;
  const starts: number[] = [];
  let text = "";
  for (const w of words) {
    for (let i = 0; i < fold(w.text).length; i++) starts.push(w.startMs);
    text += fold(w.text);
  }
  const at = text.indexOf(target);
  return at < 0 ? undefined : starts[at];
}

/**
 * 그림과 낱말 맞추기 (2026-12-23 찬우님 지시: "스타십"이라고 말할 때 부스터 그림이, "슈퍼 헤비"라고 말할 때 우주선
 * 그림이 나왔다). cue가 있는 층은 그 낱말이 말해지는 순간에 등장한다. words는 장면의 음성 낱말, fromMs~toMs는 이 컷의
 * 구간이다. 감독이 등장 애니메이션을 안 줬으면 pop을 붙인다.
 */
export function withCues(spec: VectorShot, words: readonly WordTiming[], fromMs: number, toMs: number): VectorShot {
  const length = toMs - fromMs;
  if (length <= 0) return spec;
  const inShot = words.filter((w) => w.startMs >= fromMs && w.startMs < toMs);
  return {
    ...spec,
    layers: spec.layers.map((layer) => {
      const at = layer.cue === undefined ? undefined : spokenAt(inShot, layer.cue);
      if (at === undefined) return layer;
      const start = Math.min(0.9, Math.max(0, (at - CUE_LEAD_MS - fromMs) / length));
      const entrance = layer.anims.find((a) => ENTRANCES.has(a.type));
      const anim = { ...(entrance ?? { type: "pop" as const }), start, end: Math.min(1, start + 0.2) };
      return { ...layer, anims: [anim, ...layer.anims.filter((a) => a !== entrance)] };
    }),
  };
}
