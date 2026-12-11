import { EpisodeRepo } from "../packages/pipeline/src/index.ts";
import { createStoreFromEnv } from "../packages/storage/src/index.ts";
import { existsSync } from "node:fs";

/**
 * 자막·음성 싱크 점검 (음성 단계 뒤, 렌더 전에):
 *   pnpm tsx scripts/sh-sync-check.ts <episode-id>
 * 낱말 하나가 글자 수에 비해 너무 오래 걸리거나(음성이 길게 쉬었는데 자막이 그 낱말에 붙은 경우), 문장 중간에 긴 공백이 있으면 보고한다.
 * 자막은 이 낱말 시간표를 그대로 쓰므로, 여기서 걸린 구간은 렌더된 영상에서 자막이 음성과 어긋난다.
 * 문제가 있으면 종료 코드 2.
 */
const id = process.argv[2];
if (!id) { console.error("사용: pnpm tsx scripts/sh-sync-check.ts <episode-id>"); process.exit(1); }
if (existsSync(".env")) process.loadEnvFile(".env");
const state = await new EpisodeRepo(createStoreFromEnv(process.env)).load(id);
const MS_PER_CHAR = 350, BASE = 450, MAX_GAP = 700;
let bad = 0;
for (const [scene, v] of Object.entries(state.voice ?? {})) {
  const words = v.words ?? [];
  words.forEach((w, i) => {
    const chars = [...w.text.replace(/[^\p{L}\p{N}]/gu, "")].length || 1;
    const dur = w.endMs - w.startMs, limit = chars * MS_PER_CHAR + BASE;
    const next = words[i + 1], gap = next ? next.startMs - w.endMs : 0;
    const endsSentence = /[.!?…,]["'”’»)]*$/.test(w.text);
    if (dur > limit) { bad++; console.log(`⚠️ [${scene}] "${w.text}" ${(w.startMs / 1000).toFixed(1)}초: ${dur}ms 걸림 (글자 ${chars}개, 기준 ${limit}ms) — 자막이 이 낱말에서 늘어져 보임`); }
    if (gap > MAX_GAP && !endsSentence) { bad++; console.log(`⚠️ [${scene}] "${w.text}" 뒤 ${gap}ms 공백 (쉼표·마침표 없음)`); }
  });
}
console.log(bad ? `\n싱크 의심 ${bad}곳. 해당 낱말의 발음/표기(이니셜, 약어, 숫자)를 고치고 음성 단계를 다시 하세요.` : "싱크 점검 통과: 낱말 길이와 공백이 모두 정상 범위입니다.");
process.exit(bad ? 2 : 0);
