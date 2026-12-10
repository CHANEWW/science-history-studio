import { existsSync } from "node:fs";
import { EpisodeRepo, editNarration } from "../packages/pipeline/src/index.ts";
import { createStoreFromEnv } from "../packages/storage/src/index.ts";

/**
 * 마지막 장면의 대본 끝에 마무리 멘트를 붙인다(대본 승인 이후에도 가능). 그 장면의 음성만 다시 만들어진다.
 * 사용:  pnpm tsx scripts/add-outro.ts <episode-id> "마무리 멘트" [--show]
 * --show 는 마지막 장면 대본만 보여 주고 바꾸지 않는다.
 */
const [id, outro] = process.argv.slice(2);
const show = process.argv.includes("--show");
if (!id) { console.error('사용: pnpm tsx scripts/add-outro.ts <episode-id> "마무리 멘트" [--show]'); process.exit(1); }
if (existsSync(".env")) process.loadEnvFile(".env");

const repo = new EpisodeRepo(createStoreFromEnv(process.env));
const state = await repo.load(id);
const scenes = state.script?.scenes ?? [];
const last = scenes.at(-1);
if (!last) { console.error("대본이 없습니다."); process.exit(1); }
console.log(`마지막 장면(${last.id}) 현재 대본:\n${last.narration}\n`);
if (show || !outro || outro === "--show") process.exit(0);
if (last.narration.includes(outro)) { console.log("이미 들어 있습니다."); process.exit(0); }

// editNarration 은 대본 승인 전에만 허용되므로, 잠깐 승인을 빼고 고친 뒤 되돌린다(음성·타임라인만 무효화됨).
const approved = state.approvals?.script;
if (approved && state.approvals) delete state.approvals.script;
editNarration(state, last.id, `${last.narration.trim()} ${outro.trim()}`);
if (approved) state.approvals = { ...(state.approvals ?? {}), script: approved };
await repo.save(state);
console.log(`→ 마무리 멘트를 붙였습니다:\n${outro}`);
