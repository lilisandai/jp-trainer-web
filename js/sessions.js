/**
 * Pure session queue builders for Daily Smart Lesson, Mock Exam,
 * Register Swap, and Session Shadowing Capsules.
 */

import { CURRICULUM_STAGES } from "./curriculum.js";
import { grammarStatus, randomGrammarQueue, relatedGrammar } from "./grammar.js";
import { buildStarPuzzle } from "./modes/jlpt_star.js";
import {
  balanceByGrammar, buildReviewQueue, cardKey, findLeeches,
  itemFreshness, makeCatalog, practiceTag, selectVariant,
} from "./srs.js";

export function interleavePacks(packs) {
  const items = [];
  const length = Math.max(0, ...packs.map((unit) => unit.length));
  for (let i = 0; i < length; i += 1) {
    for (const unit of packs) {
      if (i < unit.length) items.push(unit[i]);
    }
  }
  return items;
}

export function buildRegisterSwapPlan({ pack, levels, register, recentItemIds, recentHistory, shuffle, now = Date.now() }) {
  const candidates = pack.practiceItems.filter((item) => levels.has(item.level)
    && (register === "all" || item.register === register)
    && item.pair_id && pack.byId.has(item.pair_id));
  if (!candidates.length) return null;
  const balanced = balanceByGrammar(candidates, { shuffle });
  const scored = balanced.map((item, pos) => ({
    item, pos, recent: recentItemIds.has(item.id),
    ...itemFreshness(recentHistory, item.id, "block", { now }),
  }));
  scored.sort((a, b) => Number(a.recent) - Number(b.recent) || a.tier - b.tier || a.pos - b.pos);
  const chosen = [];
  const seenPairs = new Set();
  let wantRegister = register === "all" ? "casual" : register;
  while (chosen.length < 8) {
    const pick = scored.find(({ item }) => !seenPairs.has(item.id) && !seenPairs.has(item.pair_id)
      && item.register === wantRegister)
      || scored.find(({ item }) => !seenPairs.has(item.id) && !seenPairs.has(item.pair_id));
    if (!pick) break;
    chosen.push(pick.item);
    seenPairs.add(pick.item.id);
    seenPairs.add(pick.item.pair_id);
    if (register === "all") wantRegister = wantRegister === "casual" ? "formal" : "casual";
  }
  const catalog = makeCatalog(chosen, [], levels, "all", { lexemes: pack.lexemes });
  const queue = chosen.map((item) => {
    const tag = practiceTag(item, "block");
    const key = cardKey(item.level, "block", tag);
    return catalog.get(key)?.find((entry) => entry.item.id === item.id);
  }).filter(Boolean);
  return queue.length ? { queue, catalog } : null;
}

export function buildMockExamPlan({ catalog, recentItemIds, recentHistory, now = Date.now() }) {
  const byCat = { block: [], particle: [], conjugation: [], dialogue: [] };
  for (const entries of catalog.values()) {
    for (const entry of entries) {
      if (entry.legacy || !byCat[entry.category]) continue;
      byCat[entry.category].push({
        entry,
        recent: recentItemIds.has(entry.item.id),
        ...itemFreshness(recentHistory, entry.item.id, entry.category, { now }),
        tie: Math.random(),
      });
    }
  }
  const usedIds = new Set();
  const picksByCat = [];
  for (const cat of ["block", "particle", "conjugation", "dialogue"]) {
    const pool = byCat[cat].sort((a, b) => Number(a.recent) - Number(b.recent)
      || a.tier - b.tier || a.lastPracticedAt - b.lastPracticedAt || a.tie - b.tie);
    const chosen = [];
    for (const cand of pool) {
      if (usedIds.has(cand.entry.item.id)) continue;
      usedIds.add(cand.entry.item.id);
      chosen.push(cand.entry);
      if (chosen.length === 3) break;
    }
    picksByCat.push(chosen);
  }
  const queue = interleavePacks(picksByCat);
  return queue.length ? { queue, catalog } : null;
}

export function buildStarDrillPlan({ pack, levels, recentItemIds = new Set(), recentHistory, count = 10, now = Date.now() }) {
  const candidates = [];
  for (const item of pack.practiceItems || []) {
    if (!levels.has(item.level)) continue;
    const starPuzzle = buildStarPuzzle(item);
    if (!starPuzzle) continue;
    const tag = practiceTag(item, "block");
    const key = cardKey(item.level, "block", tag);
    candidates.push({
      entry: { key, item: { ...item, starPuzzle }, mode: "jlpt_star", category: "block", tag },
      recent: recentItemIds.has(item.id),
      ...itemFreshness(recentHistory, item.id, "block", { now }),
      tie: Math.random(),
    });
  }
  candidates.sort((a, b) => Number(a.recent) - Number(b.recent) || a.tier - b.tier || a.lastPracticedAt - b.lastPracticedAt || a.tie - b.tie);
  const queue = [];
  const seen = new Set();
  for (const cand of candidates) {
    if (seen.has(cand.entry.item.id)) continue;
    seen.add(cand.entry.item.id);
    queue.push(cand.entry);
    if (queue.length >= count) break;
  }
  return queue.length ? { queue, catalog: null } : null;
}

export function buildJlptFullExamPlan({ pack, levels, catalog, recentItemIds = new Set(), recentHistory, now = Date.now() }) {
  // 14-question JLPT 5-dimension full mock exam:
  // 3 particle + 3 conjugation + 3 JLPT ★ star-order + 3 dialogue + 2 contextual passages
  const byCat = { particle: [], conjugation: [], dialogue: [] };
  for (const entries of catalog.values()) {
    for (const entry of entries) {
      if (entry.legacy || !byCat[entry.category] || entry.item.classify) continue;
      byCat[entry.category].push({
        entry,
        recent: recentItemIds.has(entry.item.id),
        ...itemFreshness(recentHistory, entry.item.id, entry.category, { now }),
        tie: Math.random(),
      });
    }
  }
  const usedIds = new Set();
  const picks = [];
  for (const cat of ["particle", "conjugation", "dialogue"]) {
    const pool = byCat[cat].sort((a, b) => Number(a.recent) - Number(b.recent)
      || a.tier - b.tier || a.lastPracticedAt - b.lastPracticedAt || a.tie - b.tie);
    const chosen = [];
    for (const cand of pool) {
      if (usedIds.has(cand.entry.item.id)) continue;
      usedIds.add(cand.entry.item.id);
      chosen.push(cand.entry);
      if (chosen.length === 3) break;
    }
    picks.push(chosen);
  }
  const starPlan = buildStarDrillPlan({ pack, levels, recentItemIds: new Set([...recentItemIds, ...usedIds]), recentHistory, count: 3, now });
  if (starPlan?.queue?.length) {
    for (const e of starPlan.queue) usedIds.add(e.item.id);
    picks.push(starPlan.queue);
  }
  const passagePool = (pack.passages || [])
    .filter((p) => levels.has(p.level) && !usedIds.has(p.id))
    .map((p) => ({ p, recent: recentItemIds.has(p.id), ...itemFreshness(recentHistory, p.id, "passage", { now }), tie: Math.random() }))
    .sort((a, b) => Number(a.recent) - Number(b.recent) || a.tier - b.tier || a.lastPracticedAt - b.lastPracticedAt || a.tie - b.tie);
  const passageEntries = passagePool.slice(0, 2).map(({ p }) => {
    const key = cardKey(p.level, "passage", `passage_${p.id}`);
    return { key, item: p, mode: "passage", category: "passage", tag: `passage_${p.id}` };
  });
  const mainQueue = interleavePacks(picks);
  const queue = [...mainQueue, ...passageEntries];
  return queue.length ? { queue, catalog } : null;
}

export function buildDailyLessonPlan({
  pack, activeLevels, register, existingCards, cardsMap, catalog, fullCat,
  recentHistory, earlyReviewKeys, now = Date.now(),
}) {
  const queue = [];
  const seenItems = new Set();
  const seenKeys = new Set();

  function pushEntry(entry, phaseLabel) {
    if (!entry || seenItems.has(entry.item.id)) return false;
    seenItems.add(entry.item.id);
    seenKeys.add(entry.key);
    queue.push({ ...entry, lessonPhase: phaseLabel });
    return true;
  }

  // Phase 1: Warm-up rescue (up to 2 leeches or unfixed recent mistakes)
  let rescueCount = 0;
  for (const leech of findLeeches(existingCards, 2)) {
    if (rescueCount >= 2) break;
    const variants = catalog.get(leech.card_key) || fullCat.get(leech.card_key);
    if (!variants?.length) continue;
    if (pushEntry(selectVariant(variants, leech.last_item_id), "① 热身急救")) rescueCount += 1;
  }
  if (rescueCount < 2) {
    for (const [, variants] of catalog) {
      if (rescueCount >= 2) break;
      const retryCandidate = variants.find((v) => !v.legacy && itemFreshness(recentHistory, v.item.id, v.category, { now }).needsRetry);
      if (retryCandidate && pushEntry(retryCandidate, "① 热身急救")) rescueCount += 1;
    }
  }

  // Phase 2: Due SRS reinforcement (up to 5 retrievability-ordered due items)
  const duePrepared = buildReviewQueue(catalog, existingCards, now, { earlyReviewKeys });
  let duePicked = 0;
  for (const entry of duePrepared.queue) {
    if (duePicked >= 5) break;
    if (seenKeys.has(entry.key)) continue;
    if (pushEntry(entry, "② 记忆巩固")) duePicked += 1;
  }

  // Phase 3: Cross-mode weak-grammar reinforcement (up to 2 variants from different modes)
  const weakGrammarCards = [];
  const weakGrammarSeen = new Set();
  for (const item of pack.practiceItems) {
    if (!activeLevels.has(item.level)) continue;
    const fresh = itemFreshness(recentHistory, item.id, null, { now });
    if (!fresh.needsRetry) continue;
    for (const gCard of relatedGrammar(pack.grammarLinks, item, "particle", { limit: 2 })) {
      if (weakGrammarSeen.has(gCard.id)) continue;
      weakGrammarSeen.add(gCard.id);
      weakGrammarCards.push(gCard.id);
    }
  }
  const linkMap = new Map(pack.grammarLinks.map((entry) => [entry.card.id, entry]));
  let crossPicked = 0;
  for (const cardId of weakGrammarCards) {
    if (crossPicked >= 2) break;
    const link = linkMap.get(cardId);
    if (!link) continue;
    const picks = randomGrammarQueue([link], cardsMap, { count: 2, register, recentItemIds: seenItems, history: recentHistory });
    for (const entry of picks) {
      if (crossPicked >= 2) break;
      if (pushEntry(entry, "③ 弱点跨题型巩固")) crossPicked += 1;
    }
  }

  // Phase 4: Next unmastered stage from 15-stage curriculum + 1 contextual passage when available
  const targetTotal = 11;
  const stagePool = CURRICULUM_STAGES.filter((s) => activeLevels.has(s.level));
  const orderedStages = stagePool.length ? stagePool : CURRICULUM_STAGES;
  const unmasteredLinks = [];
  for (const stage of orderedStages) {
    for (const cardId of stage.cards) {
      const link = linkMap.get(cardId);
      if (!link) continue;
      if (grammarStatus(link.mastery, cardsMap) !== "已掌握") unmasteredLinks.push(link);
    }
    if (unmasteredLinks.length >= 4) break;
  }
  const pathLinks = unmasteredLinks.length
    ? unmasteredLinks.slice(0, 4)
    : pack.grammarLinks.filter(({ card }) => activeLevels.has(card.level)).slice(0, 4);
  const needed = Math.max(3, targetTotal - queue.length - 1);
  const pathPicks = randomGrammarQueue(pathLinks, cardsMap, {
    count: needed + 2, register, recentItemIds: seenItems, history: recentHistory,
  });
  for (const entry of pathPicks) {
    if (queue.length >= targetTotal - 1) break;
    pushEntry(entry, "④ 路线推新");
  }

  // Bonus finale: 1 contextual micro-passage or spoken contraction from active levels
  const passagePool = (pack.passages || []).filter((p) => activeLevels.has(p.level)
    && (register === "all" || p.register === register) && !seenItems.has(p.id));
  if (passagePool.length && queue.length < targetTotal) {
    passagePool.sort((a, b) => itemFreshness(recentHistory, a.id, "passage", { now }).tier
      - itemFreshness(recentHistory, b.id, "passage", { now }).tier);
    const chosenP = passagePool[0];
    const key = cardKey(chosenP.level, "passage", `passage_${chosenP.id}`);
    pushEntry({ key, item: chosenP, mode: "passage", category: "passage", tag: `passage_${chosenP.id}` }, "⑤ 语篇实战");
  }

  return queue.length ? { queue, catalog } : null;
}

export function buildListeningDrillPlan({ pack, levels, recentItemIds = new Set(), recentHistory, shuffle, count = 10 }) {
  const mix = shuffle || ((arr) => [...arr]);
  const now = new Date();
  const activeLevels = levels?.size ? levels : new Set(["N5", "N4", "N3"]);
  const pool = pack.practiceItems.filter((item) => activeLevels.has(item.level)
    && item.target_jp && item.target_zh && !item.custom);
  if (pool.length < 4) return null;
  const seenPairs = new Set();
  const unique = [];
  for (const item of mix(pool)) {
    const pKey = item.pair_id || item.id;
    if (seenPairs.has(pKey)) continue;
    seenPairs.add(pKey);
    unique.push(item);
  }
  unique.sort((a, b) => {
    const aRep = recentItemIds.has(a.id) ? 1 : 0;
    const bRep = recentItemIds.has(b.id) ? 1 : 0;
    if (aRep !== bRep) return aRep - bRep;
    return itemFreshness(recentHistory, a.id, "dialogue", { now }).tier
      - itemFreshness(recentHistory, b.id, "dialogue", { now }).tier;
  });
  const picks = unique.slice(0, count);
  const queue = picks.map((item) => {
    const sameLevel = pool.filter((cand) => cand.level === item.level
      && cand.target_zh !== item.target_zh && cand.pair_id !== item.pair_id);
    const distractors = [];
    const seenZh = new Set([item.target_zh]);
    for (const cand of mix(sameLevel.length >= 6 ? sameLevel : pool)) {
      if (seenZh.has(cand.target_zh)) continue;
      seenZh.add(cand.target_zh);
      distractors.push({ zh: cand.target_zh });
      if (distractors.length >= 3) break;
    }
    const listenChoices = mix([{ zh: item.target_zh }, ...distractors]);
    const tag = item.grammar_tags?.[0] || "listening";
    const key = cardKey(item.level, "dialogue", tag);
    return {
      key,
      item: { ...item, listen_choices: listenChoices, listening: true },
      mode: "listening",
      category: "dialogue",
      tag,
    };
  });
  return queue.length ? { queue } : null;
}

export function buildSessionShadowingTracks(session, pack) {
  const wrongIds = new Set((session.stats?.wrongEntries || []).map(({ entry }) => entry?.item?.id).filter(Boolean));
  const seen = new Set();
  const wrongTracks = [];
  const otherTracks = [];
  for (const { item } of session.queue) {
    if (!item?.target_jp || item.rounds || seen.has(item.id)) continue;
    seen.add(item.id);
    const pair = item.pair_id ? pack.byId.get(item.pair_id) : null;
    const enriched = { ...item, pairText: pair?.target_jp || "" };
    if (wrongIds.has(item.id)) wrongTracks.push(enriched);
    else otherTracks.push(enriched);
  }
  const tracks = [...wrongTracks, ...otherTracks];
  const label = wrongTracks.length ? "本轮错题与句子胶囊" : "本轮句子胶囊";
  return { tracks, label };
}
