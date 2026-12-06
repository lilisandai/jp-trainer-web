import { conjugate } from "./conjugator.js";

const DAY_MS = 24 * 60 * 60 * 1000;
export const RECENT_COOLDOWN_DAYS = 7;

export function buildRecentHistory(reviews = []) {
  const history = { byCategory: new Map(), byItem: new Map(), byParticleSlot: new Map() };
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
};
const ADJECTIVE_FORMS = ["desu", "plain", "ta", "nai", "nakatta", "te"];
export const FORM_LABELS = {
  dict: "原形", masu_stem: "ます词干", masu: "ます形", masu_negative: "ます否定", masu_past: "ます过去",
  masu_past_negative: "ます过去否定", te: "て形", ta: "过去形", nai: "ない形",
  nakatta: "なかった形", potential: "可能形", passive: "被动形", causative: "使役形",
  causative_passive: "使役被动形", conditional_ba: "ば形", volitional: "意向形",
  te_oku: "〜ておく", te_shimau: "〜てしまう", te_miru: "〜てみる",
  hajimeru: "〜始める", owaru: "〜終わる", tsuzukeru: "〜続ける", desu: "です形", plain: "普通体",
  imperative: "命令形", prohibitive: "禁止形", honorific: "尊敬语", humble: "自谦语",
  adverbial: "副词形", attributive: "连体形", desu_negative: "礼貌否定",
  desu_past: "礼貌过去", desu_past_negative: "礼貌过去否定",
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

export function buildRapidItems(lexemes) {
  const items = [];
  for (const word of lexemes.values()) {
    const forms = verbClassBucket(word) === "adj" ? ADJECTIVE_FORMS : VERB_FORMS[word.level] || [];
    const valid = new Map();
    for (const form of forms) {
      try {
        valid.set(form, conjugate(word, form).text);
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
      }
    }
    for (const [target, answer] of valid) {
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

export function makeCatalog(items, dialogues, levels, register = "all", { lexemes, rapidItems = [] } = {}) {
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

export function buildReviewQueue(catalog, cards, now = Date.now()) {
  const due = cards.filter((card) => catalog.has(card.card_key) && Date.parse(card.due_at) <= now)
    .sort((left, right) => Date.parse(left.due_at) - Date.parse(right.due_at))
    .slice(0, 12);
  const known = new Set(cards.map((card) => card.card_key));
  const candidates = [...catalog].filter(([key, [entry]]) => !known.has(key) && !entry.legacy).map(([key]) => key);
  const firstByLevel = new Map();
  for (const key of candidates) {
    const { level } = catalog.get(key)[0].item;
    if (!firstByLevel.has(level)) firstByLevel.set(level, key);
  }
  const custom = candidates.find((key) => catalog.get(key)[0].item.custom);
  const priority = custom ? [custom, ...firstByLevel.values()] : [...firstByLevel.values()];
  const fresh = [...new Set([...priority, ...candidates])].slice(0, 4);
  const queue = due.map((card) => selectVariant(catalog.get(card.card_key), card.last_item_id));
  for (const [index, key] of fresh.entries()) {
    queue.splice(Math.min(3 * index + 2, queue.length), 0, catalog.get(key)[0]);
  }
  return { queue, dueCount: due.length, newCount: fresh.length };
}

export function advanceReview(session, correct) {
  const entry = session.queue[session.cursor];
  if (!correct) session.queue.push({ ...selectVariant(session.catalog.get(entry.key), entry.item.id), retry: true });
  session.cursor += 1;
}

// Adapt SM-2 to automatically graded answers. An open lapse is counted once until the learner passes.
export function scheduleAnswer(card, review, now = Date.now()) {
  const { card_key, level, category, tag, is_correct } = review;
  const last_reviewed_at = new Date(now).toISOString();
  const earlier = card || { interval_days: 0, repetitions: 0, lapses: 0, ease_factor: 2.5 };
  if (is_correct && Date.parse(earlier.due_at) > now) {
    // Optional practice before the due date does not postpone the scheduled review.
    return { ...earlier, last_reviewed_at };
  }
  const openLapse = earlier.lapses > 0 && earlier.repetitions === 0 && earlier.interval_days === 0;
  const repetitions = is_correct ? earlier.repetitions + 1 : 0;
  const lapses = earlier.lapses + (is_correct || openLapse ? 0 : 1);
  const change = is_correct ? (openLapse ? 0 : 0.1) : (openLapse ? 0 : -0.32);
  const ease_factor = Math.max(1.3, Number((earlier.ease_factor + change).toFixed(2)));
  const interval_days = repetitions < 2 ? repetitions : repetitions === 2 ? 6
    : Math.min(36500, Math.ceil(earlier.interval_days * ease_factor));
  const due_at = new Date(now + interval_days * DAY_MS).toISOString();
  return { card_key, level, category, tag, repetitions, lapses, ease_factor, interval_days, due_at, last_reviewed_at };
}
