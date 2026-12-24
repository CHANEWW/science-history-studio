import { VectorShot } from "@ys/core";
import { describe, expect, it } from "vitest";
import { withCues } from "../src/cue.ts";

const words = ["우주선을", "스타십,", "부스터를", "슈퍼", "헤비라", "불렀다."].map((text, i) => ({ text, startMs: 1000 * i, endMs: 1000 * i + 900 }));
const spec = (layers: unknown[]) => VectorShot.parse({ layers, camera: {} });

describe("그림과 낱말 맞추기", () => {
  it("각 층은 자기 이름이 말해지는 순간에 등장한다", () => {
    const out = withCues(
      spec([
        { asset: "booster", x: 500, cue: "슈퍼 헤비", anims: [{ type: "pop", start: 0, end: 0.2 }, { type: "float" }] },
        { asset: "ship", x: 1400, cue: "스타십" },
      ]),
      words, 0, 6000,
    );
    expect(out.layers[0]!.anims[0]).toMatchObject({ type: "pop", start: (3000 - 150) / 6000 });
    expect(out.layers[0]!.anims).toHaveLength(2);
    expect(out.layers[1]!.anims).toEqual([{ type: "pop", start: (1000 - 150) / 6000, end: (1000 - 150) / 6000 + 0.2 }]);
  });

  it("cue가 없거나 컷 안에서 말해지지 않으면 그대로 둔다", () => {
    const s = spec([{ asset: "a", x: 1 }, { asset: "b", x: 2, cue: "화성" }, { asset: "c", x: 3, cue: "…" }, { asset: "d", x: 4, cue: "스타십" }]);
    expect(withCues(s, words, 2000, 6000)).toEqual(s);
    expect(withCues(s, words, 0, 0)).toBe(s);
  });
});
