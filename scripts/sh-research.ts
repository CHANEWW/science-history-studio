import { existsSync } from "node:fs";
import { EpisodeRepo } from "../packages/pipeline/src/index.ts";
import { loadResearch, mutateResearch, researchView } from "../packages/pipeline/src/research.ts";
import { createStoreFromEnv } from "../packages/storage/src/index.ts";
import { claimChecker } from "../packages/agents/src/claim-check.ts";

/**
 * 자료 조사 + 사실 확인 (무료 출처: 위키백과 ko/en, API 키 불필요)
 *   pnpm tsx scripts/sh-research.ts fetch  <episode-id> ["추가 검색어"...]   대본 쓰기 전에: 출처를 모아 등록
 *   pnpm tsx scripts/sh-research.ts verify <episode-id>                      대본 뒤에: 주장마다 출처와 대조
 *   pnpm tsx scripts/sh-research.ts status <episode-id>                      현황만 보기
 *   pnpm tsx scripts/sh-research.ts add    <episode-id> <ko|en> "문서 제목" 키워드...   그 문서에서 키워드가 많은 단락 3개를 출처로 추가 (검증에서 '출처 없음'이 난 주장 보강용)
 * 검증 규칙: 모델이 고른 "근거 문장"이 출처 발췌문에 그대로 들어 있을 때만 '확인됨'으로 표시한다(지어낸 근거는 자동 탈락).
 */
const [mode, rawId, ...extra] = process.argv.slice(2);
if (!mode || !rawId || !["fetch", "verify", "status", "add"].includes(mode)) { console.error("사용: pnpm tsx scripts/sh-research.ts fetch|verify|status <episode-id> [검색어...]"); process.exit(1); }
const id: string = rawId;
if (existsSync(".env")) process.loadEnvFile(".env");

const store = createStoreFromEnv(process.env);
const repo = new EpisodeRepo(store);
const load = () => repo.load(id);
const mutate = async (mutation: unknown) => mutateResearch({ id, store, load, expectedRevision: (await loadResearch(store, id)).revision, mutation });
const norm = (s: string) => s.replace(/\s+/g, " ").trim();

// ---------- fetch ----------
// 위키미디어 API는 요청이 몰리면 JSON 대신 "You are making too many requests" 글을 돌려준다: 간격을 두고 다시 시도한다.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function getJson<T>(url: string, headers: Record<string, string>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    await sleep(1200);
    const text = await (await fetch(url, { headers })).text();
    try { return JSON.parse(text) as T; } catch (e) {
      if (attempt >= 6) throw e;
      console.log(`  (위키 요청 제한: ${attempt * 30}초 쉬고 다시 시도)`); await sleep(attempt * 30000);
    }
  }
}
async function wiki(lang: string, query: string): Promise<{ title: string; text: string }[]> {
  const api = (params: Record<string, string>) => `https://${lang}.wikipedia.org/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", redirects: "1", ...params })}`;
  const headers = { "user-agent": "ScienceHistoryStudio/0.1 (educational video research)" };
  const search = await getJson<{ query?: { search?: { title: string }[] } }>(api({ action: "query", list: "search", srsearch: query, srlimit: "3" }), headers) as { query?: { search?: { title: string }[] } };
  const out: { title: string; text: string }[] = [];
  for (const hit of search.query?.search ?? []) {
    const page = await getJson<{ query?: { pages?: { extract?: string }[] } }>(api({ action: "query", prop: "extracts", explaintext: "1", exsectionformat: "plain", titles: hit.title }), headers) as { query?: { pages?: { extract?: string }[] } };
    const text = page.query?.pages?.[0]?.extract;
    if (text && text.length > 200) out.push({ title: hit.title, text });
  }
  return out;
}
function chunks(text: string, size = 1100): string[] {
  const out: string[] = []; let cur = "";
  for (const para of text.split(/\n+/).map((p) => p.trim()).filter(Boolean)) {
    if (cur && cur.length + para.length > size) { out.push(cur); cur = ""; }
    cur += (cur ? " " : "") + para.slice(0, size);
  }
  if (cur) out.push(cur);
  return out;
}
async function fetchSources() {
  const state = await load();
  const topic = state.input.topic, queries = [topic, ...extra];
  const today = new Date().toISOString().slice(0, 10);
  const have = new Set((await loadResearch(store, id)).sources.map((s) => s.url + "|" + s.locator));
  const words = [...new Set(queries.join(" ").split(/[\s,?!.'"“”]+/).filter((w) => w.length >= 2))];
  let added = 0;
  for (const lang of (process.env.SH_LANGS ?? "ko,en").split(",")) {
    const seen = new Set<string>();
    for (const q of queries) for (const page of await wiki(lang, q).catch((e) => { console.log(`  (${lang} 검색 실패: ${e instanceof Error ? e.message : e})`); return []; })) {
      if (seen.has(page.title) || seen.size >= 3) continue; seen.add(page.title);
      const parts = chunks(page.text);
      const score = (c: string) => words.filter((w) => c.includes(w)).length;
      const best = parts.slice(1).sort((a, b) => score(b) - score(a))[0];
      for (const [i, chunk] of [[0, parts[0]], ...(best && score(best) > 0 ? [[parts.indexOf(best), best]] : [])] as [number, string][]) {
        const url = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`, locator = i === 0 ? "도입부" : `본문 ${i + 1}번째 단락 묶음`;
        if (have.has(url + "|" + locator) || (await loadResearch(store, id)).sources.length >= 40) continue;
        await mutate({ type: "put-source", source: { title: page.title, url, publisher: `Wikipedia ${lang} (CC BY-SA)`, date: today, excerpt: chunk.slice(0, 1200), locator } });
        added++; console.log(`  + [${lang}] ${page.title} — ${locator}`);
      }
    }
  }
  console.log(`출처 ${added}개 등록 (총 ${(await loadResearch(store, id)).sources.length}개). 이제 대본 단계가 이 발췌문을 근거로 씁니다.`);
}

// ---------- verify ----------
async function verify() {
  const book = await loadResearch(store, id), state = await load();
  const sources = book.sources.filter((s) => s.excerpt.trim());
  if (!sources.length) { console.error("등록된 출처가 없습니다. 먼저 fetch 를 실행하세요."); process.exit(1); }
  const listing = sources.map((s) => `[${s.id}] ${s.title} (${s.publisher}, ${s.locator})\n${s.excerpt}`).join("\n\n");
  const tally = { supported: 0, disputed: 0, "needs-source": 0, skipped: 0 };
  const rows: string[] = [];
  for (const claim of researchView(book, state).claims) {
    if (claim.status === "supported" || claim.status === "excluded" || !claim.anchorCurrent) { tally.skipped++; continue; }
    if (!(process.env.SH_VERIFY_KINDS ?? "fact,estimate,quotation").split(",").includes(claim.kind)) {
      // 해석·재현은 사실 주장이 아니라 사람이 판단할 몫: 자동으로 건드리지 않는다.
      tally.skipped++; continue;
    }
    const res = await claimChecker({ quote: claim.quote, statement: claim.statement }, listing).catch((e) => { console.log(`  ! 호출 실패: ${e instanceof Error ? e.message : e}`); return null; });
    if (!res) { tally["needs-source"]++; continue; }
    const v = res.data, src = sources.find((s) => s.id === v.sourceId);
    const evidenceOk = !!src && v.evidence.trim().length >= 8 && norm(src.excerpt).includes(norm(v.evidence));
    let status: "supported" | "disputed" | "needs-source" = "needs-source";
    if (v.verdict === "supported" && evidenceOk) status = "supported";
    else if (v.verdict === "contradicted" && evidenceOk) status = "disputed";
    const link = src && status !== "needs-source" ? [{ sourceId: src.id, relation: status === "supported" ? "supports" : "contradicts" }] : claim.links.map(({ sourceId, relation }) => ({ sourceId, relation }));
    await mutate({ type: "put-claim", claim: { id: claim.id, sceneId: claim.sceneId, quote: claim.quote, statement: claim.statement, kind: claim.kind, links: link } });
    const fresh = researchView(await loadResearch(store, id), await load()).claims.find((c) => c.id === claim.id)!;
    await mutate({ type: "review-claim", claimId: claim.id, fingerprint: fresh.fingerprint, status }).catch((e) => { console.log(`  ! 판정 기록 실패(${claim.id}): ${e instanceof Error ? e.message : e}`); });
    tally[status]++;
    const mark = status === "supported" ? "✅ 확인됨" : status === "disputed" ? "⚠️ 출처와 다름" : "❓ 출처 없음";
    rows.push(`${mark} [${claim.sceneId}] ${claim.quote.slice(0, 60)}${status === "needs-source" ? `\n      → ${v.reason}` : src ? `\n      → ${src.title}: “${v.evidence.slice(0, 80)}”` : ""}`);
  }
  console.log(rows.join("\n"));
  console.log(`\n요약: 확인됨 ${tally.supported} / 출처와 다름 ${tally.disputed} / 출처 없음 ${tally["needs-source"]} / 건너뜀 ${tally.skipped}`);
  console.log("※ '출처 없음'은 틀렸다는 뜻이 아니라 위키 발췌문에서 확인하지 못했다는 뜻입니다. 교사 검토가 필요합니다.");
}

function status() {
  return (async () => {
    const book = await loadResearch(store, id), view = researchView(book, await load());
    const by: Record<string, number> = {}; for (const c of view.claims) by[c.status] = (by[c.status] ?? 0) + 1;
    console.log(`출처 ${book.sources.length}개, 주장 ${view.claims.length}개`, by);
  })();
}

async function addFocus() {
  const [lang, title, ...kw] = extra;
  if (!lang || !title) { console.error("사용: ... add <episode-id> <ko|en> \"문서 제목\" 키워드..."); process.exit(1); }
  const pages = await wiki(lang, title);
  const page = pages.find((p) => p.title.toLowerCase() === title.toLowerCase()) ?? pages[0];
  if (!page) { console.error("문서를 찾지 못했습니다."); process.exit(1); }
  const score = (c: string) => kw.filter((w) => c.toLowerCase().includes(w.toLowerCase())).length;
  const top = chunks(page.text, 700).map((c, i) => ({ c, i })).sort((a, b) => score(b.c) - score(a.c)).filter((x) => score(x.c) > 0).slice(0, 3);
  const today = new Date().toISOString().slice(0, 10);
  for (const { c, i } of top) {
    const url = `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`;
    await mutate({ type: "put-source", source: { title: page.title, url, publisher: `Wikipedia ${lang} (CC BY-SA)`, date: today, excerpt: c.slice(0, 1200), locator: `키워드 단락 ${i + 1}` } });
    console.log(`  + [${lang}] ${page.title} — 단락 ${i + 1} (일치 ${score(c)})`);
  }
}

if (mode === "add") await addFocus(); else if (mode === "fetch") await fetchSources(); else if (mode === "verify") await verify(); else await status();
