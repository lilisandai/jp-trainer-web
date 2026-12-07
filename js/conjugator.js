/** Deterministic conjugation of the metadata in verbs_adjectives.json. */

// Each row contains the あ, い, え and お endings, followed by the て/た forms.
const GODAN = {
  "う": ["わ", "い", "え", "お", "って", "った"],
  "く": ["か", "き", "け", "こ", "いて", "いた"],
  "ぐ": ["が", "ぎ", "げ", "ご", "いで", "いだ"],
  "す": ["さ", "し", "せ", "そ", "して", "した"],
  "つ": ["た", "ち", "て", "と", "って", "った"],
  "ぬ": ["な", "に", "ね", "の", "んで", "んだ"],
  "ぶ": ["ば", "び", "べ", "ぼ", "んで", "んだ"],
  "む": ["ま", "み", "め", "も", "んで", "んだ"],
  "る": ["ら", "り", "れ", "ろ", "って", "った"],
};

const MASU_ENDINGS = {
  masu: "ます",
  masu_negative: "ません",
  masu_past: "ました",
  masu_past_negative: "ませんでした",
};

const EXCEPTIONS = {
  godan: new Map([
    ["いく", "iku_te"], ["ゆく", "iku_te"],
    ["ある", "aru_nai"], ["有る", "aru_nai"], ["在る", "aru_nai"],
    ["問う", "tou_te"], ["請う", "tou_te"], ["乞う", "tou_te"],
  ]),
  i_adj: new Map([
    ["いい", "ii_adj"], ["良い", "ii_adj"], ["かっこいい", "ii_adj"], ["格好いい", "ii_adj"],
    ["カッコいい", "ii_adj"],
  ]),
};

function changeEnding(base, count, textEnding, readingEnding, instruction) {
  const text = base.text.slice(0, base.text.length - count) + textEnding;
  const reading = base.reading.slice(0, base.reading.length - count) + readingEnding;
  return { text, reading, steps: [...base.steps, `${instruction} → ${text || "∅"}`] };
}

function addEnding(base, suffix) {
  return changeEnding(base, 0, suffix, suffix, `接上「${suffix}」`);
}

function addEndings(base, endings) {
  return Object.fromEntries(
    Object.entries(endings).map(([form, suffix]) => [form, addEnding(base, suffix)]),
  );
}

function irregularTag(text, pos) {
  if (pos === "godan" && /(?:[行往逝]く|[てで][いゆ]く)$/.test(text)) return "iku_te";
  return Object.hasOwn(EXCEPTIONS, pos) ? EXCEPTIONS[pos].get(text) : undefined;
}

function verbTag(word) {
  return word.irregular_tag || irregularTag(word.dict_form, word.pos);
}

export function isPseudoIchidan(word) {
  return word.pos === "godan" && /[いきぎしじちぢにひびぴみりえけげせぜてでねへべぺめれ]る$/.test(word.reading);
}

export function verbTeGroup(word) {
  if (word.pos !== "godan") return Object.hasOwn(VERB_FORMS, word.pos) ? word.pos : undefined;
  const ending = word.reading.at(-1);
  if (verbTag(word) === "iku_te") return "sokuon";
  if ("むぶぬぐ".includes(ending)) return "voiced";
  if ("うつる".includes(ending)) return "sokuon";
  if (ending === "く") return "i_onbin";
  return word.pos;
}

function teTaStep(ending, form, suffix) {
  const label = `${form === "te" ? "て" : "た"}形`;
  const start = `一类（五段）「${ending}」`;
  if (ending === "す") return `${start}${label}变为「${suffix}」`;
  const sound = "むぶぬ".includes(ending) ? "拨音变" : "うつる".includes(ending) ? "促音变" : "い音变";
  const voice = /[でだ]$/.test(suffix) ? "浊音" : "清音";
  return `${start}${sound}，${label}用${voice}「${suffix}」`;
}

function godanForms(base, tag) {
  const ending = base.reading.at(-1);
  const row = GODAN[ending];
  if (!row || !base.text.endsWith(ending)) {
    throw new RangeError(`五段动词词尾无效：${base.text}（${base.reading}）`);
  }

  const [a, i, e, o, te, ta] = row;
  const change = (suffix, note = `把词尾「${ending}」改成「${suffix}」`) =>
    changeEnding(base, 1, suffix, suffix, note);
  const masuStem = change(i);
  const forms = {
    ...addEndings(masuStem, MASU_ENDINGS),
    conditional_ba: addEnding(change(e), "ば"),
    imperative: change(e),
    prohibitive: addEnding(base, "な"),
    volitional: addEnding(change(o), "う"),
    te: change(te, teTaStep(ending, "te", te)),
    ta: change(ta, teTaStep(ending, "ta", ta)),
  };

  if (tag === "aru_nai") {
    // The existential verb uses the suppletive negative and has no ordinary potential or voice exercise.
    return { forms: {
      ...forms,
      nai: { text: "ない", reading: "ない", steps: [`「${base.text}」的普通否定直接用「ない」`] },
      nakatta: { text: "なかった", reading: "なかった", steps: ["先用否定形「ない」", "把「い」改成「かった」 → なかった"] },
      volitional: change("ろう", "「ある」的「～う」形通常表示推测"),
    } };
  }

  Object.assign(forms, addEndings(change(a), {
    nai: "ない", nakatta: "なかった", passive: "れる", causative: "せる", causative_passive: "せられる",
  }));
  forms.potential = addEnding(change(e), "る");

  if (tag === "iku_te") {
    forms.te = change("って", `「${base.text}」是特例一类动词，て形用促音「って」（不是「いて」）`);
    forms.ta = change("った", `「${base.text}」是特例一类动词，た形用促音「った」（不是「いた」）`);
  } else if (tag === "tou_te") {
    forms.te = change("うて", "一类（五段）特例，て形保留「う」，接清音「て」");
    forms.ta = change("うた", "一类（五段）特例，た形保留「う」，接清音「た」");
  }
  return { forms, masuStem };
}

function ichidanForms(base) {
  if (!base.text.endsWith("る") || !base.reading.endsWith("る")) {
    throw new RangeError(`一段动词词尾无效：${base.text}（${base.reading}）`);
  }
  const masuStem = changeEnding(base, 1, "", "", "二类（一段）动词去掉词尾「る」");
  const forms = {
    ...addEndings(masuStem, {
      ...MASU_ENDINGS,
      te: "て", ta: "た", nai: "ない", nakatta: "なかった",
      potential: "られる", passive: "られる", volitional: "よう", conditional_ba: "れば",
      causative: "させる", causative_passive: "させられる", imperative: "ろ",
    }),
    prohibitive: addEnding(base, "な"),
  };
  return { forms, masuStem };
}

function kuruForms(base) {
  const usesKanji = base.text.endsWith("来る");
  if ((!usesKanji && !base.text.endsWith("くる")) || !base.reading.endsWith("くる")) {
    throw new RangeError(`カ变动词词尾无效：${base.text}（${base.reading}）`);
  }
  const stem = (kana) => changeEnding(base, 2, usesKanji ? "来" : kana, kana, `三类（くる）的词干在这里读「${kana}」`);
  const masuStem = stem("き");
  const forms = {
    ...addEndings(masuStem, { ...MASU_ENDINGS, te: "て", ta: "た" }),
    ...addEndings(stem("こ"), {
      nai: "ない", nakatta: "なかった", potential: "られる", passive: "られる",
      volitional: "よう", causative: "させる", causative_passive: "させられる", imperative: "い",
    }),
    conditional_ba: addEnding(stem("く"), "れば"),
    prohibitive: addEnding(base, "な"),
  };
  return { forms, masuStem };
}

function suruForms(base) {
  if (!base.text.endsWith("する") || !base.reading.endsWith("する")) {
    throw new RangeError(`サ变动词词尾无效：${base.text}（${base.reading}）`);
  }
  const stem = (kana) => changeEnding(base, 2, kana, kana, `三类（する）把「する」改成「${kana}」`);
  const masuStem = stem("し");
  const forms = {
    ...addEndings(masuStem, {
      ...MASU_ENDINGS, te: "て", ta: "た", nai: "ない", nakatta: "なかった",
      volitional: "よう", imperative: "ろ",
    }),
    ...addEndings(stem("さ"), { passive: "れる", causative: "せる", causative_passive: "せられる" }),
    potential: stem("できる"),
    conditional_ba: addEnding(stem("す"), "れば"),
    prohibitive: addEnding(base, "な"),
  };
  return { forms, masuStem };
}

function iAdjectiveForms(base, tag) {
  if (!base.text.endsWith("い") || !base.reading.endsWith("い")) {
    throw new RangeError(`い形容词词尾无效：${base.text}（${base.reading}）`);
  }
  let stem = changeEnding(base, 1, "", "", "い形容词去掉词尾「い」");
  if (tag === "ii_adj") {
    const textEnding = base.text.endsWith("いい") ? "よ" : base.text.slice(-2, -1);
    stem = changeEnding(base, 2, textEnding, "よ", "「いい／よい」活用时用「よ」作词干");
  }
  return {
    ...addEndings(stem, {
      te: "くて", nai: "くない", ta: "かった", nakatta: "くなかった",
      conditional_ba: "ければ", adverbial: "く",
      desu_negative: "くありません", desu_past: "かったです", desu_past_negative: "くありませんでした",
    }),
    desu: addEnding(base, "です"),
    attributive: { ...base, steps: ["い形容词修饰名词时保留原形"] },
  };
}

function naAdjectiveForms(base) {
  const stem = base.text.endsWith("だ") && base.reading.endsWith("だ")
    ? changeEnding(base, 1, "", "", "去掉句尾的「だ」，保留な形容词词干")
    : base;
  return addEndings(stem, {
    plain: "だ", te: "で", nai: "ではない", ta: "だった", nakatta: "ではなかった",
    conditional_ba: "であれば", adverbial: "に", attributive: "な",
    desu: "です", desu_negative: "ではありません", desu_past: "でした", desu_past_negative: "ではありませんでした",
  });
}

const VERB_FORMS = { godan: godanForms, ichidan: ichidanForms, kuru: kuruForms, suru: suruForms };

function compoundForms(masuStem, teForm) {
  return {
    ...addEndings(teForm, { te_oku: "おく", te_shimau: "しまう", te_miru: "みる" }),
    hajimeru: changeEnding(masuStem, 0, "始める", "はじめる", "接上「始める」"),
    owaru: changeEnding(masuStem, 0, "終わる", "おわる", "接上「終わる」"),
    tsuzukeru: changeEnding(masuStem, 0, "続ける", "つづける", "接上「続ける」"),
  };
}

function honorificForms(base, pos, masuStem, prefix) {
  if ((prefix !== "お" && prefix !== "ご") || pos === "kuru") return {};
  const nominal = pos === "suru";
  const stem = nominal ? changeEnding(base, 2, "", "", "三类（する）动词保留「する」前的名词") : masuStem;
  if (stem.reading.replace(/[ゃゅょ]/g, "").length < (nominal ? 1 : 2)) return {};

  const text = prefix + stem.text;
  const prefixed = { text, reading: prefix + stem.reading, steps: [...stem.steps, `加上前缀「${prefix}」 → ${text}`] };
  return addEndings(prefixed, { honorific: "になる", humble: "する" });
}

/**
 * Return the written form, hiragana reading and short Chinese feedback steps.
 * Use honorificPrefix ("お" or "ご") for the honorific/humble patterns on
 * words chosen for those patterns in the exercise. Unknown/inapplicable forms throw RangeError.
 */
export function conjugate(word, targetForm, { honorificPrefix } = {}) {
  const { dict_form: text, reading, pos } = word;
  if (typeof text !== "string" || !text || typeof reading !== "string" || !reading) {
    throw new TypeError("词条必须提供 dict_form 和 reading");
  }
  const base = { text, reading, steps: [] };
  const tag = verbTag(word);
  let forms;

  if (Object.hasOwn(VERB_FORMS, pos)) {
    const verb = VERB_FORMS[pos](base, tag);
    forms = verb.forms;
    if (verb.masuStem) {
      forms.masu_stem = verb.masuStem;
      Object.assign(forms, compoundForms(verb.masuStem, forms.te), honorificForms(base, pos, verb.masuStem, honorificPrefix));
    }
  } else if (pos === "i_adj") {
    forms = iAdjectiveForms(base, tag);
  } else if (pos === "na_adj") {
    forms = naAdjectiveForms(base);
  } else {
    throw new RangeError(`未知词性：${pos}`);
  }

  if (targetForm === "dict") return { ...base, steps: ["保留词条原形"] };
  if (Object.hasOwn(forms, targetForm)) return forms[targetForm];
  throw new RangeError(`「${text}」没有可用的 ${targetForm} 形态`);
}

function mistakenTeTa(word, past) {
  const [plain, sokuon, nasal, clear, voiced, shi] = past
    ? ["た", "った", "んだ", "いた", "いだ", "した"]
    : ["て", "って", "んで", "いて", "いで", "して"];
  const ending = word.reading.at(-1);
  if (word.pos === "ichidan") return [sokuon, nasal, clear];
  if (ending === "ぐ") return [clear, sokuon, nasal];
  if (ending === "く") return [voiced, verbTag(word) === "iku_te" ? clear : sokuon, nasal];
  if ("むぶぬ".includes(ending)) return [sokuon, clear, plain];
  if (ending === "る") return [plain, nasal, clear];
  if (ending === "す") return [sokuon, clear, nasal];
  // 問う can also be written with a 促音 in current usage.
  if (verbTag(word) === "tou_te") return [nasal, clear, voiced];
  return [nasal, clear, shi];
}

const COMPOUND_TE_ENDINGS = { te_oku: "おく", te_shimau: "しまう", te_miru: "みる" };
const COMPOUND_MISTAKES = { te_oku: "をく", te_shimau: "しもう", te_miru: "みいる" };
const ASPECT_ENDINGS = {
  hajimeru: ["始める", "はじめる"],
  tsuzukeru: ["続ける", "つづける"],
  owaru: ["終わる", "おわる"],
};
const ADVANCED_MISTAKES = {
  potential: ["る", "られる", "される"],
  passive: ["られる", "られる", "れる"],
  causative: ["せる", "させる", "せる"],
  causative_passive: ["せられる", "させられる", "せられる"],
  conditional_ba: ["ば", "れば", "えば"],
  volitional: ["う", "よう", "ろう"],
};

/** Create three rapid-practice mistakes when possible, using the same spelling as the prompt. */
export function mistakeDistractors(word, targetForm, options = {}) {
  const target = conjugate(word, targetForm, options);
  const { dict_form: text, reading, pos } = word;
  const seenText = new Set([target.text]);
  const seenReading = new Set([target.reading]);
  const mistakes = [];
  function add(written, kana) {
    if (mistakes.length === 3 || seenText.has(written) || seenReading.has(kana)) return;
    seenText.add(written);
    seenReading.add(kana);
    mistakes.push({ text: written, reading: kana });
  }
  function addSuffixes(count, suffixes) {
    for (const suffix of suffixes) add(text.slice(0, text.length - count) + suffix,
      reading.slice(0, reading.length - count) + suffix);
  }

  const ending = reading.at(-1);
  const row = pos === "godan" ? GODAN[ending] : null;
  const negative = { nai: "ない", nakatta: "なかった" }[targetForm];
  const masu = MASU_ENDINGS[targetForm];
  const compound = COMPOUND_TE_ENDINGS[targetForm];
  const aspect = ASPECT_ENDINGS[targetForm];
  if (targetForm === "te" || targetForm === "ta" || compound) {
    const past = targetForm === "ta";
    const plain = past ? "た" : "て";
    const regular = (row && verbTag(word) !== "aru_nai") || pos === "ichidan";
    const suffixes = regular ? mistakenTeTa(word, past)
      : pos === "kuru" ? [`くっ${plain}`, `こ${plain}`, `くり${plain}`]
      : pos === "suru" ? [`すっ${plain}`, `さし${plain}`, `す${plain}`] : [];
    const count = pos === "kuru" || pos === "suru" ? 2 : 1;
    if (compound && suffixes.length) {
      const te = conjugate(word, "te", options);
      addSuffixes(count, suffixes.slice(0, 2).map((suffix) => suffix + compound));
      add(te.text + COMPOUND_MISTAKES[targetForm], te.reading + COMPOUND_MISTAKES[targetForm]);
    } else {
      addSuffixes(count, suffixes);
    }
  } else if (negative || masu) {
    const suffix = negative || masu;
    let stems = [];
    if (row) {
      stems = negative
        ? [ending === "る" ? "" : ending === "う" ? "あ" : row[1], row[2], row[1], ending]
        : [ending === "る" ? "" : row[2], row[0], row[3]];
    } else if (pos === "ichidan") {
      stems = negative ? ["ら", "わ", "る"] : ["り", "れ", "る"];
    } else if (pos === "kuru" || pos === "suru") {
      stems = pos === "kuru" ? (negative ? ["き", "く", "くる"] : ["こ", "く", "くる"])
        : negative ? ["さ", "す", "する"] : ["す", "さ", "する"];
    }
    addSuffixes(pos === "kuru" || pos === "suru" ? 2 : 1, stems.map((stem) => stem + suffix));
  } else if (targetForm === "imperative") {
    if (row) addSuffixes(1, [`${row[2]}ろ`, row[1], row[3], `${row[2]}よ`]);
    else if (pos === "ichidan") addSuffixes(1, ["れ", "い", "よ", "るろ"]);
    else if (pos === "kuru") addSuffixes(2, ["きろ", "くれ", "こよ", "くろ"]);
    else if (pos === "suru") addSuffixes(2, ["すれ", "すろ", "しよ", "さい"]);
  } else if (targetForm === "prohibitive") {
    if (row) addSuffixes(1, [`${row[0]}な`, `${row[1]}な`, `${row[2]}な`]);
    else if (pos === "ichidan") addSuffixes(1, ["な", "ないな", "てな"]);
    else if (pos === "kuru") addSuffixes(2, ["こな", "きな", "こないな"]);
    else if (pos === "suru") addSuffixes(2, ["しな", "さないな", "せな"]);
  } else if (aspect) {
    const [suffixText, suffixReading] = aspect;
    const te = conjugate(word, "te", options);
    add(text + suffixText, reading + suffixReading);
    add(te.text + suffixText, te.reading + suffixReading);
    if (row) add(text.slice(0, -1) + row[0] + suffixText, reading.slice(0, -1) + row[0] + suffixReading);
    else if (pos === "ichidan") add(text.slice(0, -1) + "り" + suffixText, reading.slice(0, -1) + "り" + suffixReading);
  } else if (Object.hasOwn(ADVANCED_MISTAKES, targetForm)) {
    const [suffix, ichidanEnding, errorEnding] = ADVANCED_MISTAKES[targetForm];
    if (row) addSuffixes(1, [ichidanEnding, row[1] + suffix, row[0] + ichidanEnding, row[3] + suffix]);
    if (pos === "ichidan") {
      // A dropped ら can be a valid colloquial potential (e.g. 食べれる).
      const mistakenGodan = { potential: "り", conditional_ba: "れ", volitional: "ろ" }[targetForm] || "ら";
      addSuffixes(1, [mistakenGodan + suffix, errorEnding, `り${suffix}`, `る${ichidanEnding}`]);
    }
  }

  for (const form of [...(options.distractorForms || []), "masu", "nai", "ta", "te", "dict", "desu", "nakatta"]) {
    if (mistakes.length === 3) break;
    try {
      const candidate = conjugate(word, form, options);
      add(candidate.text, candidate.reading);
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  return mistakes;
}
