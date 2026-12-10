import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createProvidersFromEnv, LocalTtsAdapter, type LocalTtsRun } from "../src/index.ts";

const ctx = { fetch: globalThis.fetch };

describe("로컬 한국어 TTS", () => {
  it("텍스트를 파일로 넘기고 분위기를 전달하며 만들어진 음성을 돌려준다", async () => {
    const calls: string[][] = [];
    const run: LocalTtsRun = async (_cmd, args) => {
      calls.push(args);
      expect(readFileSync(args[args.indexOf("--text-file") + 1]!, "utf8")).toBe("안녕하세요");
      const out = args[args.indexOf("--out") + 1]!;
      writeFileSync(out.replace(/\.mp3$/, ".wav"), new Uint8Array([1, 2, 3]));
      writeFileSync(`${out}.path`, out.replace(/\.mp3$/, ".wav"));
    };
    const r = await new LocalTtsAdapter("python", "tts_cli.py", run).generate({ capability: "tts", quality: "standard", text: " 안녕하세요 ", voiceId: "lively", language: "ko" }, ctx);
    expect(calls[0]![calls[0]!.indexOf("--mood") + 1]).toBe("lively");
    expect(r.files[0]?.mimeType).toBe("audio/wav");
    expect([...(r.files[0]?.bytes ?? [])]).toEqual([1, 2, 3]);
  });

  it("모르는 목소리 ID는 calm, 빈 텍스트는 오류, 경로 파일이 없으면 mp3로 읽는다", async () => {
    const run: LocalTtsRun = async (_c, args) => { writeFileSync(args[args.indexOf("--out") + 1]!, new Uint8Array([9])); };
    const a = new LocalTtsAdapter("python", "tts_cli.py", run);
    const r = await a.generate({ capability: "tts", quality: "standard", text: "가", voiceId: "21m00Tcm4TlvDq8ikWAM" }, ctx);
    expect(r.providerMeta).toEqual({ mood: "calm" });
    expect(r.files[0]?.mimeType).toBe("audio/mpeg");
    await expect(a.generate({ capability: "tts", quality: "standard", text: "  " }, ctx)).rejects.toThrow();
  });

  it("YS_LOCAL_TTS가 있을 때만 등록된다", () => {
    const ids = (env: Record<string, string>) => createProvidersFromEnv(env as NodeJS.ProcessEnv).providers.map((p) => p.id);
    expect(ids({})).not.toContain("local:tts-ko");
    expect(ids({ YS_LOCAL_TTS: "/x/python" })).toContain("local:tts-ko");
  });
});
