import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * 업로드 준비 폴더 만들기 (Claude 호출 없음)
 *   pnpm tsx scripts/sh-package.ts <episode-id> [출력폴더]
 * 기본 출력: ~/Desktop/업로드준비/<episode-id>/ — 영상·썸네일·자막(SRT)·제목/설명/태그·출처 목록·확인 체크리스트
 */
const [id, outArg] = process.argv.slice(2);
if (!id) { console.error("사용: pnpm tsx scripts/sh-package.ts <episode-id> [출력폴더]"); process.exit(1); }
const work = join(process.env.YS_WORK_DIR ?? ".data/episodes", id);
if (!existsSync(work)) { console.error(`에피소드 폴더가 없습니다: ${work}`); process.exit(1); }
const out = outArg ?? join(homedir(), "Desktop", "업로드준비", id);
mkdirSync(out, { recursive: true });

const parts: [string, string, string][] = [
  [`${id}.mp4`, "영상", "video.mp4"],
  [`${id}.jpg`, "썸네일", "thumbnail.jpg"],
  [`${id}.srt`, "자막", "subtitles.srt"],
  [`${id}.youtube.txt`, "제목·설명·태그", "youtube.txt"],
  [`${id}.sources.json`, "이미지 출처(원본)", "image-sources.json"],
];
const rows: string[] = [];
let missing = 0;
for (const [src, label, dest] of parts) {
  const from = join(work, src);
  if (existsSync(from)) { copyFileSync(from, join(out, dest)); rows.push(`✅ ${label}: ${dest} (${(statSync(from).size / 1048576).toFixed(1)} MB)`); }
  else { rows.push(`❌ ${label}: 없음 (${src})`); missing++; }
}

// 설명문 속 출처 줄을 따로 뽑아 출처.txt로
const ytFile = join(out, "youtube.txt");
let credits = "";
if (existsSync(ytFile)) {
  const text = readFileSync(ytFile, "utf8");
  const i = text.search(/해설 출처:|Narration sources:/);
  if (i >= 0) credits = text.slice(i).split(/\n\s*\n/)[0]!.trim();
}
if (credits) { writeFileSync(join(out, "sources.txt"), credits + "\n", "utf8"); rows.push("✅ 출처 목록: sources.txt"); }
else rows.push("⚠️ 설명문에서 '해설 출처'를 찾지 못했습니다 (팩트체크/검증 단계를 거쳤는지 확인)");

const check = [
  "업로드 전 확인 체크리스트",
  "[ ] 영상을 처음부터 끝까지 시청 (자막·발음·화면 겹침)",
  "[ ] 이름·연도·수치가 출처와 맞는지 표본 3곳 확인",
  "[ ] 삽입된 역사 사진의 설명/라이선스(퍼블릭 도메인·CC0) 확인",
  "[ ] 제목·설명·태그 다듬기 (youtube.txt)",
  "[ ] 썸네일 글씨가 잘리지 않는지 확인",
  "[ ] 설명란에 sources.txt 내용 포함",
  "[ ] AI로 재현한 그림이 있으면 설명란에 'AI 재현 이미지' 표시",
].join("\n");
writeFileSync(join(out, "체크리스트.txt"), check + "\n", "utf8");

console.log(rows.join("\n"));
console.log(`\n폴더: ${out}`);
if (missing) console.log(`(없는 파일 ${missing}개 — 렌더/패키지 단계가 끝났는지 확인)`);
if (process.platform === "darwin") { const { spawnSync } = await import("node:child_process"); spawnSync("open", [out]); }
