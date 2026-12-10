import { describe, expect, it } from "vitest";
import { CROSSFADE, cutLook, cutsOf, cutStyle, MOTION_BLUR, SCENE_CUT, sceneOf } from "../src/cut.ts";

const shots = (...ids: string[]) => ids.map((shotId) => ({ shotId }));

describe("çekim geçişleri", () => {
  it("sahne, çekim kimliğinin sahne öneki; başka biçimde kimliğin kendisi", () => {
    expect(sceneOf("s3-sh2")).toBe("s3");
    expect(sceneOf("s12-sh10")).toBe("s12");
    expect(sceneOf("intro")).toBe("intro");
  });

  it("ilk çekime geçiş yok; sahne içinde kısa çapraz geçiş; sahne değişince tür döner, yön her sahnede değişir", () => {
    const cuts = cutsOf(shots("s1-sh1", "s1-sh2", "s2-sh1", "s3-sh1", "s3-sh2", "s4-sh1", "s5-sh1"), "ep");
    expect(cuts[0]).toBeUndefined();
    expect(cuts[1]).toEqual({ kind: "dissolve", frames: CROSSFADE, dir: 1 });
    expect(cuts[4]).toEqual({ kind: "dissolve", frames: CROSSFADE, dir: 1 });
    const scene = [cuts[2]!, cuts[3]!, cuts[5]!, cuts[6]!];
    expect(scene.every((c) => c.frames === SCENE_CUT.frames)).toBe(true);
    // Dört sahne geçişinde dört tür, art arda aynısı yok.
    expect(new Set(scene.map((c) => c.kind)).size).toBe(SCENE_CUT.kinds.length);
    expect(scene.map((c) => c.dir)).toEqual([1, -1, 1, -1]);
    // Aynı bölüm aynı geçişleri alır; başka bölüm başka türden başlayabilir.
    expect(cutsOf(shots("s1-sh1", "s2-sh1"), "ep")).toEqual(cutsOf(shots("s1-sh1", "s2-sh1"), "ep"));
    const firsts = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((seed) => cutsOf(shots("s1-sh1", "s2-sh1"), seed)[1]!.kind));
    expect(firsts.size).toBeGreaterThan(1);
  });

  it("geçiş biçemi: her türün ortası görünür biçimde, sonu biçemsiz", () => {
    const cut = (kind: (typeof SCENE_CUT.kinds)[number] | "dissolve", dir: 1 | -1 = 1) => ({ kind, frames: 18, dir });
    expect(cutStyle(cut("dissolve"), 0.25)).toEqual({ opacity: 0.25 });
    expect(cutStyle(cut("wipe"), 0.25)).toEqual({ clipPath: "inset(0 75% 0 0)" });
    expect(cutStyle(cut("wipe", -1), 0.25)).toEqual({ clipPath: "inset(0 0 0 75%)" });
    expect(cutStyle(cut("slide"), 0.5)).toEqual({ transform: "translateX(50%)", boxShadow: "-24px 0 48px rgba(0,0,0,0.35)" });
    expect(cutStyle(cut("slide", -1), 0.5)).toEqual({ transform: "translateX(-50%)", boxShadow: "24px 0 48px rgba(0,0,0,0.35)" });
    expect(cutStyle(cut("iris"), 0.5)).toEqual({ clipPath: "circle(36% at 50% 50%)" });
    expect(cutStyle(cut("zoom"), 0.5)).toEqual({ opacity: 0.5, transform: "scale(1.09)" });
    for (const kind of [...SCENE_CUT.kinds, "dissolve" as const]) expect(cutStyle(cut(kind), 1)).toEqual({});
  });

  it("hareket bulanıklığı: kayma hızı kadar yatay iz, perde ve iris kenarı yumuşar, yakınlaşma hafif bulanık; yavaşken ve bitince yok", () => {
    const cut = (kind: (typeof SCENE_CUT.kinds)[number] | "dissolve", dir: 1 | -1 = 1) => ({ kind, frames: 18, dir });
    const [w, h] = [1920, 1080];
    // Kayma: kare başına 0,02 × 1920 = 38,4 px yer değiştirme → iz 19,2 px → σ 9,6; çok hızlıda tavan.
    expect(cutLook(cut("slide"), 0.5, 0.02, w, h)).toEqual({ style: cutStyle(cut("slide"), 0.5), sigmaX: 0.5 * 0.02 * 1920 * MOTION_BLUR.sigma });
    expect(cutLook(cut("slide"), 0.5, 0.2, w, h).sigmaX).toBe(MOTION_BLUR.max);
    expect(cutLook(cut("slide"), 0.02, 0.001, w, h).sigmaX).toBe(0);
    // Perde: kenarın iki yanında iz kadar geçiş; ters yönde soldan.
    const wipe = cutLook(cut("wipe"), 0.25, 0.05, w, h).style;
    expect(wipe).toEqual({ maskImage: "linear-gradient(to right, #000 456.0px, transparent 504.0px)", WebkitMaskImage: "linear-gradient(to right, #000 456.0px, transparent 504.0px)" });
    expect(String(cutLook(cut("wipe", -1), 0.25, 0.05, w, h).style.maskImage)).toMatch(/^linear-gradient\(to left, /);
    expect(cutLook(cut("wipe"), 0.25, 0.0001, w, h).style).toEqual(cutStyle(cut("wipe"), 0.25));
    // İris: daire kenarı yumuşar.
    expect(String(cutLook(cut("iris"), 0.5, 0.05, w, h).style.maskImage)).toMatch(/^radial-gradient\(circle at 50% 50%, #000 [\d.]+px, transparent [\d.]+px\)$/);
    // Yakınlaşma: genel bulanıklık en çok zoom px; yavaşta yok.
    expect(cutLook(cut("zoom"), 0.5, 0.2, w, h).style).toEqual({ ...cutStyle(cut("zoom"), 0.5), filter: `blur(${MOTION_BLUR.zoom.toFixed(1)}px)` });
    expect(cutLook(cut("zoom"), 0.5, 0.0001, w, h).style).toEqual(cutStyle(cut("zoom"), 0.5));
    // Çapraz geçiş ve biten geçiş.
    expect(cutLook(cut("dissolve"), 0.5, 0.1, w, h)).toEqual({ style: { opacity: 0.5 }, sigmaX: 0 });
    expect(cutLook(cut("slide"), 1, 0.1, w, h)).toEqual({ style: {}, sigmaX: 0 });
  });
});

import { captionFit, captionLineEm, captionPages, emWidth } from "../src/cut.ts";
describe("captionPages (cümle bazlı)", () => {
  const w = (text: string, startMs: number, endMs: number) => ({ text, startMs, endMs });
  it("cümleleri ayırır, çakışmaz", () => {
    const pages = captionPages([w("갈릴레이는", 0, 500), w("망원경을", 500, 1000), w("만들었어요.", 1000, 1600), w("목성을", 1700, 2200), w("봤죠?", 2200, 2600)]);
    expect(pages).toHaveLength(2);
    expect(pages[0]!.tokens.map((t) => t.text).join("")).toBe("갈릴레이는 망원경을 만들었어요.");
    expect(pages[0]!.startMs + pages[0]!.durationMs).toBeLessThanOrEqual(pages[1]!.startMs);
  });
  it("긴 문장은 나뉜다", () => {
    const ws = Array.from({ length: 20 }, (_, i) => w("단어단어단어" + (i === 19 ? "." : ""), i * 300, i * 300 + 300));
    expect(captionPages(ws).length).toBeGreaterThan(1);
  });

  // 8 Ara'daki Newton videosunda görülen kötü kesimler: arkası gelmeden bölünmemeli.
  const sentence = (text: string) => text.split(" ").map((t, i, a) => w(t + (i === a.length - 1 ? "." : ""), i * 400, i * 400 + 400));
  const pageTexts = (text: string) => captionPages(sentence(text)).map((p) => p.tokens.map((t) => t.text).join(""));
  it("한 줄에 들어가는 문장은 한 페이지", () => {
    const text = "나무 아래서 뉴턴이 들려준 것은 번뜩임이 아니라 질문이 시작된 자리였다";
    expect(pageTexts(text)).toEqual([text + "."]);
  });
  it.each([
    "그 기록들은 사과가 떨어지는 것을 보았다고만 할 뿐 그 순간 중력의 법칙을 깨달았다는 이야기는 전혀 담고 있지 않습니다",
    "한편 로버트 훅은 같은 아이디어가 자신의 것이라고 주장했지만 뉴턴은 그 주장을 끝까지 받아들이지 않았습니다",
    "하나의 중력 법칙으로 떨어지는 물체와 달의 궤도를 설명할 수 있다는 생각이 이 책의 핵심 주장이었습니다",
    "사과는 아마 실제로 떨어졌겠지만 발견의 순간이 아니라 평범한 일상의 한 장면이었을 가능성이 큽니다",
  ])("뒷말이 필요한 자리에서 끊지 않는다: %s", (text) => {
    const pages = pageTexts(text);
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages.slice(0, -1)) {
      expect(p).not.toMatch(/(?:의|라고|다고|한|는)$/);
    }
    for (const p of pages) expect(emWidth(p)).toBeLessThanOrEqual(captionLineEm(1920, 1080, 0) * 1.12);
  });
  it("em 폭: 한글, 공백, 라틴, 문장부호", () => {
    expect(emWidth("가 a.")).toBeCloseTo(0.9 + 0.28 + 0.55 + 0.35);
  });
  it("dikeyde satır daha dar, yatayda %80", () => {
    expect(captionLineEm(1080, 1920, 150)).toBeLessThan(captionLineEm(1920, 1080, 150));
  });
  it("sığmayan tek sözcük kendi sayfasına düşer", () => {
    const long = "가".repeat(70);
    const ws = [w("짧은", 0, 300), w(long, 300, 900), w("끝.", 900, 1200)];
    const pages = captionPages(ws);
    expect(pages.map((p) => p.tokens.map((t) => t.text).join(""))).toEqual(["짧은", long, " 끝."].map((x, i) => (i === 2 ? "끝." : x)));
  });
  it("captionFit: sığar (1), az taşar (küçülür), çok taşar (alt sınır 0,5); hep tek satır", () => {
    expect(captionFit("가나다", 20)).toEqual({ scale: 1, oneLine: true });
    const text = "가".repeat(23);
    expect(captionFit(text, 20).scale).toBeCloseTo(20 / emWidth(text));
    expect(captionFit("가".repeat(100), 20)).toEqual({ scale: 0.5, oneLine: true });
  });
  it("두 줄 만들지 않는다: 7 Ara'daki ay mesafesi cümlesi tek satırlık sayfalara bölünür", () => {
    const pages = pageTexts("아리스타르코스는 방법을 열었고, 히파르코스는 실제에 가까운 규모를 보였으며, 오늘의 레이저 측정은 그 값을 센티미터 단위로 다듬었다");
    expect(pages.length).toBeGreaterThan(1);
    for (const p of pages) expect(emWidth(p)).toBeLessThanOrEqual(captionLineEm(1920, 1080, 0) * 1.12);
  });
});
