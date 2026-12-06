const DAY_MS = 24 * 60 * 60 * 1000;

export function cardKey(level, category, tag) {
  return `${level}:${category}:${tag}`;
}

export function particleTag(item, slot, index) {
  return slot?.tag || item.grammar_tags[index] || `particle_${slot?.answer}`;
}

export function practiceTag(item, category) {
  if (category === "block") return item.grammar_tags.find((tag) => tag.startsWith("syntax_")) || "syntax_block_order";
  if (category === "particle") return particleTag(item, item.particle_slots[0], 0);
  if (category === "conjugation") return `verb_${item.verb_slot.target_form}`;
  return item.grammar_tags[0];
}

export function makeCatalog(items, dialogues, levels, register = "all") {
  const catalog = new Map();
  const eligible = (item) => levels.has(item.level) && (register === "all" || item.register === register);

  function add(item, mode, category, tag, slot) {
    const key = cardKey(item.level, category, tag);
    if (!catalog.has(key)) catalog.set(key, []);
    catalog.get(key).push({ key, item, mode, category, tag, slot });
  }

  for (const item of items.filter(eligible)) {
    add(item, "assembly", "block", practiceTag(item, "block"));
    for (const [index, slot] of (item.particle_slots || []).entries()) {
      add(item, "particles", "particle", particleTag(item, slot, index), slot);
    }
    if (item.verb_slot) add(item, "conjugation", "conjugation", practiceTag(item, "conjugation"));
  }
  for (const item of dialogues.filter(eligible)) {
    add(item, "dialogue", "dialogue", practiceTag(item, "dialogue"));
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
  const candidates = [...catalog.keys()].filter((key) => !known.has(key));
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
