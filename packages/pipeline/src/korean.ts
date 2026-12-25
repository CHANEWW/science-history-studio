/**
 * 한국어 낭독 규칙 (2026-12-23 찬우님 지시). TTS는 "100t"를 "백티", "150m"를 "백오십엠"으로 읽는다: 숫자+단위는 코드가
 * 한글로 바꿔 보낸다. 자막은 원문 표기를 두되, 읽는 말에 맞지 않는 조사("Ship 43은" ↔ "쉽 포티쓰리는")는 자막과
 * 음성 모두 읽는 말에 맞춘다.
 */

const SINO = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];

/** 한자어 수 읽기 ("14" → "십사", "1572" → "천오백칠십이"). 십·백·천·만 앞의 "일"은 생략한다. */
export function sinoKorean(n: number): string {
  if (n === 0) return "영";
  const under = (v: number): string =>
    [[1000, "천"], [100, "백"], [10, "십"]].reduce((out, [unit, name]) => {
      const d = Math.floor((v % ((unit as number) * 10)) / (unit as number));
      return out + (d === 0 ? "" : (d === 1 ? "" : SINO[d]!) + name);
    }, "") + SINO[v % 10]!;
  const man = Math.floor(n / 10000);
  const rest = n % 10000;
  return (man ? (man === 1 ? "" : under(man)) + "만" : "") + (rest ? under(rest) : "");
}

/** 단위 기호 → [앞말, 뒷말]. "시속 100킬로미터"처럼 앞말이 붙는 단위가 있다. */
const UNITS: Record<string, [string, string]> = {
  "km/h": ["시속 ", "킬로미터"], "km/s": ["초속 ", "킬로미터"], "m/s": ["초속 ", "미터"],
  "km²": ["", "제곱킬로미터"], "m²": ["", "제곱미터"], "m³": ["", "세제곱미터"],
  km: ["", "킬로미터"], cm: ["", "센티미터"], mm: ["", "밀리미터"], µm: ["", "마이크로미터"], μm: ["", "마이크로미터"], nm: ["", "나노미터"], m: ["", "미터"],
  kg: ["", "킬로그램"], mg: ["", "밀리그램"], g: ["", "그램"], t: ["", "톤"],
  "%": ["", "퍼센트"], "°C": ["", "도"], "℃": ["", "도"],
  kN: ["", "킬로뉴턴"], MN: ["", "메가뉴턴"],
  kWh: ["", "킬로와트시"], kW: ["", "킬로와트"], MW: ["", "메가와트"], GW: ["", "기가와트"],
  MeV: ["", "메가전자볼트"], GeV: ["", "기가전자볼트"], TeV: ["", "테라전자볼트"], "σ": ["", "시그마"],
  GHz: ["", "기가헤르츠"], MHz: ["", "메가헤르츠"], kHz: ["", "킬로헤르츠"], Hz: ["", "헤르츠"],
  kPa: ["", "킬로파스칼"], MPa: ["", "메가파스칼"], GPa: ["", "기가파스칼"],
  mL: ["", "밀리리터"], L: ["", "리터"],
  KB: ["", "킬로바이트"], MB: ["", "메가바이트"], GB: ["", "기가바이트"], TB: ["", "테라바이트"],
};

const NUMBER = String.raw`(-)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(만|억)?`;
const UNIT = Object.keys(UNITS).sort((a, b) => b.length - a.length).join("|");
/** 단위 뒤에는 영문·숫자가 이어지면 안 된다 ("3D", "5min"은 단위가 아니다). */
const WITH_UNIT = new RegExp(String.raw`^${NUMBER}(${UNIT})(?![A-Za-z0-9²³/])(.*)$`, "u");
const PLAIN = new RegExp(String.raw`^${NUMBER}(.*)$`, "u");
const LEAD = /^["'“‘«(\[]*/;

function readNumber(sign: string | undefined, whole: string, frac: string | undefined, scale: string | undefined): string | undefined {
  const n = Number(whole.replace(/,/g, ""));
  if (!Number.isSafeInteger(n) || n >= 1e8) return undefined;
  const decimals = frac ? `점${[...frac.slice(1)].map((d) => SINO[Number(d)] || "영").join("")}` : "";
  return `${sign ? "영하 " : ""}${sinoKorean(n)}${decimals}${scale ?? ""}`;
}

/** 받침 소리: 0 없음, 8 ㄹ, 그 밖은 받침 있음. 한글이 아니면 undefined. */
function finalSound(reading: string): number | undefined {
  const last = reading.replace(/[^가-힣]+$/u, "").slice(-1);
  return last ? (last.charCodeAt(0) - 0xac00) % 28 : undefined;
}

const PAIRS: [withFinal: string, without: string][] = [["은", "는"], ["이", "가"], ["을", "를"], ["과", "와"]];

/**
 * 조사를 읽는 말의 끝소리에 맞춘다. tail은 낱말 뒤에 붙은 부분(조사+문장부호)이다. 조사 뒤에 다른 말이 이어지는
 * "이다" 같은 서술격은 건드리지 않는다.
 */
export function agreeParticle(reading: string, tail: string): string {
  const final = finalSound(reading);
  if (final === undefined) return tail;
  for (const [a, b] of PAIRS) {
    const m = new RegExp(`^(?:${a}|${b})((?:의|는|도)?[^가-힣]*)$`, "u").exec(tail);
    // "이도"·"가는" 같은 결합은 주격 조사에는 없다.
    if (m && !(a === "이" && m[1] && /^[가-힣]/u.test(m[1]))) return (final ? a : b) + m[1]!;
  }
  const ro = /^(?:으로|로)((?:서|써|부터|의|는|도)?[^가-힣]*)$/u.exec(tail);
  if (ro) return (final && final !== 8 ? "으로" : "로") + ro[1]!;
  const quote = /^(?:이라|라)((?:는|고|며|면서)[^가-힣]*)$/u.exec(tail);
  if (quote) return (final ? "이라" : "라") + quote[1]!;
  return tail;
}

export interface KoreanReading {
  /** 자막에 보일 낱말 (조사를 읽는 말에 맞춘 것). */
  written: string[];
  spoken: string;
  take: number;
}

/**
 * tokens[i]의 숫자+단위("100t을", "12.5km까지", "100 t")나 소수("22.5시간")를 한글 읽기로 바꾼다. 정수+한글 단위
 * ("24기", "6분")는 TTS가 맞게 읽으므로 두고 undefined를 돌려준다.
 */
export function sayKoreanNumber(tokens: readonly string[], i: number): KoreanReading | undefined {
  const token = tokens[i]!;
  const lead = LEAD.exec(token)![0];
  const body = token.slice(lead.length);

  let take = 1;
  let unit = WITH_UNIT.exec(body);
  const next = tokens[i + 1];
  if (!unit && next !== undefined && new RegExp(`^${NUMBER}$`, "u").test(body)) {
    unit = WITH_UNIT.exec(body + next);
    if (unit) take = 2;
  }
  if (unit) {
    const [, sign, whole, frac, scale, symbol, tail] = unit;
    const number = readNumber(sign, whole!, frac, scale);
    if (number === undefined) return undefined;
    const [before, after] = UNITS[symbol!]!;
    const reading = `${before}${number}${after}`;
    const fixed = agreeParticle(reading, tail!);
    const written = tokens.slice(i, i + take);
    if (fixed !== tail) written[take - 1] = written[take - 1]!.slice(0, written[take - 1]!.length - tail!.length) + fixed;
    return { written, spoken: `${lead}${reading}${fixed}`, take };
  }

  const decimal = PLAIN.exec(body);
  if (!decimal?.[3]) return undefined;
  const [, sign, whole, frac, scale, tail] = decimal;
  // "3.0.1" 같은 판 번호는 건드리지 않는다.
  if (/^\.\d/.test(tail!)) return undefined;
  const number = readNumber(sign, whole!, frac, scale);
  return number === undefined ? undefined : { written: [token], spoken: `${lead}${number}${tail}`, take };
}
