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
  const activeLevels = levels?.size ? levels : new Set(["N5", "N4", "N3", "N2"]);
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

export const THEME_PACKS = [
  {
    id: "travel", title: "日本自由行与餐饮",
    desc: "点餐结账、问路换乘、酒店预约、景点参观与购物退换",
    pattern: /点餐|餐|咖啡|茶|店|买|购|车站|电车|机场|酒店|旅|路|地图|美术馆|票|行李|包|伞|北海道|涩谷|餐厅|预约/,
  },
  {
    id: "work", title: "日本职场与商务沟通",
    desc: "汇报进度、会议室准备、发邮件报价、客户对接、交期变更与敬语",
    pattern: /会议|资料|报告|邮件|客户|部长|上司|公司|出差|加班|同事|前辈|后辈|合同|报价|交期|项目|方案|办公|职场|转职|研修|值班|上线|企划|发表/,
  },
  {
    id: "living", title: "租房搬家与日常生活",
    desc: "看房签约、水电网络、快递收发、垃圾分类、做饭打扫与邻里往来",
    pattern: /房|租|搬|快递|包裹|寄|邮局|家|厨房|打扫|洗|灯|窗|空调|冰箱|邻居|超市|便当|手机|充电|天气|雨|修|钥匙/,
  },
  {
    id: "health", title: "就医买药与应急求助",
    desc: "感冒发烧请假、药房问诊、身体不适、遗失物品、台风延误与警示标牌",
    pattern: /病|药|医|感冒|发烧|请假|喉|痛|伤|失|忘|丢|门禁|台风|延误|事故|停|急|警示|安全|休|困|累|睡/,
  },
  {
    id: "campus", title: "校园学习与朋友社交",
    desc: "课堂作业、考试备考、社团活动、周末邀约、兴趣爱好与聚会聊天",
    pattern: /学|课|考试|作业|老师|图书馆|留学|日语|词|汉字|电影|书|音乐|运动|周末|连休|朋友|聚会|邀|生日|旅行经历|兴趣|散步/,
  },
  {
    id: "n5_particle_core", title: "N5 格助词与造句地基",
    desc: "纯 N5 实战：に/で/へ/を/が/は/から〜まで 双空造句、基础活用与入门对话",
    levelFilter: "N5",
    pattern: /./,
  },
  {
    id: "n4_condition_voice", title: "N4 条件・因果与授受语态",
    desc: "纯 N4 实战：四大条件と/ば/たら/なら、授受、可能/被动/使役与三轮对话",
    levelFilter: "N4",
    pattern: /./,
  },
  {
    id: "n3_preposition_logic", title: "N3 复合介词与逻辑长句",
    desc: "纯 N3 实战：18 大书面复合介词、因果转折让步、四语块长句与短文完形",
    levelFilter: "N3",
    pattern: /./,
  },
  {
    id: "n2_business_news", title: "N2 商务汇报与新闻精读",
    desc: "纯 N2 实战：公文介词、会议提案、科技报道、车站公告与三轮职场对话",
    levelFilter: "N2",
    pattern: /./,
  },
];

export function buildKeigoDrillPlan({ quizzes = [], shuffle, count = 12, recentItemIds = new Set() }) {
  const mix = shuffle || ((arr) => [...arr]);
  const ordered = mix([...quizzes]).sort((a, b) =>
    Number(recentItemIds.has(a.id)) - Number(recentItemIds.has(b.id)));
  const picks = ordered.slice(0, count);
  const queue = picks.map((q) => ({
    key: cardKey(q.level, "dialogue", "keigo_practical"),
    item: {
      ...q,
      keigo: true,
      register: "formal",
      target_jp: `${q.before}${q.answer}${q.after}`,
      target_zh: q.prompt,
      grammar_tags: ["keigo_practical"],
    },
    mode: "keigo",
    category: "dialogue",
    tag: "keigo_practical",
  }));
  return queue.length ? { queue } : null;
}

export function buildCounterDrillPlan({ quizzes = [], shuffle, count = 12, recentItemIds = new Set() }) {
  const mix = shuffle || ((arr) => [...arr]);
  const ordered = mix([...quizzes]).sort((a, b) =>
    Number(recentItemIds.has(a.id)) - Number(recentItemIds.has(b.id)));
  const picks = ordered.slice(0, count);
  const queue = picks.map((q) => ({
    key: cardKey(q.level, "dialogue", "counter_reading"),
    item: {
      ...q,
      counter: true,
      register: "formal",
      target_jp: `${q.before}${q.answer.replace(/（[^）]*）/g, "")}${q.after}`,
      target_zh: q.prompt,
      grammar_tags: ["counter_reading"],
    },
    mode: "counter",
    category: "dialogue",
    tag: "counter_reading",
  }));
  return queue.length ? { queue } : null;
}

export function buildAdverbDrillPlan({ quizzes = [], shuffle, count = 12, recentItemIds = new Set() }) {
  const mix = shuffle || ((arr) => [...arr]);
  const ordered = mix([...quizzes]).sort((a, b) =>
    Number(recentItemIds.has(a.id)) - Number(recentItemIds.has(b.id)));
  const picks = ordered.slice(0, count);
  const queue = picks.map((q) => ({
    key: cardKey(q.level, "dialogue", "adverb_onomatopoeia"),
    item: {
      ...q,
      adverb: true,
      register: "formal",
      target_jp: `${q.before}${q.answer}${q.after}`,
      target_zh: q.prompt,
      grammar_tags: ["adverb_onomatopoeia"],
    },
    mode: "adverb",
    category: "dialogue",
    tag: "adverb_onomatopoeia",
  }));
  return queue.length ? { queue } : null;
}

export function buildThemePackPlan({ pack, themeId, recentItemIds = new Set(), recentHistory, shuffle, count = 12 }) {
  const theme = THEME_PACKS.find((t) => t.id === themeId);
  if (!theme) return null;
  const mix = shuffle || ((arr) => [...arr]);
  const now = new Date();
  const matchesText = (obj) => (!theme.levelFilter || obj.level === theme.levelFilter) && theme.pattern.test(
    `${obj.scenario || ""} ${obj.title || ""} ${obj.genre || ""} ${obj.target_zh || ""} ${obj.full_zh || ""}`,
  );
  const sents = mix(pack.practiceItems.filter((item) => !item.custom && matchesText(item)));
  const dlgs = mix((pack.dialogues || []).filter((d) => matchesText(d)));
  const psgs = mix((pack.passages || []).filter((p) => matchesText(p)));

  const seenPairs = new Set();
  const pickFresh = (list, cat, limit) => {
    const out = [];
    const sorted = [...list].sort((a, b) =>
      Number(recentItemIds.has(a.id)) - Number(recentItemIds.has(b.id))
      || itemFreshness(recentHistory, a.id, cat, { now }).tier
      - itemFreshness(recentHistory, b.id, cat, { now }).tier);
    for (const item of sorted) {
      if (out.length >= limit) break;
      const pKey = item.pair_id ? [item.id, item.pair_id].sort().join("|") : item.id;
      if (seenPairs.has(pKey)) continue;
      seenPairs.add(pKey);
      out.push(item);
    }
    return out;
  };

  const queue = [];
  for (const item of pickFresh(sents.filter((s) => s.particle_slots?.length), "particle", 4)) {
    const slot = item.particle_slots[0];
    const tag = slot.tag || `particle_${slot.answer}`;
    queue.push({ key: cardKey(item.level, "particle", tag), item, slot, mode: "particles", category: "particle", tag });
  }
  for (const item of pickFresh(sents.filter((s) => s.verb_slot), "conjugation", 3)) {
    const tag = `verb_${item.verb_slot.target_form}`;
    queue.push({ key: cardKey(item.level, "conjugation", tag), item, mode: "conjugation", category: "conjugation", tag });
  }
  for (const item of pickFresh(sents, "block", 2)) {
    const tag = item.grammar_tags?.[0] || "syntax_block_order";
    queue.push({ key: cardKey(item.level, "block", tag), item, mode: "assembly", category: "block", tag });
  }
  for (const dlg of pickFresh(dlgs, "dialogue", 2)) {
    const tag = dlg.grammar_tags?.[0] || "dialogue_scene";
    queue.push({ key: cardKey(dlg.level, "dialogue", tag), item: dlg, mode: "dialogue", category: "dialogue", tag });
  }
  for (const psg of pickFresh(psgs, "passage", 1)) {
    const tag = `passage_${psg.id}`;
    queue.push({ key: cardKey(psg.level, "passage", tag), item: psg, mode: "passage", category: "passage", tag });
  }
  return queue.length ? { queue: queue.slice(0, count), theme } : null;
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
