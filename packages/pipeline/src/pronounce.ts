import type { WordTiming } from "@ys/core";
import { attachSuffix, sayAbbreviation, sayNumber } from "./numbers.ts";

/**
 * Seslendirmede yabancı terimlerin okunuşu (3 Kas, kullanıcı: Gemini TTS Türkçe anlatımın içindeki "C++"yı "si artı
 * artı" diye okudu). Ses motoru her kelimeyi anlatım dilinin yazım kurallarıyla okur: İngilizce ad, kısaltma ve simgeler
 * yanlış çıkar. TTS'e giden metinde bu terimler o dilin harfleriyle okunuşa çevrilir ("C++" → "si pılas pılas");
 * altyazı özgün yazımı gösterir, ağız şekilleri (vizem) okunuşu izler. Yerleşik sözlük sık terimleri ücretsiz karşılar;
 * kalan adları bölüm başına ucuz bir ajan (pronouncer) ekler.
 */

/**
 * Yerleşik okunuşlar: dil → yazılış → okunuş. Türkçede yazılışı gibi okunan adlar (Pascal; Linux değil "linuks")
 * yoktur; büyük/küçük harf duyarsız eşleşir, yalnız kelimenin tamamı (ek kesme işaretinden sonra korunur: "C++'ın").
 * Sözcük gibi okunan büyük harfli kısaltmalar küçük harfli okunuşuyla buradadır (4 Kas, kullanıcı: "COBOL yazınca bir
 * şey uydurma, kobol demelisin"): büyük harfi ses motoru harf harf okuyabiliyor; açılmaz, harflenmez.
 */
export const LEXICON: Record<string, Record<string, string>> = {
  tr: {
    // Kullanıcının söylediği gibi (4 Kas): Türkçede ünsüz öbeği araya ı alır.
    "C++": "si pılas pılas",
    "C#": "si şarp",
    "F#": "ef şarp",
    ".NET": "dat net",
    JavaScript: "cavaskript",
    TypeScript: "tayp skript",
    Java: "cava",
    Python: "paytın",
    Ruby: "rubi",
    Rust: "rast",
    Swift: "suift",
    Haskell: "heskıl",
    Perl: "pörl",
    Smalltalk: "smoltok",
    Elixir: "iliksır",
    BASIC: "beysik",
    "Visual Basic": "vijuıl beysik",
    "Node.js": "nod cey es",
    React: "riekt",
    Angular: "engülar",
    Vue: "vyu",
    jQuery: "cey kuyeri",
    GitHub: "githab",
    Linux: "linuks",
    Unix: "yuniks",
    Windows: "vindovs",
    macOS: "mek o es",
    iOS: "ay o es",
    iPhone: "ayfon",
    iPad: "aypet",
    iPod: "aypod",
    Android: "endroid",
    Google: "gugıl",
    Microsoft: "maykrosoft",
    Apple: "epıl",
    Facebook: "feysbuk",
    YouTube: "yutub",
    Twitter: "tivitır",
    Oracle: "orıkıl",
    Netscape: "netskeyp",
    Firefox: "fayırfoks",
    Chrome: "krom",
    Docker: "dokır",
    Kubernetes: "kubernetis",
    Bitcoin: "bitkoyn",
    blockchain: "blokçeyn",
    software: "softveyr",
    hardware: "hardveyr",
    startup: "startap",
    online: "onlayn",
    email: "imeyl",
    "e-mail": "imeyl",
    IBM: "ay bi em",
    SQL: "es kü el",
    MySQL: "may es kü el",
    PHP: "pi eyç pi",
    HTML: "eyç ti em el",
    CSS: "si es es",
    API: "ey pi ay",
    CPU: "si pi yu",
    GPU: "ci pi yu",
    USB: "yu es bi",
    "Wi-Fi": "vay fay",
    "Silicon Valley": "silikın veli",
    "3D": "üç de",
    "2D": "iki de",
    // Anlatıcının açarak söylediği kısaltmalar (4 Kas, kullanıcı: "TBMM … Türkiye Büyük Millet Meclisi olmalı"); ek
    // açılıma göre yeniden kurulur. Bağlama özgü olanları (CHP, İTC…) telaffuz ajanı ekler.
    TBMM: "Türkiye Büyük Millet Meclisi",
    ABD: "Amerika Birleşik Devletleri",
    AB: "Avrupa Birliği",
    BM: "Birleşmiş Milletler",
    SSCB: "Sovyet Sosyalist Cumhuriyetler Birliği",
    TDK: "Türk Dil Kurumu",
    MEB: "Milli Eğitim Bakanlığı",
    THY: "Türk Hava Yolları",
    TCDD: "Türkiye Cumhuriyeti Devlet Demiryolları",
    // Sözcük gibi okunan kısaltmalar: küçük harfle verilir ki ses motoru heceleyip harflemesin.
    COBOL: "kobol",
    FORTRAN: "fortran",
    ALGOL: "algol",
    LISP: "lisp",
    ENIAC: "eniyak",
    UNIVAC: "yunivak",
    DOS: "dos",
    "MS-DOS": "em es dos",
    BIOS: "bayos",
    RAM: "ram",
    ROM: "rom",
    NASA: "nasa",
    NATO: "nato",
    UNESCO: "yunesko",
    UNICEF: "yunisef",
    TÜBİTAK: "tübitak",
    ASELSAN: "aselsan",
    ODTÜ: "odtü",
    "≈": "yaklaşık",
    "~": "yaklaşık",
  },
  // Korean (science-history channel): Latin names, abbreviations and units the TTS may spell out or mispronounce.
  ko: {
    NASA: "나사",
    GPS: "지피에스",
    DNA: "디엔에이",
    RNA: "알엔에이",
    CERN: "세른",
    LIGO: "라이고",
    UFO: "유에프오",
    AI: "에이아이",
    TV: "티브이",
    "km/s": "킬로미터 퍼 세컨드",
    "m/s": "미터 퍼 세컨드",
    km: "킬로미터",
    cm: "센티미터",
    mm: "밀리미터",
    kg: "킬로그램",
    AU: "천문단위",
    Principia: "프린키피아",
    Newton: "뉴턴",
    Kepler: "케플러",
    Galileo: "갈릴레오",
    Copernicus: "코페르니쿠스",
    Brahe: "브라헤",
    Tycho: "티코",
    Einstein: "아인슈타인",
    Faraday: "패러데이",
    Maxwell: "맥스웰",
    Darwin: "다윈",
    Curie: "퀴리",
  },
};

/** Bir terimin metindeki parçası: önündeki işaretler, kendisi ve ardındaki ek/noktalama ("C++'ın," → "", "C++", "'ın,"). */
function split(token: string): { lead: string; core: string; tail: string } {
  const lead = /^["'“‘«(\[]*/.exec(token)![0];
  const rest = token.slice(lead.length);
  // Kesme işaretinden sonrası Türkçe ektir; sondaki noktalama da kuyruktur. Simgeyle biten terim ("C++", "C#") korunur.
  // Korean: a Latin/number term followed directly by a Hangul particle ("GPS가", "NASA의") keeps the particle as its tail.
  const hangul = /^([A-Za-z0-9][A-Za-z0-9.+#\-]*)(\p{Script=Hangul}.*)$/u.exec(rest);
  if (hangul) return { lead, core: hangul[1]!, tail: hangul[2]! };
  const apostrophe = rest.search(/['’]\p{L}/u);
  const body = apostrophe > 0 ? rest.slice(0, apostrophe) : rest;
  const core = body.replace(/[.,;:!?…"'”’»)\]]+$/u, "");
  return { lead, core, tail: rest.slice(core.length) };
}

/** 한자어 수 읽기 ("14" → "십사", "1572" → "천오백칠십이"). 일 단위 앞의 "일"은 십·백·천·만 앞에서 생략한다. */
const SINO = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];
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

/**
 * 한국어: 숫자 바로 뒤에 붙은 "개월"은 한자어 수로 읽는다 ("14개월" → "십사개월"; TTS가 "열네 개월"로 읽는 일이 있다).
 * 조사가 붙어도 유지된다 ("14개월을" → "십사개월을"). 쉼표가 든 수와 1만 이상도 처리한다.
 */
function sayKoreanCounter(token: string): string | undefined {
  const m = /^(\d{1,3}(?:,\d{3})+|\d+)(개월.*)$/u.exec(token);
  if (!m) return undefined;
  const n = Number(m[1]!.replace(/,/g, ""));
  return Number.isSafeInteger(n) && n < 1e8 ? `${sinoKorean(n)}${m[2]}` : undefined;
}

/**
 * 한국어 비율: "3 대 1"과 "3:1"의 수는 한자어로 읽는다 ("삼 대 일"; TTS가 "세 대 일"로 읽는다). "9 대 3 대 3 대 1"처럼
 * 이어진 비율도 처리하고, 조사가 붙어도 유지된다("1은" → "일은"). "대"가 숫자 사이에 끼지 않은 글("3 대학")은 건드리지 않는다.
 */
const NUM_LEAD = /^(\d{1,3}(?:,\d{3})+|\d+)(?![\d]|[.,]\d)/u;
const isNum = (t: string | undefined): boolean => t !== undefined && NUM_LEAD.test(t);
function sayKoreanRatio(tokens: string[], i: number): string | undefined {
  const tok = tokens[i]!;
  const lead = /^["'“‘«(\[]*/.exec(tok)![0];
  const body = tok.slice(lead.length);
  const colon = /^\d+(?::\d+)+/u.exec(body);
  if (colon) {
    const nums = colon[0].split(":").map(Number);
    if (!nums.every((n) => Number.isSafeInteger(n) && n < 1e8)) return undefined;
    return lead + nums.map(sinoKorean).join(" 대 ") + body.slice(colon[0].length);
  }
  const m = NUM_LEAD.exec(body);
  if (!m) return undefined;
  const before = tokens[i - 1] === "대" && isNum(tokens[i - 2]);
  const after = tokens[i + 1] === "대" && isNum(tokens[i + 2]);
  const n = Number(m[1]!.replace(/,/g, ""));
  if (!(before || after) || !Number.isSafeInteger(n) || n >= 1e8) return undefined;
  return lead + sinoKorean(n) + body.slice(m[0].length);
}

/**
 * 한국어 연음 오독: TTS가 "독일 수학자"를 "독 + 일수학자"로 끊어 읽는다("일수"를 한 낱말로 본다).
 * 해당 낱말 뒤에 쉼표를 하나 넣어 낱말 경계를 지킨다("독일," 하고 아주 짧게 쉰다). 자막(원문)은 그대로다.
 */
const KO_BOUNDARY: readonly { word: string; next: RegExp }[] = [
  { word: "독일", next: /^수/u },
  // "파동을 내는 쪽이나"를 "파동을내는"으로 붙여 읽는다: 목적어 뒤에서 끊는다.
  { word: "파동을", next: /^내는/u },
  // "이미 매일"을 "이미매일"로 붙여 읽는다: 부사가 겹칠 때 끊는다.
  { word: "이미", next: /^(?:매일|늘|항상|벌써|모두|이제)/u },
  // "52시간을 떠 당시 세계 기록"을 "떠당시"로 붙여 읽는다: 연결형 "떠"와 "당시" 사이를 끊는다.
  { word: "떠", next: /^당시/u },
];

/**
 * 한국어 절 끝 휴지: "삼각형을 풀자 오차가 크게 줄었다"를 TTS가 쉬지 않고 "풀자오차가"로 이어 읽는다.
 * 동사 어간에 붙은 연결어미 "-자"("풀자", "하자", "보자") 뒤에 쉼표를 넣어 짧게 쉬게 한다. 명사로 끝나는 "-자"
 * ("과학자", "학자", "오자", "주자")는 어간 목록에 없어서 건드리지 않는다. 자막(원문)은 그대로다.
 */
const KO_CLAUSE_PAUSE = /^(?:풀|하|되|보|나오|가|받|내|알|찾|만들|돌|얻|들어가|나타나|드러나|밝혀지|이르|깨닫)자$/u;

/**
 * 한국어 연결형 휴지: "진동수가 늘어 높은 음이 된다"를 TTS가 "늘어높은"으로 붙여 읽는다. 변화·이동을 나타내는 동사의
 * 연결형("늘어", "줄어", "높아져", "퍼져")이 낱말 하나로 떨어지고 뒤에 말이 이어지면 쉼표를 넣어 "늘어, 높은"으로 끊는다.
 * 목록의 낱말만 다루며 문장 끝 낱말(마침표 붙은 것)은 건드리지 않는다. 자막(원문)은 그대로다.
 */
const KO_LINK_PAUSE =
  /^(?:늘어|줄어|커져|작아져|높아져|낮아져|빨라져|느려져|길어져|짧아져|강해져|약해져|밝아져|어두워져|뜨거워져|차가워져|퍼져|모여|흩어져|밀려|당겨|떨어져|올라|내려|늘어나|줄어들|벌어져|좁아져|넓어져|이어져|쌓여|섞여|갈라져)$/u;

/**
 * 한국어 문장 첫머리 주제어 휴지: "둘은 같은 문제를 …"을 TTS가 "둘은같은 문제를"로 붙여 읽는다. 문장 맨 앞의 대명사·수사 +
 * 주제 조사("둘은", "셋은", "이것은"; "우리는"처럼 쉼이 이어지는 대명사는 뺐다)는 뒤에 쉼표를 넣어 "둘은, 같은 문제를"로 끊어 읽게 한다. 목록의 낱말만
 * 다루므로 "같은", "많은", "있는" 같은 관형형은 건드리지 않는다. 자막(원문)은 그대로다.
 */
const KO_TOPIC_PAUSE = /^(?:둘|셋|넷|다섯|여섯|양쪽|이것|그것|저것)(?:은|는)$/u;
const SENTENCE_END = /[.!?…。]["'”’)\]]*$/u;

/**
 * 한국어 "빛" 뒤 조사 연음: "별빛의 색"을 TTS가 "별비대 색"으로 읽는다. 표준 발음은 [별삐체]다: "빛"은 받침 ㅊ이 뒤 모음으로
 * 넘어가고("-의"는 소유격일 때 [에]로 읽는다), 별·달·햇·불·눈·노을 같은 앞말 뒤에서는 된소리가 된다(별빛 [별삗]).
 * 조사 "의/이/을/은/에"가 붙은 낱말만 소리 나는 대로 적어 TTS에 보낸다("별빛의" → "별삐체", "빛의" → "비체").
 * 자막(원문)은 그대로다.
 */
const KO_BIT = /^(.*?)(빛)(의|이|을|은|에)$/u;
const BIT_JOSA: Record<string, string> = { 의: "체", 이: "치", 을: "츨", 은: "츤", 에: "체" };
const BIT_TENSE = /(?:별|달|햇|불|눈|노을|아침|저녁|태양|햇살|새벽)$/u;
export function sayKoreanLight(core: string): string | undefined {
  const m = KO_BIT.exec(core);
  if (!m) return undefined;
  const head = m[1]!;
  // 앞말이 없거나(빛의) 앞말이 정해진 합성어일 때만 바꾼다: "자외선빛" 같은 낱말은 건드리지 않는다.
  if (head !== "" && !BIT_TENSE.test(head)) return undefined;
  return `${head}${head === "" ? "비" : "삐"}${BIT_JOSA[m[3]!]!}`;
}

/** Okunuş planının bir parçası: özgün kelimeler ve TTS'e giden karşılıkları (değişmeyen kelimede ikisi aynı). */
export interface SayGroup {
  written: string[];
  spoken: string[];
}

export interface SayPlan {
  /** TTS'e giden metin. */
  spoken: string;
  groups: SayGroup[];
  /** Okunuşu değişen terimler (günlük ve inceleme için). */
  used: Record<string, string>;
}

/**
 * Metni TTS için okunuşa çevirir. terms: yazılış → okunuş (birden çok kelimelik ad da olur: "Steve Jobs"). En uzun
 * eşleşme önce; eşleşme kelimenin tamamıdır, büyük/küçük harf duyarsız. lang "tr" ise sözlükte olmayan sayılar
 * Türkçe okunur (numbers.ts; "II. Mehmed", "1,5 milyon", "%75"); sözlük önce gelir (ad içindeki farklı okunan numara).
 */
export function sayPlan(text: string, terms: Record<string, string>, lang = ""): SayPlan {
  const tokens = text.split(/\s+/).filter(Boolean);
  const parts = tokens.map(split);
  const keys = Object.entries(terms)
    .map(([written, spoken]) => ({ parts: written.split(/\s+/).filter(Boolean).map((w) => w.toLowerCase()), written, spoken: spoken.trim() }))
    .filter((k) => k.parts.length && k.spoken)
    .sort((a, b) => b.parts.length - a.parts.length);
  const groups: SayGroup[] = [];
  const used: Record<string, string> = {};
  for (let i = 0; i < tokens.length; ) {
    const hit = keys.find((k) =>
      k.parts.every((part, j) => {
        const tok = tokens[i + j];
        if (tok === undefined) return false;
        const { lead, core, tail } = split(tok);
        // Çok kelimelik adın iç kelimelerinde ek ya da noktalama olmaz.
        const inner = j > 0 && lead !== "";
        const open = j < k.parts.length - 1 && tail !== "";
        return !inner && !open && core.toLowerCase() === part;
      }),
    );
    if (!hit) {
      const ratio = lang === "ko" ? sayKoreanRatio(tokens, i) : undefined;
      if (ratio) {
        groups.push({ written: [tokens[i]!], spoken: [ratio] });
        i++;
        continue;
      }
      const counter = lang === "ko" ? sayKoreanCounter(tokens[i]!.replace(/^["'“‘«(\[]+/, "")) : undefined;
      if (counter) {
        const lead = /^["'“‘«(\[]*/.exec(tokens[i]!)![0];
        groups.push({ written: [tokens[i]!], spoken: [lead + counter] });
        i++;
        continue;
      }
      const light = lang === "ko" ? sayKoreanLight(parts[i]!.core) : undefined;
      if (light) {
        groups.push({ written: [tokens[i]!], spoken: [`${parts[i]!.lead}${light}${parts[i]!.tail}`] });
        i++;
        continue;
      }
      const boundary =
        lang === "ko" &&
        parts[i]!.tail === "" &&
        (KO_BOUNDARY.some((b) => parts[i]!.core === b.word && b.next.test(tokens[i + 1] ?? "")) ||
          (KO_CLAUSE_PAUSE.test(parts[i]!.core) && tokens[i + 1] !== undefined) ||
          (KO_LINK_PAUSE.test(parts[i]!.core) && tokens[i + 1] !== undefined) ||
          (KO_TOPIC_PAUSE.test(parts[i]!.core) && tokens[i + 1] !== undefined && (i === 0 || SENTENCE_END.test(tokens[i - 1]!))));
      if (boundary) {
        groups.push({ written: [tokens[i]!], spoken: [`${parts[i]!.lead}${parts[i]!.core},`] });
        i++;
        continue;
      }
      const num = lang === "tr" ? (sayNumber(parts, i) ?? sayAbbreviation(parts, i)) : undefined;
      if (num) {
        groups.push({ written: tokens.slice(i, i + num.take), spoken: num.spoken.split(/\s+/) });
        i += num.take;
        continue;
      }
      groups.push({ written: [tokens[i]!], spoken: [tokens[i]!] });
      i++;
      continue;
    }
    const written = tokens.slice(i, i + hit.parts.length);
    const first = split(written[0]!);
    const last = split(written.at(-1)!);
    // Açılımla okunan kısaltmada ek yeniden kurulur ("ABD'ye" → "Amerika Birleşik Devletleri'ne"; numbers.ts).
    const expanded = lang === "tr" && /^\p{Lu}{2,6}$/u.test(first.core) && /\s/.test(hit.spoken);
    const tail = expanded ? last.tail.replace(/^(['’])(\p{L}+)/u, (_all, mark: string, suffix: string) => mark + attachSuffix(hit.spoken, suffix)) : last.tail;
    const spoken = `${first.lead}${hit.spoken}${tail}`.split(/\s+/);
    groups.push({ written, spoken });
    used[hit.written] = hit.spoken;
    i += hit.parts.length;
  }
  return { spoken: groups.flatMap((g) => g.spoken).join(" "), groups, used };
}

/**
 * Okunuş metninin kelime zamanlarından özgün kelimelerin zamanları. Sağlayıcının kelimeleri okunuş metnini harf harf
 * kapsar; kelime sınırları farklı olsa bile (sağlayıcı noktalamayı ayırabilir) her parçanın zamanı harf konumundan
 * bulunur. Değişen kelimeye okunuşu `say` olarak eklenir (ağız şekilleri onu izler). Okunuşu birden çok kelimeye
 * bölünen tek terim ("C++" → "si pılas pılas") tek kelime olur; kelime sayısı eşit çok kelimelik ad kelime kelime eşleşir.
 */
export function restoreWords(words: readonly WordTiming[], plan: SayPlan): WordTiming[] {
  if (!words.length) return [];
  const size = (s: string) => s.replace(/\s+/g, "").length;
  const ends: number[] = [];
  words.reduce((n, w, i) => (ends[i] = n + Math.max(1, size(w.text))), 0);
  const total = ends.at(-1)!;
  const spokenTotal = Math.max(1, size(plan.spoken));
  // Okunuş metnindeki harf konumundan zaman: başlangıç için konumu içeren kelime, bitiş için konumda biten kelime.
  const at = (c: number, end: boolean): number => {
    const x = (c / spokenTotal) * total;
    // Konumdan önce biten kelime sayısı = konumu içeren kelime (sondaki kayan nokta taşması son kelimede kalır).
    const i = Math.min(words.length - 1, ends.filter((e) => (end ? x > e : x >= e)).length);
    const w = words[i]!;
    const from = i ? ends[i - 1]! : 0;
    // Her kelime en az bir harf sayılır: payda sıfır olmaz.
    const k = Math.min(1, Math.max(0, (x - from) / (ends[i]! - from)));
    return Math.round(w.startMs + k * (w.endMs - w.startMs));
  };
  const out: WordTiming[] = [];
  let pos = 0;
  for (const g of plan.groups) {
    const spans = g.spoken.map((s) => {
      const span = { a: pos, b: pos + size(s) };
      pos = span.b;
      return span;
    });
    const changed = g.spoken.join(" ") !== g.written.join(" ");
    if (g.written.length === g.spoken.length) {
      g.written.forEach((w, n) => out.push({ text: w, startMs: at(spans[n]!.a, false), endMs: at(spans[n]!.b, true), ...(changed ? { say: g.spoken[n]! } : {}) }));
    } else {
      out.push({ text: g.written.join(" "), startMs: at(spans[0]!.a, false), endMs: at(spans.at(-1)!.b, true), say: g.spoken.join(" ") });
    }
  }
  return out;
}
