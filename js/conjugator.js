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
    te: change(te, `五段「${ending}」的て形词尾变为「${te}」`),
    ta: change(ta, `五段「${ending}」的た形词尾变为「${ta}」`),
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
    forms.te = change("って", "这个词的て形用促音「って」");
    forms.ta = change("った", "这个词的た形用促音「った」");
  } else if (tag === "tou_te") {
    forms.te = change("うて", "这个词的て形保留「う」，接「て」");
    forms.ta = change("うた", "这个词的た形保留「う」，接「た」");
  }
  return { forms, masuStem };
}

function ichidanForms(base) {
  if (!base.text.endsWith("る") || !base.reading.endsWith("る")) {
    throw new RangeError(`一段动词词尾无效：${base.text}（${base.reading}）`);
  }
  const masuStem = changeEnding(base, 1, "", "", "一段动词去掉词尾「る」");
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
  const stem = (kana) => changeEnding(base, 2, usesKanji ? "来" : kana, kana, `「くる」的词干在这里读「${kana}」`);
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
  const stem = (kana) => changeEnding(base, 2, kana, kana, `把「する」改成「${kana}」`);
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
  const stem = nominal ? changeEnding(base, 2, "", "", "サ变动词保留「する」前的名词") : masuStem;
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
  const { dict_form: text, reading, pos, irregular_tag: explicitTag } = word;
  if (typeof text !== "string" || !text || typeof reading !== "string" || !reading) {
    throw new TypeError("词条必须提供 dict_form 和 reading");
  }
  const base = { text, reading, steps: [] };
  const tag = explicitTag || irregularTag(text, pos);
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
