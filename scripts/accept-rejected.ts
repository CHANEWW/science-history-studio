import { existsSync } from "node:fs";
import { EpisodeRepo, acceptAsset, missingSelections } from "../packages/pipeline/src/index.ts";
import { createStoreFromEnv } from "../packages/storage/src/index.ts";

/**
 * 품질 검사가 거부한 그림 중 "가장 좋았던 시도"를 사람이 수락한다(Studio의 '수락'과 같은 동작).
 * 사용:  pnpm tsx scripts/accept-rejected.ts <episode-id> [--list]
 * --list 는 거부된 그림과 사유만 보여 주고 아무것도 바꾸지 않는다.
 */
const id = process.argv[2];
const listOnly = process.argv.includes("--list");
if (!id) { console.error("사용: pnpm tsx scripts/accept-rejected.ts <episode-id> [--list]"); process.exit(1); }
if (existsSync(".env")) process.loadEnvFile(".env");

const repo = new EpisodeRepo(createStoreFromEnv(process.env));
const store = createStoreFromEnv(process.env);
const state = await repo.load(id);
const pending = Object.entries(state.assetChecks ?? {}).filter(([, c]) => !c.passed && c.rejectedKey && !c.override);

if (!pending.length) console.log("수락할 거부 그림이 없습니다.");
for (const [key, c] of pending) {
  console.log(`- ${c.name} (${c.kind}) 인식 ${c.recognizable}/10${c.fidelity !== undefined ? `, 사실성 ${c.fidelity}/10` : ""}\n  사유: ${c.defects.slice(0, 3).join(" / ").slice(0, 300)}`);
  if (!listOnly) { await acceptAsset(store, state, key); console.log("  → 수락함"); }
}
if (!listOnly && pending.length) await repo.save(state);
console.log(`선택이 비어 있는 항목: ${missingSelections(state).join(", ") || "없음"}`);
