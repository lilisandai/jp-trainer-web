import { conjugate, isPseudoIchidan, verbTeGroup } from "./conjugator.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const RECENT_COOLDOWN_DAYS = 7;

function localDayKey(value = Date.now()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function buildRecentHistory(reviews = []) {
  const history = { byCategory: new Map(), byItem: new Map(), byParticleSlot: new Map(), todayDay: localDayKey(), todayKeys: new Set() };
  for (const review of reviews) recordRecentAnswer(history, review);
  return history;
}

function updateRecentState(state, at, sequence, submission, correct) {
  const order = at - state.latestAt || sequence - state.sequence;
  if (order > 0 || (order === 0 && (!submission || !state.submission || submission >= state.submission))) {
    state.latestAt = at;
    state.latestCorrect = correct;
    state.sequence = sequence;
    state.submission = submission;
  }
  if (correct) state.lastCorrectAt = Math.max(state.lastCorrectAt, at);
  else state.lastWrongAt = Math.max(state.lastWrongAt, at);
  return state;
}

export function recordRecentAnswer(history, review) {
  const { item_id, category, reviewed_at, device_seq, id, submission_id, is_correct } = review;
  const key = `${category}\0${item_id}`;
  const at = Date.parse(reviewed_at) || 0;
  // Legacy SQLite rows still have an id. Without a stored tie-breaker, use input order.
  const sequence = Number(device_seq || id) || 0;
  const correct = Boolean(is_correct);
  const initialState = () => ({ latestAt: -Infinity, sequence: 0, lastCorrectAt: 0, lastWrongAt: 0 });
  const scoped = history.byCategory.get(key) || initialState();
  const wasWrong = scoped.latestCorrect === false;
  history.byCategory.set(key, updateRecentState(scoped, at, sequence, submission_id, correct));
  if (category === "particle" && review.card_key) {
    const slot = `${item_id}\0${review.card_key}`;
    const state = history.byParticleSlot.get(slot) || initialState();
    history.byParticleSlot.set(slot, updateRecentState(state, at, sequence, submission_id, correct));
  }

  const item = history.byItem.get(item_id) || { ...initialState(), wrongCategories: 0 };
  item.wrongCategories += Number(scoped.latestCorrect === false) - Number(wasWrong);
  history.byItem.set(item_id, updateRecentState(item, at, sequence, submission_id, correct));
  const currentDay = localDayKey();
  if (history.todayDay !== currentDay) {
    history.todayDay = currentDay;
    history.todayKeys = new Set();
  }
  if (at > 0 && localDayKey(at) === currentDay) {
    const token = submission_id || (id != null ? `id:${id}` : `${at}:${category}:${item_id}:${sequence}`);
    history.todayKeys.add(token);
  }
}

export function todayReviewCount(history) {
  if (!history?.todayKeys || history.todayDay !== localDayKey()) return 0;
  return history.todayKeys.size;
}

export function itemFreshness(history, itemId, category, { now = Date.now(), cooldownDays = RECENT_COOLDOWN_DAYS } = {}) {
  const state = category == null ? history?.byItem.get(itemId)
    : history?.byCategory.get(`${category}\0${itemId}`);
  return recentFreshness(state, now, cooldownDays);
}

export function particleSlotFreshness(history, itemId, key, now) {
  return recentFreshness(history?.byParticleSlot.get(`${itemId}\0${key}`), now, RECENT_COOLDOWN_DAYS);
}

function recentFreshness(state, now, cooldownDays) {
  const needsRetry = Boolean(state?.wrongCategories || state?.latestCorrect === false);
  const cooled = !needsRetry && state?.latestCorrect === true && now - state.latestAt < cooldownDays * DAY_MS;
  const tier = needsRetry ? 0 : !state ? 1 : cooled ? 3 : 2;
  return { tier, needsRetry, cooled, lastPracticedAt: state?.latestAt ?? 0 };
}

const VERB_FORMS = {
  N5: ["masu", "masu_negative", "masu_past", "masu_past_negative", "te", "ta", "nai", "nakatta"],
  N4: ["potential", "passive", "causative", "causative_passive", "conditional_ba", "volitional"],
  N3: ["te_oku", "te_shimau", "te_miru", "hajimeru", "tsuzukeru"],
  N2: ["potential", "passive", "causative", "causative_passive", "conditional_ba", "volitional", "te_oku", "te_shimau"],
};
const ADJECTIVE_FORMS = ["desu", "plain", "ta", "nai", "nakatta", "te"];
const ALL_ADJECTIVE_FORMS = [...ADJECTIVE_FORMS, "desu_negative", "desu_past", "desu_past_negative",
  "conditional_ba", "adverbial", "attributive"];
export const RAPID_FORMS = {
  all: { label: "全部形态" },
  masu: { label: "ます / 否定", forms: VERB_FORMS.N5.slice(0, 4) },
  te: { label: "て / で形", forms: ["te"] },
  ta: { label: "た / だ形", forms: ["ta"] },
  te_ta: { label: "て / た混练", forms: ["te", "ta"] },
  nai: { label: "ない / なかった", forms: ["nai", "nakatta"] },
  potential: { label: "可能形", forms: ["potential"] },
  passive: { label: "被动形", forms: ["passive"] },
  causative: { label: "使役 / 使役被动", forms: ["causative", "causative_passive"] },
  conditional_ba: { label: "ば条件形", forms: ["conditional_ba"] },
  volitional: { label: "意向形", forms: ["volitional"] },
  imperative: { label: "命令 / 禁止", forms: ["imperative", "prohibitive"] },
  te_compounds: { label: "て复合", forms: ["te_oku", "te_shimau", "te_miru"] },
  aspect: { label: "始 / 续 / 完", forms: ["hajimeru", "tsuzukeru", "owaru"] },
  n4_forms: { label: "N4 进阶", forms: VERB_FORMS.N4, level: "N4" },
  n3_forms: { label: "N3 复合", forms: VERB_FORMS.N3, level: "N3" },
  adj: { label: "形容词" },
};
export const VERB_CLASS_LABELS = {
  godan: "一类（五段）", ichidan: "二类（一段）", irregular: "三类（する / くる）",
};
export const RAPID_CLASSES = {
  all: "全部词类", ...VERB_CLASS_LABELS, irregular: "三类（する/くる）",
  pseudo_ichidan: "伪二类陷阱", voiced: "浊音で/だ组", sokuon: "促音って/った组",
  i_onbin: "い音便（く/ぐ）", s_onbin: "す → して/した组",
};
// 38 verified intransitive ↔ transitive verb pairs present in verbs_adjectives.json: [intransitiveId, transitiveId].
export const TRANSITIVE_PAIRS = [
  ["v_aku", "v_akeru"], ["v_shimaru", "v_shimeru"], ["v_kieru", "v_kesu"], ["v_hajimaru", "v_hajimeru"],
  ["v_owaru", "v_oeru"], ["v_deru", "v_dasu"], ["v_ochiru", "v_otosu"], ["v_kowareru", "v_kowasu"],
  ["v_narabu", "v_naraberu"], ["v_kimaru", "v_kimeru"], ["v_mitsukaru", "v_mitsukeru"], ["v_todoku", "v_todokeru"],
  ["v_kawaru", "v_change_setting"], ["v_atsumaru", "v_atsumeru"], ["v_tomaru", "v_tomeru"], ["v_fueru", "v_fuyasu"],
  ["v_heru", "v_herasu"], ["v_agaru", "v_ageru_raise"], ["v_sagaru", "v_sageru"], ["v_noru", "v_noseru"],
  ["v_okiru", "v_okosu"], ["v_nokoru", "v_keep_long"], ["v_tsutawaru", "v_tsutaeru"], ["v_tsudzuku", "v_tsuzukeru"],
  ["v_tatsu", "v_tateru"], ["v_naoru_fix", "v_naosu"], ["v_wareru", "v_waru"], ["v_oreru", "v_oru_long"],
  ["v_yakeru", "v_yaku"], ["v_ugoku", "v_ugokasu"], ["v_mawaru", "v_mawasu"], ["v_kawaku", "v_kawakasu"],
  ["v_nureru", "v_nurasu"], ["v_yogoreru", "v_yogosu"], ["v_waku", "v_wakasu"], ["v_hazureru", "v_hazusu"],
  ["v_susumu", "v_susumeru"], ["v_tsuku_attach", "v_tsukeru"],
  ["v_hieru", "v_hiyasu"], ["v_atatamaru", "v_atatameru"], ["v_modoru", "v_modosu"],
  ["v_taoreru", "v_taosu"], ["v_nagareru", "v_nagasu"], ["v_tasukaru", "v_tasukeru"],
];
const TRANSITIVE_PAIR_INDEX = new Map(
  TRANSITIVE_PAIRS.flatMap(([intr, tr]) => [
    [intr, { role: "自动词", partnerRole: "他动词", partnerId: tr }],
    [tr, { role: "他动词", partnerRole: "自动词", partnerId: intr }],
  ]),
);
export function transitivePartner(lexemes, wordId) {
  const info = TRANSITIVE_PAIR_INDEX.get(wordId);
  if (!info) return null;
  const partner = lexemes?.get?.(info.partnerId);
  if (!partner) return null;
  return { ...info, partner };
}
export const PARTICLE_CONTEXT = {
  time: "时间", arrival: "到达点", direction: "方向", place: "动作地点",
  location: "存在地点", exists: "存在主体", subject: "主语", topic: "主题",
  object: "对象", means: "手段", start: "起点", end: "终点", list: "列举",
  companion: "同行者", relation: "修饰关系", quotation: "引用", route: "经过的路线",
  giver: "施惠者", recipient: "接收者", target: "目标", agent: "施动者",
  causee: "受使役者", helper: "帮忙的人", affected: "受影响的部位", response: "回应对象",
  addition: "也", also: "也", seat: "落座位置",
  reason: "原因", contrast: "逆接", sequence: "先后顺序", listing: "罗列理由",
  concession: "让步", purpose: "目的", result: "自然结果", basis: "依情况而异",
  perspective: "立场", role: "身份", context: "承接条件", cause: "因果",
};
const CORE_PARTICLES = new Set([
  "は", "が", "には", "に", "で", "へ", "を", "から", "まで", "までに",
  "と", "や", "など", "の", "も", "より", "だけ", "しか", "ほど", "ぐらい", "くらい", "ごろ", "さえ",
]);
const COMPOUND_POSTPOSITIONS = new Set([
  "について", "によって", "に対して", "にとって", "として", "によると",
  "を通して", "を通じて", "を中心に", "にかけて", "にわたって", "をはじめ",
  "に限り", "を基に", "の代わりに", "に比べて", "に応じて", "につれて",
  "に関して", "をめぐって", "を問わず", "に沿って", "を踏まえて", "に限らず",
  "のみならず", "にしたがって", "において", "に限って", "にしては", "としては",
  "に代わって", "をきっかけに", "抜きで", "につけて", "につき",
]);
export const PARTICLE_FOCUSES = {
  all: { label: "全部助词" },
  wa_ga: { label: "は / が", answers: ["は", "が", "には"] },
  ni_de_e: { label: "に / で / へ", answers: ["に", "で", "へ"] },
  wo: { label: "を", answers: ["を"] },
  kara_made: { label: "から / まで", answers: ["から", "まで", "までに"] },
  to_no_mo: { label: "と / や / の / も / より", answers: ["と", "や", "など", "の", "も", "より"] },
  degree_limit: { label: "程度与限定", answers: ["だけ", "しか", "ほど", "ぐらい", "くらい", "ごろ", "さえ"] },
  compound_prep: { label: "复合介词" },
  connection: { label: "接续与条件" },
};
export function matchesParticleSlot(slot, focus = "all") {
  if (!slot || focus === "all") return true;
  if (focus === "compound_prep") return COMPOUND_POSTPOSITIONS.has(slot.answer);
  if (focus === "connection") return !CORE_PARTICLES.has(slot.answer) && !COMPOUND_POSTPOSITIONS.has(slot.answer);
  return Boolean(PARTICLE_FOCUSES[focus]?.answers?.includes(slot.answer));
}
export const FORM_HINTS = {
  dict: "词典原形（简体现在）", masu_stem: "接续词干（ます前部分）", masu: "礼貌现在／将来",
  masu_negative: "礼貌否定（不做）", masu_past: "礼貌过去（做过了）",
  masu_past_negative: "礼貌过去否定（没做）", te: "连接动作／请求／正在进行",
  ta: "简体过去（做过了）", nai: "简体否定（不做）", nakatta: "简体过去否定（没做）",
  potential: "能力／可能（能做）", passive: "被动（被……）", causative: "使役（让别人做）",
  causative_passive: "使役被动（被迫做）", conditional_ba: "假设条件（如果……就）",
  volitional: "意志／提议（一起做吧）", te_oku: "提前做好准备", te_shimau: "做完了／不小心",
  te_miru: "试着做一下", hajimeru: "开始做……", owaru: "做完……", tsuzukeru: "继续做……",
  desu: "礼貌结尾", plain: "简体陈述", imperative: "直接命令", prohibitive: "直接禁止（别做）",
  honorific: "尊称对方动作", humble: "谦称己方动作", adverbial: "修饰动词（……地）",
  attributive: "修饰名词（……的）", desu_negative: "礼貌否定", desu_past: "礼貌过去",
  desu_past_negative: "礼貌过去否定",
};
export const FORM_LABELS = {
  dict: "原形", masu_stem: "ます词干", masu: "ます形", masu_negative: "ます否定", masu_past: "ます过去",
  masu_past_negative: "ます过去否定", te: "て形", ta: "过去形", nai: "ない形",
  nakatta: "なかった形", potential: "可能形", passive: "被动形", causative: "使役形",
  causative_passive: "使役被动形", conditional_ba: "ば形", volitional: "意向形",
  te_oku: "〜ておく", te_shimau: "〜てしまう", te_miru: "〜てみる",
  hajimeru: "〜始める", owaru: "〜終わる", tsuzukeru: "〜続ける", desu: "です形", plain: "普通体",
  imperative: "命令形", prohibitive: "禁止形", honorific: "尊敬语", humble: "自谦语",
  adverbial: "副词形", attributive: "连体形", desu_negative: "礼貌否定",
  desu_past: "礼貌过去", desu_past_negative: "礼貌过去否定", class: "动词分类",
};

export function verbClassBucket(word) {
  if (word.pos === "i_adj" || word.pos === "na_adj") return "adj";
  if (word.pos === "kuru" || word.pos === "suru" || word.irregular_tag || word.irregular || word.exceptions) {
    return "irregular";
  }
  return word.pos;
}

export function conjugationTag(targetForm, word) {
  return `verb_${targetForm}__${verbClassBucket(word)}`;
}

export function verbClass(word) {
  return word.pos === "kuru" || word.pos === "suru" ? "irregular" : word.pos;
}

export function classificationTag(word) {
  return `verb_class__${isPseudoIchidan(word) ? "pseudo_ichidan" : verbClass(word)}`;
}

export function matchesRapidClass(word, slice) {
  if (slice === "all" || slice === verbClass(word)) return true;
  if (slice === "pseudo_ichidan") return isPseudoIchidan(word);
  if (slice === "s_onbin") return word.pos === "godan" && word.reading.endsWith("す");
  const group = verbTeGroup(word);
  // ぐ belongs to both the voiced and the く/ぐ contrast slices.
  return group === slice || (slice === "i_onbin" && group === "voiced" && word.reading.endsWith("ぐ"));
}

export function buildClassifyItems(lexemes) {
  const categories = ["pseudo", "ichidan", "godan", "irregular"];
  const levels = new Map(["N5", "N4", "N3", "N2"].map((level) => [level, categories.map(() => [])]));
  for (const word of lexemes.values()) {
    const category = isPseudoIchidan(word) ? "pseudo" : verbClass(word);
    const bucket = levels.get(word.level)?.[categories.indexOf(category)];
    if (!bucket) continue;
    bucket.push({
      id: `classify_${word.id}`, level: word.level, classify: true, scenario: "动词分类",
      verb_slot: { base_id: word.id, target_form: "class", display_hint: "判断动词分类" },
    });
  }
  function interleave(groups) {
    const result = [];
    const length = Math.max(...groups.map((group) => group.length));
    for (let index = 0; index < length; index += 1) {
      for (const group of groups) if (group[index]) result.push(group[index]);
    }
    return result;
  }
  return interleave([...levels.values()].map(interleave));
}

export function buildRapidItems(lexemes, slice = "all") {
  const items = [];
  const focus = RAPID_FORMS[slice];
  for (const word of lexemes.values()) {
    const adjective = verbClassBucket(word) === "adj";
    const defaults = adjective ? ADJECTIVE_FORMS : VERB_FORMS[word.level] || [];
    let forms = defaults;
    if (slice === "adj") {
      if (!adjective) continue;
      forms = ALL_ADJECTIVE_FORMS;
    } else if (focus.forms) {
      if (adjective || (focus.level && word.level !== focus.level)) continue;
      forms = focus.forms;
    }
    const valid = new Map();
    const candidates = slice === "all" ? forms : new Set([...forms, ...defaults, ...VERB_FORMS.N5]);
    for (const form of candidates) {
      try {
        valid.set(form, conjugate(word, form).text);
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
      }
    }
    for (const target of forms) {
      if (!valid.has(target)) continue;
      const answer = valid.get(target);
      const seen = new Set([answer]);
      const distractors = [];
      for (const [form, text] of valid) {
        if (seen.has(text)) continue;
        seen.add(text);
        distractors.push(form);
        if (distractors.length === 3) break;
      }
      if (distractors.length !== 3) continue;
      items.push({
        id: `rapid_${word.id}_${target}`, level: word.level, rapid: true, scenario: "独立速刷",
        verb_slot: { base_id: word.id, target_form: target, display_hint: FORM_LABELS[target], distractor_forms: distractors },
      });
    }
  }
  return items;
}

export function cardKey(level, category, tag) {
  return `${level}:${category}:${tag}`;
}

export function particleTag(item, slot, index) {
  return slot?.tag || item.grammar_tags[index] || `particle_${slot?.answer}`;
}

export function practiceTag(item, category) {
  if (category === "block") return item.grammar_tags.find((tag) => tag.startsWith("syntax_")) || "syntax_block_order";
  if (category === "particle") return particleTag(item, item.particle_slots[0], 0);
  return item.grammar_tags[0];
}

export function grammarBucket(item) {
  const tags = item.grammar_tags ?? [];
  return tags.find((tag) => tag.startsWith("syntax_") && tag !== "syntax_block_order")
    || tags.find((tag) => tag !== "syntax_block_order") || "syntax_block_order";
}

export function balanceByGrammar(items, { leading = 0, shuffle } = {}) {
  const output = items.slice(0, leading);
  const groups = new Map();
  for (const item of items.slice(leading)) {
    const tag = grammarBucket(item);
    if (!groups.has(tag)) groups.set(tag, []);
    groups.get(tag).push(item);
  }
  let tags = [...groups.keys()];
  if (shuffle) {
    tags = shuffle(tags);
    for (const tag of tags) groups.set(tag, shuffle(groups.get(tag)));
  } else {
    // Give recently added core patterns a place in the first round.
    const introTags = new Set(output.map(grammarBucket));
    const newTags = tags.filter((tag) => tag.startsWith("syntax_v15_"));
    tags = tags.filter((tag) => !introTags.has(tag) && !tag.startsWith("syntax_v15_"));
    for (const [index, tag] of newTags.entries()) tags.splice(2 + index * 3, 0, tag);
    tags.push(...[...introTags].filter((tag) => groups.has(tag) && !newTags.includes(tag)));
  }
  const offsets = new Map(tags.map((tag) => [tag, 0]));
  while (tags.length) {
    const round = [...tags];
    const head = (tag) => groups.get(tag)[offsets.get(tag)];
    const scenes = new Map();
    if (shuffle) {
      for (const tag of round) {
        const { scenario } = head(tag);
        scenes.set(scenario, (scenes.get(scenario) ?? 0) + 1);
      }
    }
    while (round.length) {
      const previous = output.at(-1);
      let next = 0;
      if (shuffle) {
        const lastTag = previous && grammarBucket(previous);
        const differentTag = round.findIndex((tag) => tag !== lastTag);
        next = Math.max(0, differentTag);
        // Spend repeated scenes while there are still other scenes to put between them.
        let most = 0;
        for (const [index, tag] of round.entries()) {
          const { scenario } = head(tag);
          if (tag !== lastTag && scenario !== previous?.scenario && scenes.get(scenario) > most) {
            most = scenes.get(scenario);
            next = index;
          }
        }
      }
      const [tag] = round.splice(next, 1);
      const offset = offsets.get(tag);
      const itemsInGroup = groups.get(tag);
      const { scenario } = itemsInGroup[offset];
      if (shuffle) {
        scenes.set(scenario, scenes.get(scenario) - 1);
        if (previous?.scenario === scenario) {
          const alternative = itemsInGroup.findIndex((item, i) => i > offset && item.scenario !== scenario);
          if (alternative >= 0) {
            [itemsInGroup[offset], itemsInGroup[alternative]] = [itemsInGroup[alternative], itemsInGroup[offset]];
          }
        }
      }
      output.push(itemsInGroup[offset]);
      offsets.set(tag, offset + 1);
    }
    tags = tags.filter((tag) => offsets.get(tag) < groups.get(tag).length);
  }
  return output;
}

export function makeCatalog(items, dialogues, levels, register = "all", {
  lexemes, rapidItems = [], classifyItems = [],
} = {}) {
  const catalog = new Map();
  const eligible = (item) => levels.has(item.level) && (register === "all" || item.register === register);

  function add(item, mode, category, tag, slot, legacy = false) {
    const key = cardKey(item.level, category, tag);
    if (!catalog.has(key)) catalog.set(key, []);
    catalog.get(key).push({ key, item, mode, category, tag, slot, legacy });
  }

  function addVerb(item) {
    const { base_id, target_form } = item.verb_slot;
    const word = lexemes?.get(base_id);
    if (word) add(item, "conjugation", "conjugation", conjugationTag(target_form, word));
    if (!item.rapid) add(item, "conjugation", "conjugation", `verb_${target_form}`, undefined, true);
  }

  for (const item of items.filter(eligible)) {
    add(item, "assembly", "block", practiceTag(item, "block"));
    for (const [index, slot] of (item.particle_slots || []).entries()) {
      add(item, "particles", "particle", particleTag(item, slot, index), slot);
    }
    if (item.verb_slot) addVerb(item);
  }
  for (const item of dialogues.filter(eligible)) {
    add(item, "dialogue", "dialogue", practiceTag(item, "dialogue"));
  }
  for (const item of rapidItems) {
    if (levels.has(item.level)) addVerb(item);
  }
  for (const item of classifyItems) {
    const word = lexemes?.get(item.verb_slot.base_id);
    if (word && levels.has(item.level)) add(item, "conjugation", "conjugation", classificationTag(word));
  }
  return catalog;
}

export function selectVariant(variants, previousId) {
  const prevIndex = variants.findIndex(({ item }) => item.id === previousId);
  if (prevIndex < 0) return variants[0];
  const { item: previous } = variants[prevIndex];
  const rotated = [...variants.slice(prevIndex + 1), ...variants.slice(0, prevIndex)];
  return rotated.find(({ item }) => item.scenario !== previous.scenario && item.register !== previous.register)
    || rotated.find(({ item }) => item.scenario !== previous.scenario)
    || rotated.find(({ item }) => item.id === previous.pair_id)
    || rotated[0]
    || variants[0];
}

function interleaveByCategory(items) {
  if (items.length <= 2) return items;
  const buckets = new Map();
  for (const item of items) {
    if (!buckets.has(item.category)) buckets.set(item.category, []);
    buckets.get(item.category).push(item);
  }
  if (buckets.size <= 1) return items;
  const output = [];
  const keys = [...buckets.keys()];
  while (keys.length) {
    for (let i = 0; i < keys.length; ) {
      const group = buckets.get(keys[i]);
      output.push(group.shift());
      if (!group.length) keys.splice(i, 1);
      else i += 1;
    }
  }
  return output;
}

export function cardRetrievability(card, now = Date.now()) {
  if (!card) return 0;
  const stability = Math.max(0.5, Number(card.interval_days) || 0.5);
  const last = Date.parse(card.last_reviewed_at || "");
  if (Number.isNaN(last)) return 0.9;
  const elapsedDays = Math.max(0, (now - last) / DAY_MS);
  // FSRS power-law forgetting curve: R(t, S) = (1 + t / (9 * S))^-1, calibrated so R(S, S) = 0.90
  return Number((1 / (1 + elapsedDays / (9 * stability))).toFixed(4));
}

export function averageRetrievability(cards = [], now = Date.now()) {
  const active = cards.filter((c) => (Number(c.interval_days) || 0) > 0 && c.last_reviewed_at);
  if (!active.length) return null;
  const sum = active.reduce((acc, card) => acc + cardRetrievability(card, now), 0);
  return Math.round((sum / active.length) * 100);
}

export function buildReviewQueue(catalog, cards, now = Date.now(), { earlyReviewKeys = new Set() } = {}) {
  const isDue = (card) => Date.parse(card.due_at) <= now || earlyReviewKeys.has(card.card_key);
  const allDue = cards.filter((card) => catalog.has(card.card_key) && isDue(card))
    .sort((left, right) => {
      const lDue = Date.parse(left.due_at) <= now;
      const rDue = Date.parse(right.due_at) <= now;
      return Number(rDue) - Number(lDue) || Date.parse(left.due_at) - Date.parse(right.due_at);
    });
  // FSRS retrievability-aware anti-avalanche scheduling: when >15 cards are overdue,
  // prioritize 8 highest-retrievability salvageable due cards + 4 lowest-retrievability overdue cards.
  let dueCards;
  if (allDue.length > 15) {
    const byR = [...allDue].sort((a, b) => cardRetrievability(b, now) - cardRetrievability(a, now)
      || Date.parse(b.due_at) - Date.parse(a.due_at));
    const salvageable = byR.slice(0, 8);
    const salvageKeys = new Set(salvageable.map((c) => c.card_key));
    const oldest = allDue.filter((c) => !salvageKeys.has(c.card_key)).slice(0, 4);
    dueCards = [...salvageable, ...oldest];
  } else {
    dueCards = allDue.slice(0, 12);
  }
  const due = interleaveByCategory(dueCards);
  const known = new Set(cards.map((card) => card.card_key));
  const candidates = [...catalog].filter(([key, [entry]]) => !known.has(key) && !entry.legacy).map(([key]) => key);
  const firstByLevel = new Map();
  const firstByCategory = new Map();
  for (const key of candidates) {
    const entry = catalog.get(key)[0];
    if (!firstByLevel.has(entry.item.level)) firstByLevel.set(entry.item.level, key);
    if (!firstByCategory.has(entry.category)) firstByCategory.set(entry.category, key);
  }
  const custom = candidates.find((key) => catalog.get(key)[0].item.custom);
  const priority = custom
    ? [custom, ...firstByLevel.values(), ...firstByCategory.values()]
    : [...firstByLevel.values(), ...firstByCategory.values()];
  const fresh = [...new Set([...priority, ...candidates])].slice(0, 4);
  const queue = due.map((card) => selectVariant(catalog.get(card.card_key), card.last_item_id));
  for (const [index, key] of fresh.entries()) {
    queue.splice(Math.min(3 * index + 2, queue.length), 0, catalog.get(key)[0]);
  }
  return { queue, dueCount: due.length, newCount: fresh.length };
}

export function forecastReviews(cards = [], now = Date.now()) {
  let dueToday = 0;
  let dueTomorrow = 0;
  let dueWeek = 0;
  let mastered = 0;
  const oneDay = now + DAY_MS;
  const sevenDays = now + 7 * DAY_MS;
  for (const card of cards) {
    const due = Date.parse(card.due_at);
    if (card.repetitions >= 3 && card.interval_days >= 7) mastered += 1;
    if (Number.isNaN(due)) continue;
    if (due <= now) {
      dueToday += 1;
      dueWeek += 1;
    } else if (due <= oneDay) {
      dueTomorrow += 1;
      dueWeek += 1;
    } else if (due <= sevenDays) {
      dueWeek += 1;
    }
  }
  return { dueToday, dueTomorrow, dueWeek, mastered, total: cards.length };
}

export function findLeeches(cards = [], minLapses = 2) {
  return cards
    .filter((card) => (Number(card.lapses) || 0) >= minLapses)
    .sort((a, b) => (b.lapses - a.lapses) || (a.ease_factor - b.ease_factor) || ((Date.parse(a.due_at) || 0) - (Date.parse(b.due_at) || 0)));
}

export function summarizeRetention(reviews = [], days = 30, now = Date.now()) {
  const cutoff = now - days * DAY_MS;
  let attempts = 0;
  let correct = 0;
  for (const review of reviews) {
    const at = Date.parse(review.reviewed_at || review.created_at || "");
    if (!Number.isNaN(at) && at < cutoff) continue;
    attempts += 1;
    if (review.is_correct) correct += 1;
  }
  const accuracy = attempts ? Math.round((correct / attempts) * 100) : 0;
  return { attempts, correct, accuracy, days };
}

export function computeScaffoldLevel(card) {
  if (!card) return 0;
  const reps = Number(card.repetitions) || 0;
  const interval = Number(card.interval_days) || 0;
  if (reps >= 2 && interval >= 4) return 2;
  if (reps >= 1) return 1;
  return 0;
}

export function isHesitantAnswer(review) {
  if (!review || !review.is_correct || review.assisted) return false;
  if (review.confidence === "hesitant") return true;
  if (review.confidence === "fast") return false;
  const ms = Number(review.duration_ms);
  if (!Number.isFinite(ms) || ms <= 0) return false;
  const threshold = review.category === "dialogue" ? 35000 : 20000;
  return ms >= threshold;
}

export function formatMemoryNote(schedule, { isCorrect, assisted = false, earlyPractice = false, hesitant = false, boosted = false } = {}) {
  if (!schedule) return "";
  if (!isCorrect) return "已记入错题 · 本考点将立即回到待复习队列";
  if (earlyPractice) return "提前巩固已记录 · 保持原记忆曲线排程";
  const days = Number(schedule.interval_days) || 1;
  const reps = Number(schedule.repetitions) || 1;
  if (boosted) {
    return `已标为秒懂 · 下次复习拉长至 ${days} 天后`;
  }
  if (assisted) {
    return days <= 1
      ? "思路提示辅助答对 · 已安排明天独立巩固"
      : `思路提示辅助答对 · 已缩短至 ${days} 天后独立巩固`;
  }
  if (hesitant) {
    return days <= 1
      ? "思考偏久 · 已安排明天趁热巩固，强化条件反射"
      : `思考偏久 · 已适度缩短至 ${days} 天后巩固`;
  }
  if (days <= 1) return "记忆曲线 · 第 1 次答对，明天再次复习";
  if (days === 6) return "记忆曲线 · 连续 2 次答对，6 天后复习";
  return `记忆曲线 · 连续 ${reps} 次答对，${days} 天后复习`;
}

export function advanceReview(session, correct) {
  const entry = session.queue[session.cursor];
  if (!correct) session.queue.push({ ...selectVariant(session.catalog.get(entry.key), entry.item.id), retry: true });
  session.cursor += 1;
}

export function boostScheduleForFastRecall(card, now = Date.now()) {
  if (!card) return null;
  const currentInterval = Math.max(1, Number(card.interval_days) || 1);
  const boostedInterval = Math.min(36500, Math.max(currentInterval + 1, Math.ceil(currentInterval * 1.35)));
  const ease_factor = Math.min(3.0, Number(((Number(card.ease_factor) || 2.5) + 0.08).toFixed(2)));
  const due_at = new Date(now + boostedInterval * DAY_MS).toISOString();
  return { ...card, ease_factor, interval_days: boostedInterval, due_at };
}

// Lightweight FSRS-inspired scheduler mapped losslessly onto existing SQLite card columns:
// - interval_days = Stability S (days until Retrievability drops to 90%)
// - ease_factor (1.30–3.00) = inverse Difficulty proxy with mean reversion to eliminate SM-2 "Ease Hell"
// - Open lapses are counted once until the learner passes cleanly.
export function scheduleAnswer(card, review, now = Date.now()) {
  const { card_key, level, category, tag, is_correct, assisted = false } = review;
  const hesitant = isHesitantAnswer(review);
  const fast = Boolean(is_correct && !assisted && review.confidence === "fast");
  const last_reviewed_at = new Date(now).toISOString();
  const earlier = card || { interval_days: 0, repetitions: 0, lapses: 0, ease_factor: 2.5 };
  if (is_correct && Date.parse(earlier.due_at) > now) {
    // Optional practice before the due date does not postpone the scheduled review.
    return { ...earlier, last_reviewed_at };
  }
  const openLapse = earlier.lapses > 0 && earlier.repetitions === 0 && earlier.interval_days === 0;
  const repetitions = is_correct ? earlier.repetitions + 1 : 0;
  const lapses = earlier.lapses + (is_correct || openLapse ? 0 : 1);
  const prevEase = Math.max(1.3, Math.min(3.0, Number(earlier.ease_factor) || 2.5));
  let ease_factor;
  if (!is_correct) {
    ease_factor = openLapse ? prevEase : Math.max(1.3, Number((prevEase - 0.28).toFixed(2)));
  } else if (openLapse || assisted || hesitant) {
    // Gentle mean reversion even on cautious recovery so hard cards can climb out of Ease Hell.
    const revert = prevEase < 2.2 && !assisted ? 0.04 : 0;
    ease_factor = Math.min(3.0, Number((prevEase + revert).toFixed(2)));
  } else {
    // Mean reversion: low-ease cards recover faster when answered cleanly, high-ease cards stabilize smoothly.
    const baseGain = fast ? 0.16 : 0.1;
    const meanReversion = prevEase < 2.3 ? (2.3 - prevEase) * 0.12 : 0;
    ease_factor = Math.min(3.0, Number((prevEase + baseGain + meanReversion).toFixed(2)));
  }

  let interval_days;
  if (repetitions < 2) {
    interval_days = repetitions;
  } else if (repetitions === 2) {
    interval_days = 6;
  } else {
    // FSRS stability growth: accounts for difficulty (via ease_factor), stability saturation,
    // and desirable-difficulty bonus when recalled successfully after a lower retrievability R.
    const S = Math.max(1, Number(earlier.interval_days) || 6);
    const R = card ? cardRetrievability(card, now) : 0.9;
    const difficulty = Math.max(1, Math.min(10, 1 + (3.0 - ease_factor) * 5.2));
    const saturation = Math.pow(S, -0.12);
    const recallBonus = Math.exp(0.95 * (1 - R)) - 1; // higher reward when recalled after longer elapsed gap
    const growth = 1 + Math.max(0.25, (11 - difficulty) * 0.26 * saturation * (1 + recallBonus * 1.4));
    const rawNext = Math.ceil(S * Math.max(1.25, Math.min(3.4, growth)));
    interval_days = Math.min(36500, Math.max(S + 1, rawNext));
  }

  if (is_correct && assisted) {
    interval_days = repetitions <= 2 ? 1 : Math.max(2, Math.floor(interval_days * 0.5));
  } else if (is_correct && hesitant) {
    interval_days = repetitions <= 1 ? 1 : Math.max(2, Math.floor(interval_days * 0.65));
  } else if (fast) {
    interval_days = Math.min(36500, Math.max(interval_days + 1, Math.ceil(interval_days * 1.3)));
  }
  const due_at = new Date(now + interval_days * DAY_MS).toISOString();
  return { card_key, level, category, tag, repetitions, lapses, ease_factor, interval_days, due_at, last_reviewed_at };
}
