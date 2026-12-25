import { describe, expect, it } from "vitest";
import { agreeParticle, sayKoreanNumber } from "../src/korean.ts";
import { sayPlan } from "../src/pronounce.ts";

const say = (text: string, terms: Record<string, string> = {}) => sayPlan(text, terms, "ko").spoken;
const caption = (text: string, terms: Record<string, string> = {}) => sayPlan(text, terms, "ko").groups.flatMap((g) => g.written).join(" ");

describe("한국어 숫자·단위 읽기", () => {
  it.each([
    ["100t을", "백톤을"],
    ["125GeV였다.", "백이십오기가전자볼트였다."],
    ["5σ는", "오시그마는"],
    ["300t을", "삼백톤을"],
    ["150m를", "백오십미터를"],
    ["12.5km까지", "십이점오킬로미터까지"],
    ["22.5시간", "이십이점오시간"],
    ["121.3미터다.", "백이십일점삼미터다."],
    ["3.97mm,", "삼점구칠밀리미터,"],
    ["0.05%", "영점영오퍼센트"],
    ["28,000km/h로", "시속 이만팔천킬로미터로"],
    ["-183°C의", "영하 백팔십삼도의"],
    ["(1만km)", "(일만킬로미터)"],
    ["100 t을", "백톤을"],
    ["1억.5", "1억.5"],
  ])("%s → %s", (input, spoken) => expect(say(input)).toBe(spoken));

  it("단위가 아닌 것과 너무 큰 수, 판 번호는 그대로 둔다", () => {
    for (const text of ["3D", "24기", "6분", "100 대", "100000000t", "100000000.5", "3.0.1", "2019년"]) expect(say(text)).toBe(text);
    expect(sayKoreanNumber(["100"], 0)).toBeUndefined();
  });

  it("단위 뒤 조사는 자막과 음성 모두 맞춘다", () => {
    expect(say("150m은")).toBe("백오십미터는");
    expect(caption("150m은")).toBe("150m는");
    expect(caption("100 t를")).toBe("100 t을");
  });
});

describe("읽는 말에 맞는 조사", () => {
  const terms = { "Ship 43": "쉽 포티쓰리", "Ship 36": "쉽 서티식스", SN15: "에스엔 피프틴", SN8: "에스엔 에이트" };
  it("자막과 음성이 같은 조사를 쓴다", () => {
    expect(say("Ship 43은", terms)).toBe("쉽 포티쓰리는");
    expect(caption("Ship 43은", terms)).toBe("Ship 43는");
    expect(say("Ship 36이 SN15가 SN8은", terms)).toBe("쉽 서티식스가 에스엔 피프틴이 에스엔 에이트는");
    expect(caption("B23과 Ship 43이", { ...terms, B23: "비 투엔티쓰리" })).toBe("B23와 Ship 43가");
  });
  it.each([
    ["미터", "으로서", "로서"],
    ["톤", "로", "으로"],
    ["일", "으로", "로"],
    ["톤", "라는", "이라는"],
    ["미터", "이라고,", "라고,"],
    ["톤", "와의", "과의"],
    ["미터", "이다", "이다"],
    ["미터", "이는", "이는"],
    ["abc", "은", "은"],
  ])("%s + %s → %s", (reading, tail, fixed) => expect(agreeParticle(reading, tail)).toBe(fixed));
});
