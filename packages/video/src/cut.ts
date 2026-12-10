import { createTikTokStyleCaptions, type Caption } from "@remotion/captions";
import type { Timeline } from "@ys/core";

/**
 * Bölüm kompozisyonunun (Episode.tsx) zamanlamaları; render önbelleği (chunks.ts) de bunlara bakar: bir parçanın
 * görüntüsünü hangi çekimlerin ve altyazı sayfalarının belirlediğini aynı hesaptan bilir. Tarayıcı paketine girer:
 * Node modülü içe aktarmaz.
 */

/** Sahne içinde ardışık çekimler bu kadar kare üst üste biner (crossfade). */
export const CROSSFADE = 8;

/**
 * Sahne geçişi (4 Kas, kullanıcı: "sahneler arası geçişler lazım bize ... daha video olduğu belli edecek şeyler"; her kesme
 * aynı 8 karelik çapraz geçişti, sahne değişince de): sahne değişirken frames kare (30 fps'te 0,6 sn) süren belirgin geçiş.
 * Türler gelen çekimin üstünde oynar (giden altında durur): wipe (perde gibi bir yandan silinir), slide (gelen yandan
 * kayarak üstüne gelir, kenarında gölge), iris (ortadan daire açılır), zoom (gelen biraz yakından yerine oturarak belirir).
 */
export const SCENE_CUT = { frames: 18, kinds: ["wipe", "slide", "iris", "zoom"] } as const;
/**
 * Hareketli grafik filminin geçişleri (motion-film): whip savrulma (gelen yandan çok hızlı gelir, yatay bulanıklığı
 * HyperFrames whip-pan-cut gibi en çok FILM_CUT.whipBlur px), push içinden geçme (gelen büyükten yerine oturur). Kısa
 * sürerler: kesme vuruşta kalsın. flash, flood ve flip sahnenin kendi örtüsüdür (Film.tsx), kesme serttir.
 */
export const FILM_CUT = { whip: 8, push: 9, iris: 10, whipBlur: 16 } as const;
export type CutKind = "dissolve" | (typeof SCENE_CUT.kinds)[number] | "whip" | "push";
export interface Cut {
  kind: CutKind;
  frames: number;
  /** wipe ve slide yönü: 1 soldan sağa (slide sağdan gelir), −1 tersi. */
  dir: 1 | -1;
}

/** Çekimin sahnesi: kimliğin sahne öneki ("s3-sh2" → "s3"); başka biçimde kimliğin kendisi. */
export const sceneOf = (shotId: string) => shotId.replace(/-sh\d+$/, "");

/** Tohumdan küçük, kararlı bir sayı (FNV-1a; tarayıcı paketinde Node modülü yok). */
function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/**
 * Her çekime girişin geçişi (ilk çekimde yok: video siyahtan açılmasın). Sahne içinde kısa çapraz geçiş; sahne değişince
 * tür bölüm kimliğinden başlayıp sahne sırasıyla döner (art arda aynısı gelmez), yön her sahnede değişir. Episode ve render
 * önbelleği (chunks.ts) aynı hesabı kullanır.
 */
export function cutsOf(visuals: readonly { shotId: string; carried?: string[]; stylePack?: string; film?: { transition: string } }[], seed: string): (Cut | undefined)[] {
  const start = seedOf(seed) % SCENE_CUT.kinds.length;
  let n = 0;
  return visuals.map((v, i) => {
    if (i === 0 || v.stylePack === "paper-poster") return undefined;
    // Film sahnesi kendi geçişini taşır; yön her savrulmada değişir.
    if (v.film) {
      const t = v.film.transition;
      return t === "whip" || t === "push" || t === "iris" ? { kind: t, frames: FILM_CUT[t], dir: n++ % 2 ? -1 : 1 } : undefined;
    }
    if (v.carried?.length || sceneOf(v.shotId) === sceneOf(visuals[i - 1]!.shotId)) return { kind: "dissolve", frames: CROSSFADE, dir: 1 };
    const k = n++;
    return { kind: SCENE_CUT.kinds[(start + k) % SCENE_CUT.kinds.length]!, frames: SCENE_CUT.frames, dir: k % 2 ? -1 : 1 };
  });
}

/** Geçişin q (0–1) anındaki gelen çekim biçemi; sonunda boş (biçem yok). Çapraz geçiş doğrusal, sahne geçişleri yumuşak. */
export function cutStyle(cut: Cut, q: number): Record<string, string | number> {
  if (q >= 1) return {};
  switch (cut.kind) {
    case "dissolve":
      return { opacity: q };
    case "wipe":
      return { clipPath: cut.dir > 0 ? `inset(0 ${(1 - q) * 100}% 0 0)` : `inset(0 0 0 ${(1 - q) * 100}%)` };
    case "slide":
      return { transform: `translateX(${cut.dir * (1 - q) * 100}%)`, boxShadow: `${-cut.dir * 24}px 0 48px rgba(0,0,0,0.35)` };
    case "iris":
      // %72 köşelere yetişir (16:9 ve 9:16).
      return { clipPath: `circle(${q * 72}% at 50% 50%)` };
    case "zoom":
      return { opacity: q, transform: `scale(${1 + 0.18 * (1 - q)})` };
    case "whip":
      return { transform: `translateX(${cut.dir * (1 - q) * 100}%)` };
    case "push":
      return { opacity: Math.min(1, q * 2), transform: `scale(${1 + 0.6 * (1 - q)})` };
  }
}

/**
 * Geçişin hareket bulanıklığı (5 Kas; kullanıcı: "videoya çok yakın görüntü"): kamera obtüratörü açıkken hareket eden
 * görüntü hareket yönünde iz bırakır. Kayan kare 0,6 sn'de tuvali geçer (ortasında kare başına ~160 px); izsiz keskin
 * kare çizgi film gibi görünüyordu. Kare başına yer değiştirmenin shutter kadarı iz olur (180° obtüratör): kayma (slide)
 * yatay Gauss bulanıklığı alır (σ = iz × sigma, en çok max px; SVG feGaussianBlur yalnız x'te, CSS'in yönlü bulanıklığı
 * yok), perde (wipe) ve iris kenarı iz kadar yumuşar (maske gradyanı; sert clip-path yerine), yakınlaşma (zoom) köşedeki
 * yer değiştirmeyle hafif genel bulanıklık alır (en çok zoom px). Bulanıklık hızla gelir gider: geçişin ilk ve son
 * karelerinde (yavaş) yoktur, min'in altında hiç çizilmez. Çapraz geçişte hareket yok.
 */
export const MOTION_BLUR = { shutter: 0.5, sigma: 0.5, max: 36, zoom: 4, min: 0.6 } as const;

/** Geçişin bu karedeki biçemi, hareket bulanıklığıyla: dq bir önceki kareden bu yana ilerleme; sigmaX yatay bulanıklık (px). */
export function cutLook(cut: Cut, q: number, dq: number, w: number, h: number): { style: Record<string, string | number>; sigmaX: number } {
  const style = cutStyle(cut, q);
  if (q >= 1 || cut.kind === "dissolve") return { style, sigmaX: 0 };
  const smear = (px: number) => MOTION_BLUR.shutter * Math.abs(dq) * px;
  const px = (v: number) => `${v.toFixed(1)}px`;
  if (cut.kind === "slide" || cut.kind === "whip") {
    const sigma = Math.min(cut.kind === "whip" ? FILM_CUT.whipBlur : MOTION_BLUR.max, smear(w) * MOTION_BLUR.sigma);
    return { style, sigmaX: sigma >= MOTION_BLUR.min ? sigma : 0 };
  }
  if (cut.kind === "zoom" || cut.kind === "push") {
    const r = Math.min(MOTION_BLUR.zoom, smear(((cut.kind === "push" ? 0.6 : 0.18) * Math.hypot(w, h)) / 2) * MOTION_BLUR.sigma);
    return { style: r >= MOTION_BLUR.min ? { ...style, filter: `blur(${px(r)})` } : style, sigmaX: 0 };
  }
  // Perde ve iris: kenar iz kadar yumuşar.
  const reach = cut.kind === "wipe" ? w : 0.72 * Math.sqrt((w * w + h * h) / 2);
  const soft = smear(reach);
  if (soft < MOTION_BLUR.min) return { style, sigmaX: 0 };
  const edge = q * reach;
  const mask =
    cut.kind === "wipe"
      ? `linear-gradient(to ${cut.dir > 0 ? "right" : "left"}, #000 ${px(edge - soft / 2)}, transparent ${px(edge + soft / 2)})`
      : `radial-gradient(circle at 50% 50%, #000 ${px(edge - soft / 2)}, transparent ${px(edge + soft / 2)})`;
  return { style: { maskImage: mask, WebkitMaskImage: mask }, sigmaX: 0 };
}

/** Altyazı sayfası: bir cümle (uzunsa en çok ~2 satırlık parçalar). Sayfalar asla çakışmaz. */
export interface CaptionPage {
  startMs: number;
  durationMs: number;
  tokens: { text: string; fromMs: number; toMs: number }[];
}

const SENTENCE_END = /[.?!…。？！]["'”’)\]]*$/;
/** Altyazı yazı boyu (px); Episode ile aynı. */
export const CAPTION_FONT = 54;
/** Hangul hecesi ~0,9 em, boşluk ~0,28 em, Latin ~0,55 em (Newton videosunda ölçüldü: 54px'te 29 hece + 9 boşluk 1536px'e sığdı, bir hece daha sığmadı). */
const EM = { hangul: 0.9, space: 0.28, latin: 0.55, punct: 0.35 };
/** Bir satırın güvenli doluluğu (kenar payı bırakılır). */
const LINE_FILL = 0.97;
/** Bir satıra bu orandan az taşan metin yazı küçültülerek tek satıra sığdırılır (en çok %12); bundan uzunu sayfalara bölünür. */
const FIT_SHRINK = 1.12;

/** Metnin yaklaşık genişliği (em). */
export function emWidth(text: string): number {
  let em = 0;
  for (const ch of text) {
    if (/\s/.test(ch)) em += EM.space;
    else if (/[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af\u4e00-\u9fff\u3040-\u30ff]/.test(ch)) em += EM.hangul;
    else if (/[.,;:!?…'"”’)\]]/.test(ch)) em += EM.punct;
    else em += EM.latin;
  }
  return em;
}

/** Altyazı kutusunun bir satırına sığan em (dikeyde iki yandaki güvenli bölge çıkarılır, yatayda %80). */
export function captionLineEm(width: number, height: number, safeRight: number): number {
  const box = height > width ? width - 2 * (safeRight + 10) : width * 0.8;
  return (box / CAPTION_FONT) * LINE_FILL;
}

/**
 * Sayfa metni için yazı ölçeği (1 = tam boy). Altyazı her zaman tek satırdır (iki satıra bölünmez): satıra az taşan metin
 * küçülerek sığar; sayfalar zaten tek satırı aşmayacak şekilde bölünür (captionPages).
 */
export function captionFit(text: string, lineEm: number): { scale: number; oneLine: true } {
  const em = emWidth(text);
  return { scale: em <= lineEm ? 1 : Math.max(0.5, lineEm / em), oneLine: true };
}

/** Yatay 1920 genişlikte bir satır (em). */
const LINE_EM = captionLineEm(1920, 1080, 0);

/**
 * Kesim puanı: bu sözcükten sonra sayfa bölmek ne kadar doğal (yüksek = iyi, 0 = bölme).
 * Korece'de tamlayıcı ("의"), sıfat biçimi ("-ㄴ/-는/-던/-ㄹ") ve alıntı eki ("-라고/-다고") sonrası arkası gelmeden bölünmez;
 * "-지만/-는데" gibi bağlaç ekleri ve virgül doğal soluk yeridir ama ardındaki söz kısaysa yine de yanında kalır.
 */
const NO_BREAK = /(?:[가-힣]의|[가-힣]*(?:는|은|ㄴ|던|을|를|ㄹ|한|된|인|운|렇|른|적)|[가-힣]*(?:라고|다고|이라고|하고|라는|다는|이라는))$/;
const SOFT_BREAK = /(?:지만|는데|니까|으며|면서|이고|해서|하며|이나|거나|이며|고|며|서|면|나|다가|아서|어서|으로|에서)$/;
const HARD_BREAK = /[,;:、，]["'”’)\]]*$/;
function breakScore(word: string, next: string | undefined): number {
  if (HARD_BREAK.test(word)) return 3;
  if (next === undefined) return 3;
  if (/^(?:그러나|하지만|그리고|그래서|또한|한편|하지만|그런데|따라서)$/.test(next)) return 2.5;
  if (NO_BREAK.test(word)) return 0;
  if (SOFT_BREAK.test(word)) return 2;
  return 1;
}

/** Bu kadar sessizlik cümleyi böler (ms). */
const SENTENCE_GAP_MS = 900;
/** Cümle bitince altyazı bu kadar daha kalır (sonraki sayfa başlamadıysa, ms). */
const HOLD_MS = 0;

/** Cümleyi `parts` sayfaya böler: her sayfa pageEm'i aşmaz, kesimler doğal yerlerde ve yarılar dengelidir. */
function splitSentence<T extends { text: string }>(sentence: T[], parts: number, pageEm: number, em: (ws: T[]) => number): T[][] {
  const n = sentence.length;
  const total = em(sentence);
  // En iyi bölme dinamik programla: sayfa dolgusunun hedeften sapması + kesim puanı.
  const target = total / parts;
  const best: { cost: number; from: number }[][] = Array.from({ length: parts + 1 }, () => Array.from({ length: n + 1 }, () => ({ cost: Infinity, from: -1 })));
  best[0]![0] = { cost: 0, from: -1 };
  for (let k = 1; k <= parts; k++) {
    for (let j = 1; j <= n; j++) {
      for (let i = k - 1; i < j; i++) {
        const prev = best[k - 1]![i]!.cost;
        if (prev === Infinity) continue;
        const width = em(sentence.slice(i, j));
        if (width > pageEm) continue;
        const score = j === n ? 3 : breakScore(sentence[j - 1]!.text, sentence[j]!.text);
        const cost = prev + ((width - target) / target) ** 2 * 4 + (3 - score) * 1.2;
        if (cost < best[k]![j]!.cost) best[k]![j] = { cost, from: i };
      }
    }
  }
  if (best[parts]![n]!.cost === Infinity) {
    // Tek sözcük bile sığmıyorsa ya da bölünemiyorsa: sığdığı kadar parça ver.
    return parts < n ? splitSentence(sentence, parts + 1, pageEm, em) : sentence.map((w) => [w]);
  }
  const out: T[][] = [];
  for (let j = n, k = parts; k > 0; k--) {
    const i = best[k]![j]!.from;
    out.unshift(sentence.slice(i, j));
    j = i;
  }
  return out;
}

/** Altyazı sayfaları: cümle cümle (Korece: bir cümle bitmeden sonraki başlamaz, çakışma yok). */
export function captionPages(captions: Timeline["captions"], lineEm: number = LINE_EM): CaptionPage[] {
  const sentences: Timeline["captions"][number][][] = [];
  let cur: Timeline["captions"][number][] = [];
  captions.forEach((w, i) => {
    cur.push(w);
    const next = captions[i + 1];
    if (SENTENCE_END.test(w.text) || !next || next.startMs - w.endMs >= SENTENCE_GAP_MS) {
      sentences.push(cur);
      cur = [];
    }
  });

  const groups: Timeline["captions"][number][][] = [];
  const em = (ws: Timeline["captions"][number][]) => emWidth(ws.map((w) => w.text).join(" "));
  for (const sentence of sentences) {
    // Tek satıra sığıyorsa (ya da az taşıyorsa, yazı küçülür) tek sayfa, tek satır.
    if (em(sentence) <= lineEm * FIT_SHRINK) {
      groups.push(sentence);
      continue;
    }
    // Uzun cümle: sayfa başına tek satır (iki satır yok); kesimi en doğal yere koy, sayfalar birbirine yakın olsun.
    const pageEm = lineEm * FIT_SHRINK;
    const parts = Math.max(2, Math.ceil(em(sentence) / pageEm));
    groups.push(...splitSentence(sentence, parts, pageEm, em));
  }

  return groups.map((ws, gi) => {
    const startMs = ws[0]!.startMs;
    const lastEnd = ws.at(-1)!.endMs;
    const nextStart = groups[gi + 1]?.[0]?.startMs ?? Infinity;
    const endMs = Math.max(lastEnd, Math.min(lastEnd + HOLD_MS, nextStart));
    return {
      startMs,
      durationMs: Math.max(1, Math.min(endMs, nextStart) - startMs),
      tokens: ws.map((w, i) => ({
        text: i === 0 ? w.text : ` ${w.text}`,
        fromMs: w.startMs,
        toMs: ws[i + 1] ? ws[i + 1]!.startMs : Math.min(endMs, Math.max(w.endMs, w.startMs + 1)),
      })),
    };
  });
}
