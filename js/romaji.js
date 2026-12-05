/** Convert common romaji spellings to hiragana for the conjugation input. */

const KANA = new Map(Object.entries({
  a: "あ", i: "い", u: "う", e: "え", o: "お",
  ka: "か", ki: "き", ku: "く", ke: "け", ko: "こ",
  sa: "さ", si: "し", su: "す", se: "せ", so: "そ", shi: "し",
  ta: "た", ti: "ち", tu: "つ", te: "て", to: "と", chi: "ち", tsu: "つ",
  na: "な", ni: "に", nu: "ぬ", ne: "ね", no: "の",
  ha: "は", hi: "ひ", hu: "ふ", he: "へ", ho: "ほ", fu: "ふ",
  ma: "ま", mi: "み", mu: "む", me: "め", mo: "も",
  ya: "や", yu: "ゆ", yo: "よ",
  ra: "ら", ri: "り", ru: "る", re: "れ", ro: "ろ",
  wa: "わ", wi: "うぃ", we: "うぇ", wo: "を",
  ga: "が", gi: "ぎ", gu: "ぐ", ge: "げ", go: "ご",
  za: "ざ", zi: "じ", zu: "ず", ze: "ぜ", zo: "ぞ", ji: "じ",
  da: "だ", di: "ぢ", du: "づ", de: "で", do: "ど", dji: "ぢ", dzu: "づ",
  ba: "ば", bi: "び", bu: "ぶ", be: "べ", bo: "ぼ",
  pa: "ぱ", pi: "ぴ", pu: "ぷ", pe: "ぺ", po: "ぽ",
  she: "しぇ", je: "じぇ", che: "ちぇ",
  fa: "ふぁ", fi: "ふぃ", fe: "ふぇ", fo: "ふぉ",
  tsa: "つぁ", tsi: "つぃ", tse: "つぇ", tso: "つぉ",
  thi: "てぃ", thu: "てゅ", dhi: "でぃ", dhu: "でゅ", twu: "とぅ", dwu: "どぅ",
  va: "ゔぁ", vi: "ゔぃ", vu: "ゔ", ve: "ゔぇ", vo: "ゔぉ",
}));

const YOON = {
  ky: "き", gy: "ぎ", sh: "し", sy: "し", zy: "じ", j: "じ", jy: "じ",
  ch: "ち", cy: "ち", ty: "ち", dy: "ぢ", ny: "に", hy: "ひ", by: "び", py: "ぴ",
  my: "み", ry: "り", fy: "ふ", vy: "ゔ",
};
for (const [prefix, kana] of Object.entries(YOON)) {
  KANA.set(`${prefix}a`, `${kana}ゃ`);
  KANA.set(`${prefix}u`, `${kana}ゅ`);
  KANA.set(`${prefix}o`, `${kana}ょ`);
}

const SMALL_KANA = { a: "ぁ", i: "ぃ", u: "ぅ", e: "ぇ", o: "ぉ", ya: "ゃ", yu: "ゅ", yo: "ょ", wa: "ゎ", tu: "っ", tsu: "っ" };
for (const [romaji, kana] of Object.entries(SMALL_KANA)) {
  KANA.set(`x${romaji}`, kana);
  KANA.set(`l${romaji}`, kana);
}

function kanaKeyAt(input, index) {
  for (let length = Math.min(4, input.length - index); length > 0; length -= 1) {
    const key = input.slice(index, index + length);
    if (KANA.has(key)) return key;
  }
  return "";
}

/**
 * Keep incomplete input visible. With finalize: false, a trailing "n" stays
 * pending so the next keystroke can still turn it into e.g. "na" or "nya".
 */
export function romajiToHiragana(input, { finalize = true } = {}) {
  const source = input.normalize("NFC")
    .replace(/[Ａ-Ｚａ-ｚ＇]/g, (character) => character.normalize("NFKC"))
    .replace(/[‘’]/g, "'");
  const normalized = source.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  let result = "";

  for (let index = 0; index < normalized.length;) {
    const current = normalized[index];
    const next = normalized[index + 1] || "";

    if (current === "n") {
      if (next === "'" || (next === "n" && !/^[aiueoy]$/.test(normalized[index + 2] || ""))) {
        result += "ん";
        index += 2;
        continue;
      }
      if ((next && !/^[aiueoy]$/.test(next)) || (!next && finalize)) {
        result += "ん";
        index += 1;
        continue;
      }
    }

    const key = kanaKeyAt(normalized, index);
    if (key) {
      result += KANA.get(key);
      index += key.length;
      continue;
    }

    const repeated = current === next && /^[bcdfghjklmpqrstvwxyz]$/.test(current);
    const tch = current === "t" && normalized.startsWith("ch", index + 1);
    if ((repeated || tch) && kanaKeyAt(normalized, index + 1)) {
      result += "っ";
    } else if (current === "-" && /[ぁ-ゖァ-ヺー]$/.test(result)) {
      result += "ー";
    } else {
      result += source[index];
    }
    index += 1;
  }
  return result;
}
