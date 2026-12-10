import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { MathSpec } from "../packages/core/src/index.ts";
import { renderBoard, boardAccent } from "../packages/pipeline/src/manim.ts";

/**
 * 과학 원리 애니메이션 시사: 영상 제작 없이 보드 3종(케플러 궤도, 뉴턴의 대포, 역제곱 법칙)만 그려
 * .data/board-preview/*.mp4 (어두운 배경에 합성)로 저장하고 연다.   pnpm tsx scripts/sh-board-preview.ts
 */
if (existsSync(".env")) process.loadEnvFile(".env");
const out = resolve(".data/board-preview");
mkdirSync(out, { recursive: true });
const accent = boardAccent(["#ffd84d", "#4aa3ff"]);
const specs: [string, unknown, number][] = [
  ["kepler", { steps: ["\\frac{T^2}{a^3} = \\text{const}"], scene: { kind: "orbit", eccentricity: 0.6, label: "같은 시간에 쓸고 간 넓이는 같다" } }, 10],
  ["cannon", { scene: { kind: "cannon", label: "충분히 빠르면 떨어지면서도 지구를 돈다" } }, 10],
  ["inverse-square", { steps: ["F = G \\frac{m_1 m_2}{r^2}"], scene: { kind: "inverse_square", label: "거리가 2배면 힘은 1/4" } }, 9],
];
for (const [name, raw, sec] of specs) {
  process.stdout.write(`${name} 그리는 중... `);
  try {
    const bytes = await renderBoard(MathSpec.parse(raw), sec, accent, resolve(out, `_${name}`));
    const webm = resolve(out, `${name}.webm`), mp4 = resolve(out, `${name}.mp4`);
    writeFileSync(webm, bytes);
    const r = spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "lavfi", "-i", "color=c=0x16181d:s=1040x560:r=30", "-c:v", "libvpx-vp9", "-i", webm, "-filter_complex", "[0][1]overlay=shortest=1,format=yuv420p", "-c:v", "libx264", mp4], { encoding: "utf8" });
    console.log(r.status === 0 ? `✅ ${mp4}` : `웹엠 저장됨(합성 실패: ${r.stderr.slice(0, 120)})`);
  } catch (e) { console.log(`❌ ${e instanceof Error ? e.message.slice(0, 300) : e}`); }
}
spawnSync("open", [out]);
