import { describe, expect, it } from "vitest";
import { LEXICON, restoreWords, sayPlan, sinoKorean } from "../src/pronounce.ts";

const tr = LEXICON.tr!;
/** Okunuş metninin her kelimesine eşit süre veren sahte sağlayıcı zamanları. */
const timed = (text: string, step = 300) => text.split(/\s+/).map((t, k) => ({ text: t, startMs: k * step, endMs: k * step + step - 20 }));

describe("seslendirmede yabancı terimlerin okunuşu", () => {
  it("Türkçe seste C++ 'si pılas pılas' okunur; ek ve noktalama korunur, harf duyarsız, kelimenin tamamı", () => {
    const plan = sayPlan("1985'te C++'ın ilk sürümü çıktı, (C#) sonra geldi. JAVA değil Java'yı; JavaScript ayrı.", tr);
    expect(plan.spoken).toBe("1985'te si pılas pılas'ın ilk sürümü çıktı, (si şarp) sonra geldi. cava değil cava'yı; cavaskript ayrı.");
    expect(plan.used).toEqual({ "C++": "si pılas pılas", "C#": "si şarp", Java: "cava", JavaScript: "cavaskript" });
    // Kelimenin içinde geçen terim değişmez.
    expect(sayPlan("Javanese Applesauce", tr).spoken).toBe("Javanese Applesauce");
  });

  it("çok kelimelik ad bütün olarak eşleşir; iç kelimede noktalama ya da ek varsa eşleşmez; en uzun önce", () => {
    const terms = { "Steve Jobs": "Stiv Cobs", Steve: "Stiv", "Visual Basic": "vijuıl beysik", BASIC: "beysik" };
    expect(sayPlan("Steve Jobs'un garajı. Steve, Jobs ve Visual Basic.", terms).spoken).toBe("Stiv Cobs'un garajı. Stiv, Jobs ve vijuıl beysik.");
    expect(sayPlan("Steve 'Jobs", terms).spoken).toBe("Stiv 'Jobs");
    // Metnin sonunda yarım kalan ad: tek kelimelik eşleşmeye düşer.
    expect(sayPlan("Merhaba Steve", { "Steve Jobs": "Stiv Cobs" }).spoken).toBe("Merhaba Steve");
    // Boş okunuş ya da boş yazılış yok sayılır.
    expect(sayPlan("a b", { a: " ", "": "x" }).spoken).toBe("a b");
    expect(sayPlan("", tr)).toEqual({ spoken: "", groups: [], used: {} });
  });

  it("zamanlar yazılışın kelimelerine döner: tek terim tek kelime (okunuşu say'de), eşit sayılı ad kelime kelime", () => {
    const plan = sayPlan("O dev, IBM. Steve Jobs geldi", { ...tr, "Steve Jobs": "Stiv Cobs" });
    const words = restoreWords(timed(plan.spoken), plan);
    expect(words).toEqual([
      { text: "O", startMs: 0, endMs: 280 },
      { text: "dev,", startMs: 300, endMs: 580 },
      { text: "IBM.", startMs: 600, endMs: 1480, say: "ay bi em." },
      { text: "Steve", startMs: 1500, endMs: 1780, say: "Stiv" },
      { text: "Jobs", startMs: 1800, endMs: 2080, say: "Cobs" },
      { text: "geldi", startMs: 2100, endMs: 2380 },
    ]);
    expect(restoreWords([], plan)).toEqual([]);
  });

  it("sağlayıcının kelime sınırları farklıysa harf konumundan bulunur", () => {
    const plan = sayPlan("C++ güzel", tr);
    // Sağlayıcı okunuşu iki kelimede verdi ("si plas" + "plas güzel").
    const words = restoreWords(
      [
        { text: "si plas", startMs: 0, endMs: 600 },
        { text: "plas güzel", startMs: 600, endMs: 1500 },
      ],
      plan,
    );
    expect(words[0]).toMatchObject({ text: "C++", startMs: 0, say: "si pılas pılas" });
    expect(words[1]).toMatchObject({ text: "güzel", endMs: 1500 });
    expect(words[0]!.endMs).toBe(words[1]!.startMs);
    // Sağlayıcının metni daha kısa (harfleri normalleştirdi): son kelime son zamana kadar uzar.
    const short = restoreWords([{ text: "", startMs: 0, endMs: 900 }], sayPlan("a b", {}));
    expect(short.at(-1)!.endMs).toBe(900);
  });
});

describe("Korean lexicon", () => {
  it("replaces Latin terms and keeps Hangul particles", () => {
    const ko = LEXICON.ko!;
    const plan = sayPlan("NASA가 GPS를 쓰고, 속도는 7 km/s입니다. Newton의 Principia.", ko, "ko");
    expect(plan.spoken).toBe("나사가 지피에스를 쓰고, 속도는 초속 칠킬로미터입니다. 뉴턴의 프린키피아.");
  });

  it("한국어: 비율은 한자어 수로 읽는다 (3 대 1 → 삼 대 일)", () => {
    const ko = {};
    expect(sayPlan("우성과 열성이 3 대 1로 나온다. 9 대 3 대 3 대 1, 3:1, (9:3:3:1)은 같다", ko, "ko").spoken).toBe("우성과 열성이 삼 대 일로 나온다. 구 대 삼 대 삼 대 일, 삼 대 일, (구 대 삼 대 삼 대 일)은 같다");
    expect(sayPlan("하지만 3 대 1은 이상적이다", ko, "ko").spoken).toBe("하지만 삼 대 일은 이상적이다");
    // 숫자 사이에 끼지 않은 "대", 다른 언어, 큰 수는 그대로 두고, 소수는 점으로 읽는다.
    expect(sayPlan("3 대학 2 대 가족 1.5:2 100000000:1", ko, "ko").spoken).toBe("3 대학 2 대 가족 일점오:2 100000000:1");
    expect(sayPlan("3 대 1", ko, "en").spoken).toBe("3 대 1");
  });
  it("한국어: 숫자 뒤의 '개월'은 한자어 수로 읽는다", () => {
    const ko = LEXICON.ko!;
    expect(sayPlan("14개월 동안 기록했다. (3개월을 쉬고 1,200개월 뒤", ko, "ko").spoken).toBe("십사개월 동안 기록했다. (삼개월을 쉬고 천이백개월 뒤");
    // 다른 언어와 개월이 아닌 단위는 그대로 둔다.
    expect(sayPlan("14개월", ko, "en").spoken).toBe("14개월");
    expect(sayPlan("14개 3명 100000000000개월", ko, "ko").spoken).toBe("14개 3명 100000000000개월");
  });
  it("sinoKorean: 십사, 이십, 천오백칠십이, 일만 단위", () => {
    expect(sinoKorean(0)).toBe("영");
    expect(sinoKorean(14)).toBe("십사");
    expect(sinoKorean(10)).toBe("십");
    expect(sinoKorean(20)).toBe("이십");
    expect(sinoKorean(100)).toBe("백");
    expect(sinoKorean(1572)).toBe("천오백칠십이");
    expect(sinoKorean(10000)).toBe("만");
    expect(sinoKorean(23456)).toBe("이만삼천사백오십육");
  });

  it("한국어: '떠 당시'는 붙여 읽지 않게 쉼표를 넣고, 다른 '떠'는 그대로", () => {
    expect(sayPlan("기구를 타고 52시간을 떠 당시 세계 기록을 세웠다", {}, "ko").spoken).toContain("떠, 당시");
    expect(sayPlan("구름이 떠 있었다", {}, "ko").spoken).not.toContain("떠,");
  });

  it("한국어: '독일 수학자'는 낱말 경계에 쉼표를 넣고, 다른 경우는 그대로", () => {
    const ko = LEXICON.ko!;
    expect(sayPlan("1571년 독일 수학자 케플러가 태어났다", ko, "ko").spoken).toBe("1571년 독일, 수학자 케플러가 태어났다");
    expect(sayPlan("독일 사람과 독일은 독일", ko, "ko").spoken).toBe("독일 사람과 독일은 독일");
    expect(sayPlan("독일 수학자", ko, "en").spoken).toBe("독일 수학자");
  });

  it("한국어: 절 끝 연결어미 '-자' 뒤에 쉼표(휴지)를 넣고, 명사 '-자'와 문장 끝은 그대로", () => {
    const ko = LEXICON.ko!;
    expect(sayPlan("사이의 거리로 삼각형을 풀자 오차가 크게 줄었다.", ko, "ko").spoken).toBe("사이의 거리로 삼각형을 풀자, 오차가 크게 줄었다.");
    expect(sayPlan("그가 하자 모두 놀랐다", ko, "ko").spoken).toBe("그가 하자, 모두 놀랐다");
    expect(sayPlan("과학자 오자 주자 풀자. 풀자", ko, "ko").spoken).toBe("과학자 오자 주자 풀자. 풀자");
    expect(sayPlan("삼각형을 풀자 오차가", ko, "en").spoken).toBe("삼각형을 풀자 오차가");
  });

  it("한국어: 문장 첫머리 주제어('둘은', '그는') 뒤에 쉼표를 넣고, 관형형 '같은'과 문장 중간은 그대로", () => {
    const ko = LEXICON.ko!;
    expect(sayPlan("둘은 같은 문제를 각자 다른 방식으로 풀었다.", ko, "ko").spoken).toBe("둘은, 같은 문제를 각자 다른 방식으로 풀었다.");
    expect(sayPlan("끝났다. 셋은 떠났다.", ko, "ko").spoken).toBe("끝났다. 셋은, 떠났다.");
    expect(sayPlan("같은 문제를 풀었다. 많은 사람이", ko, "ko").spoken).toBe("같은 문제를 풀었다. 많은 사람이");
    expect(sayPlan("나는 둘은 안다", ko, "ko").spoken).toBe("나는 둘은 안다");
    expect(sayPlan("둘은 같은", ko, "en").spoken).toBe("둘은 같은");
  });

  it("한국어: '파동을 내는 쪽이나'는 '파동을,'에서 끊고 다른 '파동을'은 그대로", () => {
    const ko = LEXICON.ko!;
    expect(sayPlan("도플러는 파동을 내는 쪽이나 받는 쪽이", ko, "ko").spoken).toBe("도플러는 파동을, 내는 쪽이나 받는 쪽이");
    expect(sayPlan("파동을 받는 쪽", ko, "ko").spoken).toBe("파동을 받는 쪽");
  });

  it("한국어: '빛'+조사는 소리 나는 대로 읽는다(별빛의 → 별삐체), 다른 낱말과 영어 모드는 그대로", () => {
    const ko = LEXICON.ko!;
    expect(sayPlan("별빛의 색", ko, "ko").spoken).toBe("별삐체 색");
    expect(sayPlan("햇빛이 달빛을 비춘다", ko, "ko").spoken).toBe("햇삐치 달삐츨 비춘다");
    expect(sayPlan("빛의 속도, 빛은 빠르다", ko, "ko").spoken).toBe("비체 속도, 비츤 빠르다");
    expect(sayPlan("“별빛의” 색", ko, "ko").spoken).toBe("“별삐체” 색");
    expect(sayPlan("별빛의, 색", ko, "ko").spoken).toBe("별삐체, 색");
    expect(sayPlan("자외선빛의 색", ko, "ko").spoken).toBe("자외선빛의 색");
    expect(sayPlan("별빛의 색", ko, "en").spoken).toBe("별빛의 색");
  });

  it("한국어: '이미 매일'은 '이미,'에서 끊고, '우리는'에는 쉼표를 더하지 않는다", () => {
    const ko = LEXICON.ko!;
    expect(sayPlan("우리는 이미 매일 듣고 있었다.", ko, "ko").spoken).toBe("우리는 이미, 매일 듣고 있었다.");
    expect(sayPlan("이미 알고 있었다", ko, "ko").spoken).toBe("이미 알고 있었다");
  });

  it("한국어: 동사 연결형('늘어', '퍼져') 뒤에 쉼표를 넣고 문장 끝·영어 모드는 그대로", () => {
    const ko = LEXICON.ko!;
    expect(sayPlan("진동수가 늘어 높은 음이 된다.", ko, "ko").spoken).toBe("진동수가 늘어, 높은 음이 된다.");
    expect(sayPlan("파장이 퍼져 소리가 작아진다", ko, "ko").spoken).toBe("파장이 퍼져, 소리가 작아진다");
    expect(sayPlan("소리가 늘어.", ko, "ko").spoken).toBe("소리가 늘어.");
    expect(sayPlan("진동수가 늘어", ko, "ko").spoken).toBe("진동수가 늘어");
    expect(sayPlan("진동수가 늘어 높은", ko, "en").spoken).toBe("진동수가 늘어 높은");
  });
});
