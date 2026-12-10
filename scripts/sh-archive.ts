import { existsSync } from "node:fs";
import { EpisodeRepo, setArchiveShot } from "../packages/pipeline/src/index.ts";
import { importArchiveImage, searchArchives } from "../packages/pipeline/src/archive.ts";
import { archiveJudge, archivePlanner } from "../packages/agents/src/archive-curator.ts";
import { createStoreFromEnv } from "../packages/storage/src/index.ts";

/**
 * 실제 역사 사료(퍼블릭 도메인) 자동 삽입
 *   pnpm tsx scripts/sh-archive.ts auto <episode-id>    계획 → 검색 → 그림을 직접 보고 검증 → 맞는 것만 샷에 삽입
 *   pnpm tsx scripts/sh-archive.ts list <episode-id>    삽입 현황
 * 출처: Wikimedia Commons(퍼블릭 도메인/CC0만), NASA, 시카고·클리블랜드 미술관(퍼블릭 도메인).
 * 샷 목록이 있어야 하므로 '음성·장면(shots)' 단계 뒤, 프리뷰 승인 전에 실행한다. 크레딧은 영상 설명·출처 파일에 자동 기록된다.
 */
const [mode, id] = process.argv.slice(2);
if (!mode || !id || !["auto", "list"].includes(mode)) { console.error("사용: pnpm tsx scripts/sh-archive.ts auto|list <episode-id>"); process.exit(1); }
if (existsSync(".env")) process.loadEnvFile(".env");

const store = createStoreFromEnv(process.env), repo = new EpisodeRepo(store);
const state = await repo.load(id);

if (mode === "list") {
  const a = Object.entries(state.archives ?? {});
  console.log(a.length ? a.map(([shot, img]) => `- ${shot}: ${img.source.title} (${img.source.provider}, ${img.source.creator.slice(0, 40)}) ${img.source.sourceUrl}`).join("\n") : "삽입된 사료 없음");
  process.exit(0);
}

if (!state.shots?.length || !state.script) { console.error("샷 목록이 아직 없습니다. 컨셉 승인 후 음성·장면 단계가 끝난 다음에 실행하세요."); process.exit(1); }
const scenes = state.script.scenes.map((s) => ({ id: s.id, narration: s.narration }));
const plan = (await archivePlanner(scenes, state.input.topic)).data;
console.log(`사료 후보 장면 ${plan.picks.length}곳`);
let inserted = 0;
for (const pick of plan.picks) {
  const shot = state.shots.find((s) => s.sceneId === pick.sceneId);
  if (!shot) { console.log(`- [${pick.sceneId}] 샷 없음, 건너뜀`); continue; }
  if (state.archives?.[shot.id]) { console.log(`- [${pick.sceneId}] 이미 삽입됨`); continue; }
  console.log(`- [${pick.sceneId}] "${pick.query}" — ${pick.wanted}`);
  const found = await searchArchives(pick.query, { store }).catch((e) => { console.log(`    검색 실패: ${e instanceof Error ? e.message : e}`); return null; });
  if (!found) continue;
  for (const err of found.errors) console.log(`    (${err.provider} 검색 오류: ${err.message.slice(0, 80)})`);
  let chosen = false;
  for (const cand of found.items.filter((i) => i.provider === "commons" || i.provider === "nasa").slice(0, 4)) {
    try {
      const image = await importArchiveImage(cand.id, { store });
      const bytes = await store.get(image.key);
      if (!bytes) continue;
      const verdict = (await archiveJudge({ data: bytes, mimeType: image.mimeType }, pick.wanted, cand.title)).data;
      console.log(`    · ${cand.title.slice(0, 60)} → ${verdict.matches && verdict.usable ? "✅ 채택" : "✗ 탈락"} (${verdict.evidence.slice(0, 90)})`);
      if (verdict.matches && verdict.usable) { setArchiveShot(state, shot.id, image); inserted++; chosen = true; break; }
    } catch (e) { console.log(`    · ${cand.title.slice(0, 40)} 처리 실패: ${e instanceof Error ? e.message : e}`); }
  }
  if (!chosen) console.log("    → 맞는 사료를 찾지 못해 AI 삽화를 그대로 사용");
}
if (inserted) await repo.save(state);
console.log(`\n사료 ${inserted}장 삽입. 삽입 후에는 타임라인을 다시 만들고 프리뷰 승인이 필요합니다(make.sh 가 자동 처리).`);
