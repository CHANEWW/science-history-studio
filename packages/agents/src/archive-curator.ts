import { z } from "zod";
import { models, runStructured, type AgentDeps, type AgentImage, type AgentResult } from "./runner.ts";

export const ArchivePlan = z.object({
  picks: z.array(z.object({
    sceneId: z.string().describe("Scene id exactly as listed"),
    query: z.string().describe("Wikimedia Commons search query in English: a specific real person, object, document, instrument or place (e.g. 'Isaac Newton portrait Kneller', 'Principia Mathematica 1687 title page'). No generic words."),
    wanted: z.string().describe("One sentence in English: what the picture must show"),
  })).max(5),
});
export type ArchivePlan = z.infer<typeof ArchivePlan>;

/** 어느 장면에 실제 사료(초상, 책 표지, 원본 도해)를 넣을지 정한다. 없으면 빈 배열이 정답이다. */
export function archivePlanner(scenes: readonly { id: string; narration: string }[], topic: string, deps?: AgentDeps): Promise<AgentResult<ArchivePlan>> {
  return runStructured({
    name: "archive-planner", model: models().fast, effort: "low", schema: ArchivePlan,
    system: `You choose where real historical images (public-domain portraits, title pages, original diagrams, instruments, observatories) can enrich a history-of-science video. Pick at most 5 scenes where a real, well-known picture exists for something the narration names (a person, a book, a drawing, an instrument). Skip scenes about abstract ideas. Never invent obscure items; prefer famous, widely reproduced pictures that are likely on Wikimedia Commons.`,
    prompt: `Topic: ${topic}\n\nScenes:\n${scenes.map((s) => `[${s.id}] ${s.narration}`).join("\n")}`,
  }, deps);
}

export const ArchiveJudgement = z.object({
  matches: z.boolean().describe("true only if the picture clearly shows what is wanted"),
  evidence: z.string().describe("What you actually see in the picture (one sentence, English)"),
  usable: z.boolean().describe("true if it is a clean, readable picture (not a tiny crop, not a map of something else, no modern watermark or large caption)"),
});
export type ArchiveJudgement = z.infer<typeof ArchiveJudgement>;

/** 실제로 그림을 보고 판단한다(제목만 믿지 않는다). */
export function archiveJudge(image: AgentImage, wanted: string, candidateTitle: string, deps?: AgentDeps): Promise<AgentResult<ArchiveJudgement>> {
  return runStructured({
    name: "archive-judge", model: models().cheap, effort: "low", schema: ArchiveJudgement, images: [image],
    system: `You verify whether an archive picture really shows what a video editor wants. Judge only what is visible; do not trust the title. Be strict: a different person, a different edition, or a picture merely related to the topic is not a match.`,
    prompt: `Wanted: ${wanted}\nArchive title (unverified): ${candidateTitle}`,
  }, deps);
}
