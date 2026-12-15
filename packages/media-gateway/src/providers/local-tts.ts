import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { LocalizedError, type Capability } from "@ys/core";
import { asMsg, type GenerateContext, type GenerationRequest, type GenerationResult, type PriceRule, type ProviderAdapter, type ProviderLimits } from "../types.ts";

/** 외부 명령 실행기; 테스트가 가짜를 넣는다. */
export type LocalTtsRun = (cmd: string, args: string[], signal?: AbortSignal) => Promise<unknown>;
const execRun: LocalTtsRun = (cmd, args, signal) => promisify(execFile)(cmd, args, { signal, maxBuffer: 64 * 1024 * 1024, timeout: 900_000 });

const MIME: Record<string, string> = { ".mp3": "audio/mpeg", ".wav": "audio/wav" };
/** 목소리 분위기: 요청의 voiceId가 이 값이면 그대로 쓰고, 아니면 calm. */
export const LOCAL_TTS_MOODS = ["calm", "lively"] as const;

/**
 * 로컬 한국어 TTS (Science History Studio): `science-history/scripts/tts_cli.py`를 Python으로 실행한다.
 * 무료. 목소리는 분위기와 상관없이 Edge 현수(남) 하나로 고정(다른 목소리로 대체하지 않는다: engines/tts/presets.py).
 * 단어별 시간은 주지 않는다(파이프라인이 녹음된 음성에 맞춰 정렬: pipeline/src/align.ts).
 * `YS_LOCAL_TTS`는 Python 실행 파일(예: .data/tools/tts-venv/bin/python).
 */
export class LocalTtsAdapter implements ProviderAdapter {
  readonly local = true;
  readonly capabilities: readonly Capability[] = ["tts"];
  readonly limits: ProviderLimits = {};
  readonly id = "local:tts-ko";
  readonly qualityPrior = 0.7;
  readonly price: PriceRule = { unit: "free" };

  constructor(
    private readonly python: string,
    private readonly script: string,
    private readonly run: LocalTtsRun = execRun,
  ) {}

  async generate(req: GenerationRequest, ctx: GenerateContext): Promise<GenerationResult> {
    const text = req.text?.trim();
    if (!text) throw new LocalizedError(asMsg("Local TTS: no text."));
    const mood = (LOCAL_TTS_MOODS as readonly string[]).includes(req.voiceId ?? "") ? req.voiceId! : "calm";
    const dir = await mkdtemp(join(tmpdir(), "ys-localtts-"));
    try {
      const input = join(dir, "text.txt");
      const out = join(dir, "out.mp3");
      await writeFile(input, text, "utf8");
      await this.run(this.python, [this.script, "--text-file", input, "--out", out, "--mood", mood], ctx.signal);
      // 엔진에 따라 mp3 또는 wav가 나온다(스크립트가 실제 경로를 알려 준다).
      const actual = await readFile(`${out}.path`, "utf8").then((p) => p.trim(), () => out);
      const bytes = await readFile(actual);
      return { files: [{ bytes, mimeType: MIME[extname(actual)] ?? "audio/mpeg" }], providerMeta: { mood } };
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
}
