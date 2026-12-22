import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { EpisodeRepo, newEpisodeState } from "../src/index.ts";
import { loadResearch, researchView } from "../src/research.ts";
import { FsAssetStore } from "../../storage/src/index.ts";

const dir = await mkdtemp(join(tmpdir(), "shr-"));
const ID = "sh-research-test";
vi.mock("../../storage/src/index.ts", async (orig) => { const m = await orig<typeof import("../../storage/src/index.ts")>(); return { ...m, createStoreFromEnv: () => new m.FsAssetStore(process.env.SHR_DIR!) }; });
vi.mock("../../agents/src/runner.ts", async (orig) => {
  const m = await orig<typeof import("../../agents/src/runner.ts")>();
  return { ...m, runStructured: async (call: { prompt: string }) => {
    const ok = call.prompt.split("\n")[0]!.includes("1610");
    const id = /\[([a-z0-9-]+)\]/.exec(call.prompt)![1]!;
    return { costUsd: 0, name: "x", model: "x", durationMs: 1, data: ok
      ? { verdict: "supported", sourceId: id, evidence: "1610년 1월", reason: "ok" }
      : { verdict: "supported", sourceId: id, evidence: "지어낸 근거 문장입니다", reason: "fake" } };
  } };
});
const wikiJson = (url: string) => url.includes("list=search")
  ? { query: { search: [{ title: "갈릴레오 갈릴레이" }] } }
  : { query: { pages: [{ extract: "갈릴레오는 1610년 1월 목성의 위성을 관측했다. ".repeat(20) }] } };
beforeAll(() => { process.env.SHR_DIR = dir; vi.stubGlobal("fetch", async (u: string) => ({ text: async () => JSON.stringify(wikiJson(String(u))) })); });
afterAll(() => vi.unstubAllGlobals());

test("fetch → claims → verify: 근거가 발췌문에 있을 때만 확인됨", async () => {
  const store = new FsAssetStore(dir), repo = new EpisodeRepo(store);
  const st = newEpisodeState({ topic: "갈릴레이 목성 위성", lang: "ko", targetSec: 60, tier: "economy", budgetUsd: 1, aiClipRatio: 0, motionMode: "vector", width: 640, height: 360, fps: 12, captions: false, music: false, short: false }); st.id = ID;
  st.script = { scenes: [{ id: "s1", beatId: "b1", narration: "1610년 1월 갈릴레이가 위성을 보았다. 그는 궁정에서 박수를 받았다.", visualIntent: "x", emotion: "neutral", location: "x", claims: [{ quote: "1610년 1월 갈릴레이가 위성을 보았다.", kind: "fact", sourceIds: [] }, { quote: "그는 궁정에서 박수를 받았다.", kind: "fact", sourceIds: [] }] }] } as never;
  await repo.save(st);
  process.argv = ["node", "x", "fetch", ID];
  await import("../../../scripts/sh-research.ts");
  const book = await loadResearch(store, ID);
  expect(book.sources.length).toBeGreaterThan(0);
  const { collectWriterClaims } = await import("../src/research.ts");
  expect(await collectWriterClaims(store, await repo.load(ID))).toBe(2);
  vi.resetModules();
  process.argv = ["node", "x", "verify", ID];
  await import("../../../scripts/sh-research.ts");
  const view = researchView(await loadResearch(store, ID), await repo.load(ID));
  const by = Object.fromEntries(view.claims.map((c) => [c.quote.slice(0, 4), c.status]));
  expect(by["1610"]).toBe("supported");
  expect(by["그는 궁"]).toBe("needs-source");
}, 30_000);
