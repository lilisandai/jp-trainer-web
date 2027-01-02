import { customItemFromForm, playableCustomItems, suggestBlocks } from "./custom-items.js";
import { CURRICULUM_STAGES } from "./curriculum.js";
import { isPseudoIchidan } from "./conjugator.js";
import { grammarStatus } from "./grammar.js";
import { renderPitchBadge } from "./pitch.js";
import { averageRetrievability, findLeeches, forecastReviews, FORM_LABELS, matchesParticleSlot, PARTICLE_CONTEXT, PARTICLE_FOCUSES, RAPID_CLASSES, summarizeRetention, transitivePartner, VERB_CLASS_LABELS } from "./srs.js";

const LEVELS = ["N5", "N4", "N3", "N2"];
const BACKUP_TABLES = ["srs_cards", "review_logs", "custom_items", "meta"];
const BACKUP_LIMIT = 10 * 1024 * 1024;
const VERB_BUCKET_LABELS = {
  godan: RAPID_CLASSES.godan, ichidan: RAPID_CLASSES.ichidan, irregular: RAPID_CLASSES.irregular,
  pseudo_ichidan: RAPID_CLASSES.pseudo_ichidan, adj: "形容词",
};
const MISTAKE_CATEGORIES = {
  block: "语块拼装", particle: "助词卡扣", conjugation: "动词活用", dialogue: "情景对话", passage: "短文完形",
};

function weaknessLabel(row, entry) {
  if (row.category === "conjugation") {
    const [form, bucket] = row.tag.replace(/^verb_/, "").split("__");
    const label = FORM_LABELS[form] || entry?.item?.verb_slot?.display_hint || form;
    return [label, VERB_BUCKET_LABELS[bucket]].filter(Boolean).join(" · ");
  }
  if (!entry) return "旧记录中的考点";
  const context = PARTICLE_CONTEXT[row.tag.split("_").at(-1)] || entry.item?.scenario || "";
  return entry.slot?.answer ? `${entry.slot.answer} · ${context}` : context;
}

function lexemeClassLabel(word) {
  if (word.pos === "i_adj") return "い形容词";
  if (word.pos === "na_adj") return "な形容词";
  if (word.pos === "godan") return VERB_CLASS_LABELS.godan;
  if (word.pos === "ichidan") return VERB_CLASS_LABELS.ichidan;
  return VERB_CLASS_LABELS.irregular;
}

export function setupLibrary({ items, lexemes, lexemeMap, startPractice, startWordDrill, openWordTable, speakButton, japanese, el, button }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("library-dialog");
  const search = $("library-search");
  const level = $("library-level");
  const type = $("library-type");
  const textbook = $("library-textbook");
  const lexemeFilterBar = $("library-lexeme-filters");
  const lexemeFilterButtons = [...lexemeFilterBar.querySelectorAll("[data-lexeme-filter]")];
  const prev = $("library-prev");
  const next = $("library-next");
  const pageSize = 12;
  let entries = [];
  let lexemeEntries = [];
  let lexemeFilter = "all";
  let page = 0;

  function normalize(text) {
    return text.normalize("NFKC").toLowerCase();
  }

  function matchesLexemeFilter(entry) {
    if (lexemeFilter === "all") return true;
    const { item: word, pseudo, pair } = entry;
    if (lexemeFilter === "godan") return word.pos === "godan";
    if (lexemeFilter === "ichidan") return word.pos === "ichidan";
    if (lexemeFilter === "irregular") return word.pos === "suru" || word.pos === "kuru";
    if (lexemeFilter === "pseudo") return pseudo;
    if (lexemeFilter === "trans_pair") return Boolean(pair);
    if (lexemeFilter === "adj") return word.pos === "i_adj" || word.pos === "na_adj";
    return true;
  }

  function render() {
    const query = normalize(search.value.trim());
    const lexemeMode = type.value === "lexeme";
    textbook.disabled = lexemeMode;
    lexemeFilterBar.hidden = !lexemeMode;
    const source = lexemeMode ? lexemeEntries : entries;
    const matches = source.filter((entry) => {
      const { item, kind, terms } = entry;
      return (!level.value || item.level === level.value)
        && (lexemeMode ? matchesLexemeFilter(entry) : (!type.value || kind === type.value))
        && (lexemeMode || !textbook.value || item.textbook_tags?.includes(textbook.value))
        && (!query || terms.includes(query));
    });
    const pages = Math.ceil(matches.length / pageSize);
    page = Math.max(0, Math.min(page, pages - 1));
    const visible = matches.slice(page * pageSize, (page + 1) * pageSize);
    $("library-results").textContent = matches.length
      ? `符合条件 ${matches.length} ${lexemeMode ? "词" : "项"}`
      : (lexemeMode ? "当前筛选没有匹配的词条。" : "当前筛选没有匹配的题目。");
    $("library-pages").hidden = pages <= 1;
    $("library-page").textContent = `第 ${page + 1} / ${pages} 页`;
    prev.disabled = page === 0;
    next.disabled = page + 1 >= pages;

    const rows = lexemeMode
      ? visible.map(({ item: word, classLabel, pseudo, pair }) => {
        const summary = el("div");
        const meta = el("small", "lexeme-meta");
        meta.append(`${word.level} · ${classLabel}`);
        if (pseudo) meta.append(" ", el("span", "lexeme-pseudo", "伪二类"));
        if (pair) meta.append(" ", el("span", "lexeme-pair-badge", `${pair.role} ↔ ${pair.partner.dict_form}`));
        const head = el("div", "lexeme-head");
        head.append(japanese({ text: word.dict_form, ruby: word.reading }, "lexeme-word"));
        const pitchBadge = renderPitchBadge(word, el, { compact: true });
        if (pitchBadge) head.append(pitchBadge);
        if (speakButton) head.append(speakButton(() => word.dict_form, `朗读 ${word.dict_form}`, 1));
        summary.append(meta, head, el("span", "", word.meaning));
        const actions = el("div", "library-actions");
        if (openWordTable) {
          const tableBtn = button("变形表", "btn library-mode-btn");
          tableBtn.dataset.wordTable = word.id;
          tableBtn.setAttribute("aria-haspopup", "dialog");
          tableBtn.addEventListener("click", () => openWordTable(word));
          actions.append(tableBtn);
        }
        if (startWordDrill) {
          const drillBtn = button("速刷这词");
          drillBtn.dataset.wordDrill = word.id;
          drillBtn.addEventListener("click", () => {
            if (startWordDrill(word)) {
              dialog.close();
              $("leave-review").focus({ preventScroll: true });
            }
          });
          actions.append(drillBtn);
        }
        const row = el("li");
        row.append(summary, actions);
        return row;
      })
      : visible.map(({ item, kind }) => {
        const summary = el("div");
        const register = item.register === "formal" ? "正式" : "日常";
        const label = kind === "dialogue" ? "情景对话" : "情景题";
        const meta = [item.level, register, label, ...(item.textbook_tags || [])];
        summary.append(el("small", "", meta.join(" · ")), el("strong", "", item.scenario),
          el("span", "", item.target_zh || item.rounds[0].target_zh));
        const actions = el("div", "library-actions");
        const launch = (modeName, text, aria) => {
          const control = button(text, modeName ? "btn library-mode-btn" : "btn");
          if (modeName) control.dataset.libraryMode = modeName;
          control.setAttribute("aria-label", aria);
          control.addEventListener("click", () => {
            if (startPractice(item, modeName)) {
              dialog.close();
              $("leave-review").focus({ preventScroll: true });
            }
          });
          return control;
        };
        actions.append(launch("", "练这题", `练这题：${item.level} ${item.scenario}（${register}）`));
        if (kind === "sentence") {
          if (item.particle_slots?.length) {
            actions.append(launch("particles", "助词", `按助词卡扣练：${item.level} ${item.scenario}（${register}）`));
          }
          if (item.verb_slot) {
            actions.append(launch("conjugation", "活用", `按动词活用练：${item.level} ${item.scenario}（${register}）`));
          }
        }
        const row = el("li");
        row.append(summary, actions);
        return row;
      });
    $("library-list").replaceChildren(...rows);
  }

  function itemReadings(item) {
    const out = [];
    for (const block of item.blocks || []) {
      if (block.ruby) out.push(block.ruby);
      for (const part of block.parts || []) {
        if (part.ruby) out.push(part.ruby);
      }
    }
    if (item.dialogue_prompt) {
      out.push(item.dialogue_prompt.jp, item.dialogue_prompt.zh);
      for (const part of item.dialogue_prompt.parts || []) {
        if (part.ruby) out.push(part.ruby);
      }
    }
    for (const round of item.rounds || []) {
      out.push(round.prompt?.jp, round.prompt?.zh, round.target_zh);
      for (const part of round.prompt?.parts || []) {
        if (part.ruby) out.push(part.ruby);
      }
    }
    return out;
  }

  $("library-open").addEventListener("click", () => {
    entries = items().map((item) => ({
      item, kind: item.rounds ? "dialogue" : "sentence",
      terms: normalize([item.scenario, item.target_zh, item.target_jp, ...(item.textbook_tags || []),
        ...itemReadings(item)].filter(Boolean).join(" ")),
    }));
    const byId = lexemeMap?.() || new Map((lexemes?.() || []).map((w) => [w.id, w]));
    lexemeEntries = (lexemes?.() || []).map((word) => {
      const classLabel = lexemeClassLabel(word);
      const pseudo = isPseudoIchidan(word);
      const pair = transitivePartner(byId, word.id);
      return {
        item: word,
        kind: "lexeme",
        classLabel,
        pseudo,
        pair,
        terms: normalize([word.dict_form, word.reading, word.meaning, word.pos, classLabel,
          pseudo ? "伪二类 陷阱" : "",
          pair ? `自他 自他动词 ${pair.role} ${pair.partnerRole} ${pair.partner.dict_form} ${pair.partner.reading}` : "",
        ].filter(Boolean).join(" ")),
      };
    });
    const sentenceCount = entries.filter(({ kind }) => kind === "sentence").length;
    const totalParts = [`${sentenceCount} 道情景题`, `${entries.length - sentenceCount} 套情景对话`];
    if (lexemeEntries.length) totalParts.push(`${lexemeEntries.length} 个动词与形容词`);
    $("library-total").textContent = totalParts.join(" · ");
    const selectedTextbook = textbook.value;
    const tags = [...new Set(entries.flatMap(({ item }) => item.textbook_tags || []))];
    textbook.replaceChildren(new Option("全部教材", ""), ...tags.map((tag) => new Option(tag, tag)));
    if (tags.includes(selectedTextbook)) textbook.value = selectedTextbook;
    render();
    dialog.showModal();
  });
  for (const control of [search, level, type, textbook]) {
    control.addEventListener(control === search ? "input" : "change", () => {
      page = 0;
      render();
    });
  }
  for (const btn of lexemeFilterButtons) {
    btn.addEventListener("click", () => {
      lexemeFilter = btn.dataset.lexemeFilter;
      for (const b of lexemeFilterButtons) b.setAttribute("aria-pressed", String(b === btn));
      page = 0;
      render();
    });
  }
  prev.addEventListener("click", () => { page -= 1; render(); });
  next.addEventListener("click", () => { page += 1; render(); });
}

export function setupStudy({
  storage, el, button, catalog, startFocus, startSingleWeakness, startLeechRescue, startCustom, onCustom, onRestore,
  resolveMistake, startMistake, startMistakes, canStartMistake, openGrammar, grammarLinks,
  getDailyGoal, setDailyGoal, getTodayCount, getExamHistory,
  getBookmarks, removeBookmark, resolveBookmark, startBookmark, startBookmarks,
  getVocabNotebook, removeVocabWord, speakText, openShadowVocab, getLexemes, jumpToMode, jumpToVerbForm, jumpToParticleFocus, openPathLevel, startGrammarCard, waitComfortReady,
}) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("study-dialog");
  const customForm = $("custom-form");
  const fileField = $("study-backup-file");
  const formStatus = $("custom-status");
  const backupStatus = $("backup-status");
  const focus = $("study-focus");
  const mistakeSummary = $("mistakes-summary");
  const mistakeList = $("mistakes-list");
  const mistakeBar = $("mistakes-bar");
  const mistakeRetryAll = $("mistakes-retry-all");
  const bookmarkSummary = $("bookmarks-summary");
  const bookmarkList = $("bookmarks-list");
  const bookmarkBar = $("bookmarks-bar");
  const bookmarkPracticeAll = $("bookmarks-practice-all");
  const leechRescueAll = $("leech-rescue-all");
  const leechesSummary = $("leeches-summary");
  const leechesList = $("leeches-list");
  const goalButtons = [...document.querySelectorAll("[data-daily-goal]")];
  let loading = false;
  let busy = false;
  let backup;
  let pendingCustom;
  let lastStats = null;
  let heatmapRange = 14;
  let focusKeys = [];
  let leechKeys = [];
  let pendingMistakes = [];
  let resolvedBookmarks = [];

  function paintDailyGoal(todayOverride) {
    const goal = getDailyGoal?.() || 15;
    const count = todayOverride ?? (getTodayCount?.() || 0);
    const reached = count >= goal;
    $("daily-goal-text").textContent = reached
      ? `今日目标：${count} / ${goal} 题 ✓ 已达标`
      : `今日目标：${count} / ${goal} 题`;
    const meter = $("daily-goal-meter");
    meter.max = goal;
    meter.value = Math.min(count, goal);
    for (const btn of goalButtons) {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.dailyGoal) === goal));
    }
  }

  function renderBookmarks() {
    const items = getBookmarks?.() || [];
    resolvedBookmarks = [];
    const canStart = !busy && canStartMistake();
    const rows = items.map((saved) => {
      const resolved = resolveBookmark?.(saved) || {};
      const { item, prompt, card, entry } = resolved;
      if (entry) resolvedBookmarks.push(resolved);
      const row = el("li");
      row.dataset.itemId = saved.id;
      row.dataset.category = saved.category;
      const label = item?.classify ? "动词分类" : item?.contraction ? "口语缩约" : item?.rapid ? "独立速刷" : MISTAKE_CATEGORIES[saved.category] || saved.category;
      const scenario = item?.scenario || "已归档的题目";
      const meta = el("div", "study-mistake-meta");
      meta.append(el("small", "", [item?.level, label, scenario === label ? "" : scenario].filter(Boolean).join(" · ")));
      row.append(meta);
      if (prompt) row.append(el("strong", "", prompt));
      const actions = el("div", "study-mistake-actions");
      if (entry) {
        const go = button("练这题");
        go.dataset.action = "practice-bookmark";
        go.disabled = !canStart;
        go.addEventListener("click", () => {
          if (startBookmark?.(resolved)) dialog.close();
        });
        actions.append(go);
      }
      if (card) {
        const open = button("语法卡");
        open.dataset.grammarId = card.id;
        open.setAttribute("aria-haspopup", "dialog");
        open.addEventListener("click", () => openGrammar(card.id, open));
        actions.append(open);
      }
      const unstar = button("取消收藏", "btn btn-danger-ghost");
      unstar.dataset.action = "remove-bookmark";
      unstar.disabled = busy;
      unstar.addEventListener("click", () => {
        removeBookmark?.(saved.id, saved.category);
        renderBookmarks();
      });
      actions.append(unstar);
      row.append(actions);
      return row;
    });
    bookmarkSummary.textContent = items.length ? `已收藏 ${items.length} 题` : "答题时点右上角「☆ 收藏」即可收入这里。";
    const batchCount = Math.min(resolvedBookmarks.length, 15);
    bookmarkBar.hidden = batchCount === 0 || !startBookmarks;
    if (batchCount) {
      bookmarkPracticeAll.textContent = `重练收藏夹（${batchCount} 题）`;
      bookmarkPracticeAll.disabled = !canStart;
    }
    bookmarkList.replaceChildren(...rows);
  }

  for (const btn of goalButtons) {
    btn.addEventListener("click", () => {
      const value = Number(btn.dataset.dailyGoal);
      if (!value || value === getDailyGoal?.()) return;
      setDailyGoal?.(value);
      paintDailyGoal();
    });
  }

  bookmarkPracticeAll.addEventListener("click", () => {
    if (busy || !resolvedBookmarks.length || !startBookmarks) return;
    if (startBookmarks(resolvedBookmarks.slice(0, 15))) dialog.close();
  });

  function setBusy(value) {
    busy = value;
    const canStart = !value && canStartMistake();
    for (const id of ["study-close", "custom-save", "study-export", "study-import", "backup-restore", "backup-cancel"]) {
      $(id).disabled = value;
    }
    for (const control of $("custom-list").querySelectorAll("button")) {
      control.disabled = control.dataset.action === "practice" ? !canStart : value;
    }
    for (const control of mistakeList.querySelectorAll('[data-action="retry-mistake"]')) {
      control.disabled = !canStart;
    }
    for (const control of bookmarkList.querySelectorAll('[data-action="practice-bookmark"]')) {
      control.disabled = !canStart;
    }
    for (const control of bookmarkList.querySelectorAll('[data-action="remove-bookmark"]')) {
      control.disabled = value;
    }
    for (const control of dialog.querySelectorAll(".study-weak-practice")) {
      control.disabled = !canStart;
    }
    mistakeRetryAll.disabled = !canStart || !pendingMistakes.length;
    bookmarkPracticeAll.disabled = !canStart || !resolvedBookmarks.length;
    if (leechRescueAll) leechRescueAll.disabled = !canStart || !leechKeys.length;
    focus.disabled = !canStart || focusKeys.length === 0;
  }

  function renderGrammarOverview(srsCards) {
    const box = $("study-grammar-overview");
    const links = grammarLinks?.() || [];
    if (!box || !links.length) return;
    const progress = new Map(srsCards.map((card) => [card.card_key, card]));
    const counts = { 已掌握: 0, 练习中: 0, 需加强: 0, 未练: 0 };
    for (const { mastery } of links) {
      const s = grammarStatus(mastery, progress);
      counts[s] = (counts[s] || 0) + 1;
    }
    const total = links.length;
    const bar = el("div", "grammar-overview-bar");
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", `语法卡掌握分布：已掌握 ${counts["已掌握"]}、练习中 ${counts["练习中"]}、需加强 ${counts["需加强"]}、未练 ${counts["未练"]}`);
    for (const [key, cls] of [["已掌握", "seg-ok"], ["练习中", "seg-mid"], ["需加强", "seg-warn"], ["未练", "seg-idle"]]) {
      if (!counts[key]) continue;
      const seg = el("span", cls);
      seg.style.width = `${(counts[key] / total) * 100}%`;
      bar.append(seg);
    }
    const caption = el("p", "grammar-overview-text",
      `语法全景（${total} 卡）：已掌握 ${counts["已掌握"]} · 练习中 ${counts["练习中"]} · 需加强 ${counts["需加强"]} · 未练 ${counts["未练"]}`);
    box.replaceChildren(caption, bar);
    box.hidden = false;
  }

  function renderLeeches(srsCards) {
    if (!leechesList || !leechesSummary || !leechRescueAll) return;
    const cat = catalog();
    const leeches = findLeeches(srsCards, 2).filter((card) => cat.has(card.card_key));
    leechKeys = leeches.slice(0, 8).map((card) => card.card_key);
    const canStart = !busy && canStartMistake();
    leechRescueAll.hidden = !leechKeys.length;
    leechRescueAll.disabled = !canStart || !leechKeys.length;
    if (!leeches.length) {
      leechesSummary.textContent = "暂无反复出错（≥2 次）的顽固「钉子户」考点，继续保持！";
      leechesList.replaceChildren();
      return;
    }
    leechesSummary.textContent = `发现 ${leeches.length} 个反复出错考点，建议集中拆解突破：`;
    const rows = leeches.slice(0, 8).map((card) => {
      const entry = cat.get(card.card_key)?.[0];
      const catLabel = MISTAKE_CATEGORIES[card.category] || card.category;
      const detailLabel = (card.category === "particle" || card.category === "conjugation")
        ? weaknessLabel(card, entry)
        : (entry?.item?.scenario || card.tag);
      const li = el("li");
      const info = el("div", "study-weak-info");
      info.append(
        el("span", "", `${card.level} · ${catLabel} · ${detailLabel}`),
        el("small", "leech-badge", `重错 ${card.lapses} 次`),
      );
      li.append(info);
      const btn = button("急救", "btn study-weak-practice");
      btn.dataset.leechKey = card.card_key;
      btn.disabled = !canStart;
      btn.addEventListener("click", async () => {
        setBusy(true);
        const started = await (startLeechRescue || startFocus)([card.card_key], `钉子户急救 · ${detailLabel}`);
        setBusy(false);
        if (started) dialog.close();
      });
      li.append(btn);
      return li;
    });
    leechesList.replaceChildren(...rows);
  }

  let flashcardQueue = [];
  let flashcardFlipped = false;

  function renderFlashcard() {
    const stage = $("vocab-flashcard-stage");
    if (!stage) return;
    if (!flashcardQueue.length) {
      stage.replaceChildren(
        el("p", "vocab-fc-done", "本轮生词本闪卡已全部过完！"),
        (() => {
          const close = button("收起闪卡", "btn");
          close.addEventListener("click", () => { stage.hidden = true; });
          return close;
        })(),
      );
      return;
    }
    const cur = flashcardQueue[0];
    const lex = cur.lid ? getLexemes?.()?.get(cur.lid) : null;
    const pitch = lex ? renderPitchBadge(lex, el, { compact: true }) : null;
    stage.replaceChildren();
    const head = el("div", "study-line");
    head.append(el("small", "vocab-fc-count", `剩余 ${flashcardQueue.length} 词`));
    const exit = button("退出自测", "btn");
    exit.addEventListener("click", () => {
      flashcardQueue = [];
      stage.hidden = true;
    });
    head.append(exit);

    const wordRow = el("div", "vocab-fc-front");
    const wEl = el("strong", "jp-text vocab-fc-word", cur.w);
    wEl.lang = "ja";
    wordRow.append(wEl);
    if (speakText) {
      const spk = button("朗读", "btn");
      spk.addEventListener("click", () => speakText(cur.w));
      wordRow.append(spk);
    }

    stage.append(head, wordRow);
    if (!flashcardFlipped) {
      const flip = button("翻面看释义与音调", "btn btn-primary");
      flip.dataset.action = "vocab-fc-flip";
      flip.addEventListener("click", () => {
        flashcardFlipped = true;
        renderFlashcard();
      });
      stage.append(flip);
    } else {
      const back = el("div", "vocab-fc-back");
      const meta = el("div", "lexeme-head");
      if (cur.r) meta.append(el("span", "jp-text vocab-reading", cur.r));
      if (pitch) meta.append(pitch);
      back.append(meta, el("p", "vocab-fc-meaning", cur.m || "句中情景词"));
      const btns = el("div", "study-line");
      const again = button("还没熟 · 放回队尾", "btn");
      again.dataset.action = "vocab-fc-again";
      again.addEventListener("click", () => {
        flashcardQueue.push(flashcardQueue.shift());
        flashcardFlipped = false;
        renderFlashcard();
      });
      const ok = button("已记住 ✓", "btn btn-primary");
      ok.dataset.action = "vocab-fc-known";
      ok.addEventListener("click", () => {
        flashcardQueue.shift();
        flashcardFlipped = false;
        renderFlashcard();
      });
      btns.append(again, ok);
      stage.append(back, btns);
    }
  }

  function renderVocabNotebook() {
    const list = $("vocab-list");
    const summary = $("vocab-summary");
    const shadowBtn = $("vocab-shadow-all");
    const fcBtn = $("vocab-flashcard-start");
    const ankiBtn = $("vocab-export-anki");
    if (!list || !summary) return;
    const saved = getVocabNotebook?.() || [];
    summary.textContent = `我的生词本（${saved.length}）`;
    if (shadowBtn) shadowBtn.disabled = !saved.length;
    if (fcBtn) fcBtn.disabled = !saved.length;
    if (ankiBtn) ankiBtn.disabled = !saved.length;
    if (!saved.length) {
      list.replaceChildren(el("li", "study-empty", "还没有收藏生词。做题答后反馈或短文中点击任意汉字即可查词加入。"));
      return;
    }
    const lexemes = getLexemes?.();
    const rows = saved.map((entry) => {
      const li = el("li");
      li.dataset.vocabWord = entry.w;
      const info = el("div", "study-mistake-meta");
      const head = el("div", "lexeme-head");
      head.append(el("strong", "jp-text", entry.w));
      if (entry.r) head.append(el("span", "vocab-reading jp-text", entry.r));
      const lex = entry.lid ? lexemes?.get(entry.lid) : null;
      const pitch = lex ? renderPitchBadge(lex, el, { compact: true }) : null;
      if (pitch) head.append(pitch);
      info.append(head, el("span", "", entry.m || "句中词块"));
      const actions = el("div", "study-item-actions");
      if (speakText) {
        const spk = button("朗读", "btn");
        spk.addEventListener("click", () => speakText(entry.w));
        actions.append(spk);
      }
      const del = button("移出", "btn");
      del.addEventListener("click", () => {
        removeVocabWord?.(entry.w);
        renderVocabNotebook();
      });
      actions.append(del);
      li.append(info, actions);
      return li;
    });
    list.replaceChildren(...rows);
  }

  function renderHeatmap(stats) {
    if (!stats) return;
    const activity = new Map(stats.active_days.map(({ day, cnt }) => [day, cnt]));
    const countDays = heatmapRange;
    const day = new Date(`${stats.today}T00:00:00Z`);
    day.setUTCDate(day.getUTCDate() - (countDays - 1));
    const days = [];
    const activityDetail = $("study-activity-detail");
    const titleEl = $("study-heatmap-title");
    const toggleBtn = $("study-heatmap-toggle");
    if (titleEl) titleEl.textContent = countDays === 90 ? "最近 90 天季度坚持日历" : "最近 14 天练习记录";
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-pressed", String(countDays === 90));
      toggleBtn.textContent = countDays === 90 ? "切回 14 天视图" : "看 90 天季度日历";
    }
    const listEl = $("study-activity");
    listEl.dataset.range = String(countDays);
    listEl.setAttribute("aria-label", countDays === 90 ? "最近 90 天练习记录" : "最近 14 天练习记录");
    for (let i = 0; i < countDays; i += 1) {
      const date = day.toISOString().slice(0, 10);
      const count = activity.get(date) || 0;
      const level = count >= 16 ? "3" : count >= 6 ? "2" : count > 0 ? "1" : "0";
      const tile = el("li");
      tile.dataset.active = String(count > 0);
      tile.dataset.level = level;
      tile.dataset.date = date;
      tile.title = `${date}，作答 ${count} 次`;
      tile.setAttribute("aria-label", tile.title);
      tile.tabIndex = 0;
      tile.setAttribute("role", "button");
      if (countDays === 14) {
        tile.append(el("span", "activity-day", date.slice(5)), el("small", "activity-count", count ? String(count) : "·"));
      }
      const showDetail = () => {
        if (activityDetail) activityDetail.textContent = `${date} · 作答 ${count} 次`;
      };
      tile.addEventListener("click", showDetail);
      tile.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          showDetail();
        }
      });
      days.push(tile);
      day.setUTCDate(day.getUTCDate() + 1);
    }
    listEl.replaceChildren(...days);
  }

  function renderWeeklyReport(reviews, srsCards, stats) {
    const box = $("study-weekly-report");
    if (!box) return;
    const week = summarizeRetention(reviews || [], 7);
    if (!week.attempts) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    const activeMap = new Map((stats?.active_days || []).map(({ day, cnt }) => [day, cnt]));
    let active7 = 0;
    if (stats?.today) {
      const d = new Date(`${stats.today}T00:00:00Z`);
      for (let i = 0; i < 7; i += 1) {
        if ((activeMap.get(d.toISOString().slice(0, 10)) || 0) > 0) active7 += 1;
        d.setUTCDate(d.getUTCDate() - 1);
      }
    }
    const leechesCount = findLeeches(srsCards || [], 2).length;
    const avgR = averageRetrievability(srsCards || []);
    const tip = leechesCount > 0
      ? `本周已有 ${leechesCount} 个反复错题（钉子户），建议明天开局先点「今日微课」优先清掉。`
      : week.accuracy >= 85
        ? "本周正确率非常稳，可以放心地推进「学习路径」下一阶或挑战五维全真模考！"
        : "本周节奏不错，建议配合「磨耳朵」和「易混辨析」再把高频助词和动词音变磨熟。";
    const metricsLine = `近 7 天打卡 ${active7}/7 天 · 作答 ${week.attempts} 题 · 正确率 ${week.accuracy}%${avgR !== null ? ` · FSRS 保留率 ${avgR}%` : ""}`;
    const headRow = el("div", "study-line weekly-report-head");
    headRow.append(el("strong", "weekly-report-title", "7 日学习复盘周报"));
    const copyBtn = button("复制战报", "btn");
    copyBtn.dataset.action = "copy-weekly-report";
    copyBtn.addEventListener("click", async () => {
      const reportText = [
        `【句块工房 · 7 日日语学习战报（${stats?.today || ""}）】`,
        metricsLine,
        `连续打卡：${stats?.streak_days || 0} 天 · 累计作答：${stats?.total_reviews || 0} 次`,
        `建议：${tip}`,
      ].join("\n");
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(reportText);
        copyBtn.textContent = "已复制 ✓";
      } catch {
        copyBtn.textContent = "已生成战报";
      }
      setTimeout(() => { if (copyBtn.isConnected) copyBtn.textContent = "复制战报"; }, 2200);
    });
    headRow.append(copyBtn);
    box.replaceChildren(
      headRow,
      el("p", "weekly-report-metrics", metricsLine),
      el("p", "weekly-report-tip", tip),
    );
    box.hidden = false;
  }

  function renderGrowthPanel(reviews, srsCards, stats) {
    const box = $("study-growth-panel");
    if (!box) return;
    const now = Date.now();
    const DAY = 24 * 60 * 60 * 1000;
    const buckets = [
      { label: "3周前", ok: 0, total: 0 },
      { label: "2周前", ok: 0, total: 0 },
      { label: "上周", ok: 0, total: 0 },
      { label: "本周", ok: 0, total: 0 },
    ];
    const parseTs = (raw) => {
      const text = String(raw || "").trim();
      if (!text) return NaN;
      const iso = text.includes("T") ? text : `${text.replace(" ", "T")}Z`;
      return Date.parse(iso);
    };
    let verb30Ok = 0;
    let verb30Total = 0;
    const itemTrack = new Map();
    for (const r of reviews || []) {
      const ts = parseTs(r.reviewed_at || r.created_at);
      if (Number.isFinite(ts)) {
        const ageDays = Math.max(0, (now - ts) / DAY);
        if (ageDays < 28) {
          const idx = 3 - Math.min(3, Math.floor(ageDays / 7));
          buckets[idx].total += 1;
          if (r.is_correct) buckets[idx].ok += 1;
        }
        if (ageDays < 30 && r.category === "conjugation") {
          verb30Total += 1;
          if (r.is_correct) verb30Ok += 1;
        }
      }
      const key = `${r.item_id}|${r.category}`;
      if (!itemTrack.has(key)) itemTrack.set(key, { latestOk: Boolean(r.is_correct), hadWrong: false });
      if (!r.is_correct) itemTrack.get(key).hadWrong = true;
    }
    let conqueredMistakes = 0;
    let totalWrongItems = 0;
    for (const st of itemTrack.values()) {
      if (st.hadWrong) {
        totalWrongItems += 1;
        if (st.latestOk) conqueredMistakes += 1;
      }
    }

    const cardsList = srsCards || [];
    let newMastered7d = 0;
    let totalMasteredAll = 0;
    let masteredParticles = 0;
    let masteredBlocks = 0;
    for (const c of cardsList) {
      const mastered = c.repetitions >= 3 && c.interval_days >= 7;
      if (!mastered) continue;
      totalMasteredAll += 1;
      if (c.category === "particle") masteredParticles += 1;
      if (c.category === "block") masteredBlocks += 1;
      const upd = parseTs(c.updated_at || c.last_reviewed_at);
      if (Number.isFinite(upd) && Math.max(0, now - upd) <= 7 * DAY) newMastered7d += 1;
    }
    const progressMap = new Map(cardsList.map((c) => [c.card_key, c]));
    const allLinks = grammarLinks?.() || [];
    const masteredGrammarCards = allLinks.filter(({ mastery }) => grammarStatus(mastery, progressMap) === "已掌握").length;

    const curr = buckets[3];
    const prev = buckets[2];
    const currAcc = curr.total ? Math.round((curr.ok / curr.total) * 100) : null;
    const prevAcc = prev.total ? Math.round((prev.ok / prev.total) * 100) : null;
    const volDelta = prev.total ? curr.total - prev.total : null;
    const accDelta = currAcc !== null && prevAcc !== null ? currAcc - prevAcc : null;

    const head = el("div", "study-line growth-head");
    head.append(el("strong", "growth-title", "阶段成效与 4 周成长"));
    const tagText = accDelta !== null && accDelta > 0
      ? `本周正确率 ↑ +${accDelta}%`
      : newMastered7d > 0
        ? `本周新稳固 +${newMastered7d} 项`
        : conqueredMistakes > 0
          ? `已攻克 ${conqueredMistakes} 道旧错题`
          : "持续打卡 · 见证成长";
    const headTag = el("span", "growth-pill", tagText);
    head.append(headTag);

    const kpis = el("div", "growth-kpis");
    const addKpi = (label, value, sub, positive = false) => {
      const card = el("div", "growth-kpi");
      const subEl = el("small", "growth-kpi-sub", sub);
      if (positive) subEl.dataset.positive = "true";
      card.append(el("span", "growth-kpi-label", label), el("strong", "growth-kpi-val", value), subEl);
      kpis.append(card);
    };
    addKpi(
      "本周题量",
      `${curr.total} 题`,
      volDelta === null ? "开始累积第 1 周基线" : volDelta >= 0 ? `较上周 ↑ +${volDelta} 题` : `较上周 ${volDelta} 题`,
      volDelta !== null && volDelta > 0,
    );
    addKpi(
      "本周正确率",
      currAcc === null ? "—" : `${currAcc}%`,
      accDelta === null ? (curr.total ? "下周起自动生成涨跌对比" : "做题后自动追踪")
        : accDelta >= 0 ? `较上周 ↑ +${accDelta}%` : `较上周 ${accDelta}%`,
      accDelta !== null && accDelta > 0,
    );
    addKpi("本周新稳固", `+${newMastered7d} 项`, "达到 7 天+ 长时记忆", newMastered7d > 0);
    addKpi("已攻克错题", `${conqueredMistakes} 道`, "曾做错后成功订正", conqueredMistakes > 0);

    const monthTotal = buckets.reduce((sum, b) => sum + b.total, 0);
    const monthOk = buckets.reduce((sum, b) => sum + b.ok, 0);
    const monthAcc = monthTotal ? Math.round((monthOk / monthTotal) * 100) : null;
    const conquerRate = totalWrongItems ? Math.round((conqueredMistakes / totalWrongItems) * 100) : null;
    const monthStrip = el("div", "growth-month-strip");
    const monthInfo = el(
      "p",
      "growth-month-text",
      `近 4 周累计 ${monthTotal} 题${monthAcc !== null ? `（正确率 ${monthAcc}%）` : ""} · 长时记忆稳固 ${totalMasteredAll} 项 · 错题攻克率 ${conquerRate !== null ? `${conquerRate}%（${conqueredMistakes}/${totalWrongItems}）` : "—"}`,
    );
    const copyGrowthBtn = button("复制成长复盘", "btn growth-copy-btn");
    copyGrowthBtn.dataset.action = "copy-growth-report";
    copyGrowthBtn.addEventListener("click", async () => {
      const lines = [
        "【句块工房 · 4 周阶段成长复盘】",
        `- 连续打卡：${stats?.streak_days || 0} 天｜累计作答：${stats?.total_reviews || 0} 次`,
        `- 本周表现：${curr.total} 题${currAcc !== null ? `，正确率 ${currAcc}%` : ""}${accDelta !== null ? `（较上周 ${accDelta >= 0 ? `+${accDelta}` : accDelta}%）` : ""}`,
        `- 近 4 周累计：${monthTotal} 题${monthAcc !== null ? `（均正确率 ${monthAcc}%）` : ""}`,
        `- 长时记忆稳固（≥7 天间隔）：${totalMasteredAll} 项（本周新增 +${newMastered7d}）`,
        `- 错题订正攻克：${conqueredMistakes}/${totalWrongItems} 道${conquerRate !== null ? `（攻克率 ${conquerRate}%）` : ""}`,
        `- 已掌握语法卡：${masteredGrammarCards} / ${allLinks.length} 张`,
      ];
      try {
        await navigator.clipboard?.writeText(lines.join("\n"));
      } catch {
        // Fallback silently in restricted headless or non-HTTPS contexts
      }
      copyGrowthBtn.textContent = "已复制 ✓";
      setTimeout(() => { copyGrowthBtn.textContent = "复制成长复盘"; }, 1800);
    });
    monthStrip.append(monthInfo, copyGrowthBtn);

    const trend = el("div", "growth-trend");
    trend.append(el("span", "growth-section-label", "近 4 周正确率走势"));
    const bars = el("div", "growth-weeks");
    for (const b of buckets) {
      const pct = b.total ? Math.round((b.ok / b.total) * 100) : 0;
      const col = el("div", "growth-week-col");
      const barTrack = el("div", "growth-week-track");
      const barFill = el("div", "growth-week-fill");
      barFill.style.height = `${b.total ? Math.max(12, pct) : 4}%`;
      barFill.dataset.empty = String(b.total === 0);
      barTrack.append(barFill);
      col.append(
        el("small", "growth-week-pct", b.total ? `${pct}%` : "—"),
        barTrack,
        el("small", "growth-week-lbl", b.label),
        el("small", "growth-week-cnt", `${b.total}题`),
      );
      bars.append(col);
    }
    trend.append(bars);

    const children = [head, kpis, monthStrip, trend];

    const exams = getExamHistory?.() || [];
    if (exams.length) {
      const byLv = new Map();
      for (const rec of exams) {
        const lv = rec.level || "综合";
        if (!byLv.has(lv)) byLv.set(lv, []);
        byLv.get(lv).push(rec);
      }
      const examRow = el("div", "growth-exams");
      examRow.append(el("span", "growth-section-label", "模考 / 小测涨分轨迹"));
      const chips = el("div", "growth-exam-chips");
      for (const [lv, list] of byLv) {
        // examHistory stores newest first
        const newest = list[0];
        const oldest = list.at(-1);
        const diff = newest.pct - oldest.pct;
        const txt = list.length >= 2
          ? `${lv}：首测 ${oldest.pct}% → 最新 ${newest.pct}%（${diff >= 0 ? `↑ +${diff}%` : `${diff}%`}）`
          : `${lv}：最新 ${newest.pct}%（再测一次可见涨分对比）`;
        const chip = el("span", "growth-exam-chip", txt);
        if (list.length >= 2 && diff > 0) chip.dataset.positive = "true";
        chips.append(chip);
      }
      examRow.append(chips);
      children.push(examRow);
    }

    const verb30Acc = verb30Total ? Math.round((verb30Ok / verb30Total) * 100) : 0;
    const milestones = [
      { title: "助词地基", cur: masteredParticles, goal: 10, unit: "项", done: masteredParticles >= 10 },
      { title: "造句语序", cur: masteredBlocks, goal: 10, unit: "项", done: masteredBlocks >= 10 },
      { title: "活用稳健", cur: verb30Total >= 10 ? verb30Acc : verb30Total, goal: verb30Total >= 10 ? 80 : 10, unit: verb30Total >= 10 ? "%" : "题", done: verb30Total >= 10 && verb30Acc >= 80 },
      { title: "错题攻克", cur: conqueredMistakes, goal: 5, unit: "道", done: conqueredMistakes >= 5 },
      { title: "连续打卡", cur: stats?.streak_days || 0, goal: 7, unit: "天", done: (stats?.streak_days || 0) >= 7 },
      { title: "语法突破", cur: masteredGrammarCards, goal: 30, unit: "卡", done: masteredGrammarCards >= 30 },
    ];
    const doneMilestones = milestones.filter((m) => m.done).length;
    const msWrap = el("div", "growth-milestones-wrap");
    msWrap.append(el("span", "growth-section-label", `实战能力里程碑（已达成 ${doneMilestones} / ${milestones.length}）`));
    const msGrid = el("div", "growth-milestones");
    for (const m of milestones) {
      const item = el("div", "growth-milestone");
      item.dataset.done = String(m.done);
      item.append(
        el("strong", "", m.done ? `✓ ${m.title}` : m.title),
        el("small", "", `${Math.min(m.cur, m.goal)}/${m.goal}${m.unit}`),
      );
      msGrid.append(item);
    }
    msWrap.append(msGrid);
    children.push(msWrap);

    const linksById = new Map(allLinks.map((entry) => [entry.card.id, entry]));
    const lvlWrap = el("div", "growth-levels-wrap");
    lvlWrap.append(el("span", "growth-section-label", "分级通关路线进度（N5 → N2 · 一键直攻当前阶）"));
    const lvlGrid = el("div", "growth-level-bars");
    for (const lv of LEVELS) {
      const lvStages = CURRICULUM_STAGES.filter((s) => s.level === lv);
      const lvCards = lvStages.flatMap((s) => s.cards).map((id) => linksById.get(id)).filter(Boolean);
      const totalC = lvCards.length || 1;
      const doneC = lvCards.filter((e) => grammarStatus(e.mastery, progressMap) === "已掌握").length;
      const pctC = Math.round((doneC / totalC) * 100);
      const activeStage = lvStages.find((s) => s.cards.some((id) => {
        const entry = linksById.get(id);
        return entry && grammarStatus(entry.mastery, progressMap) !== "已掌握";
      }));
      const stageHint = activeStage
        ? `当前第 ${activeStage.order} 阶：${activeStage.title}`
        : `✓ 全部 ${lvStages.length} 阶已通关`;
      const row = el("div", "growth-level-row");
      row.dataset.pathProgressLevel = lv;
      const info = el("div", "growth-level-info");
      const meta = el("div", "growth-level-meta");
      meta.append(el("strong", "", `${lv}`), el("span", "", `${doneC} / ${lvCards.length} 卡（${pctC}%）`));
      const meter = el("meter");
      meter.max = totalC;
      meter.value = doneC;
      meter.setAttribute("aria-label", `${lv} 语法通关进度 ${pctC}%`);
      info.append(meta, meter, el("small", "growth-level-stage", stageHint));
      const goBtn = button("直攻", "btn growth-level-go");
      goBtn.dataset.jumpPathLevel = lv;
      goBtn.disabled = busy || !openPathLevel;
      goBtn.setAttribute("aria-label", `进入 ${lv} 学习路径当前阶段`);
      goBtn.addEventListener("click", () => {
        if (!openPathLevel) return;
        dialog.close();
        openPathLevel(lv);
      });
      row.append(info, goBtn);
      lvlGrid.append(row);
    }
    lvlWrap.append(lvlGrid);
    children.push(lvlWrap);

    const coreVerbForms = [
      ["te", "て形"], ["ta", "た形"], ["nai", "ない形"], ["potential", "可能形"],
      ["passive", "受身形"], ["causative", "使役形"], ["conditional_ba", "ば形"], ["volitional", "意向形"],
    ];
    const vmWrap = el("div", "growth-verb-matrix-wrap");
    vmWrap.append(el("span", "growth-section-label", "8 大动词核心形态掌握矩阵（点任意形态直刷）"));
    const vmGrid = el("div", "growth-verb-matrix");
    const canJumpForm = !busy && canStartMistake() && Boolean(jumpToVerbForm);
    for (const [fKey, fLabel] of coreVerbForms) {
      const matched = cardsList.filter((c) => c.category === "conjugation"
        && (c.tag === `verb_${fKey}` || c.tag.startsWith(`verb_${fKey}__`)));
      const masteredN = matched.filter((c) => c.repetitions >= 3 && c.interval_days >= 7).length;
      const weakN = matched.filter((c) => (c.lapses || 0) > 0 && !(c.repetitions >= 3 && c.interval_days >= 7)).length;
      const state = !matched.length ? "new"
        : masteredN > 0 && masteredN === matched.length ? "done"
        : weakN > 0 ? "weak" : "progress";
      const stateText = state === "done" ? "✓ 已稳"
        : state === "weak" ? "需练"
        : state === "progress" ? "在练" : "待练";
      const chip = button("", "btn growth-verb-chip");
      chip.dataset.verbForm = fKey;
      chip.dataset.state = state;
      chip.disabled = !canJumpForm;
      chip.setAttribute("aria-label", `速刷${fLabel}（当前：${stateText}）`);
      chip.append(el("strong", "", fLabel), el("small", "", stateText));
      chip.addEventListener("click", () => {
        if (!jumpToVerbForm) return;
        dialog.close();
        jumpToVerbForm(fKey);
      });
      vmGrid.append(chip);
    }
    vmWrap.append(vmGrid);
    children.push(vmWrap);

    const coreParticleGroups = Object.entries(PARTICLE_FOCUSES).filter(([k]) => k !== "all");
    const pmWrap = el("div", "growth-particle-matrix-wrap");
    pmWrap.append(el("span", "growth-section-label", "8 大助词・介词掌握矩阵（点任意组直刷）"));
    const pmGrid = el("div", "growth-verb-matrix");
    const catMap = catalog?.() || new Map();
    const particleCards = cardsList.filter((c) => c.category === "particle");
    const canJumpParticle = !busy && canStartMistake() && Boolean(jumpToParticleFocus);
    for (const [pKey, { label: pLabel }] of coreParticleGroups) {
      const matched = particleCards.filter((c) => {
        const entries = catMap.get(c.card_key);
        const slot = entries?.[0]?.slot;
        if (slot) return matchesParticleSlot(slot, pKey);
        return false;
      });
      const masteredN = matched.filter((c) => c.repetitions >= 3 && c.interval_days >= 7).length;
      const weakN = matched.filter((c) => (c.lapses || 0) > 0 && !(c.repetitions >= 3 && c.interval_days >= 7)).length;
      const state = !matched.length ? "new"
        : masteredN > 0 && masteredN === matched.length ? "done"
        : weakN > 0 ? "weak" : "progress";
      const stateText = state === "done" ? "✓ 已稳"
        : state === "weak" ? "需练"
        : state === "progress" ? "在练" : "待练";
      const chip = button("", "btn growth-particle-chip");
      chip.dataset.particleGroup = pKey;
      chip.dataset.state = state;
      chip.disabled = !canJumpParticle;
      chip.setAttribute("aria-label", `专攻助词：${pLabel}（当前：${stateText}）`);
      chip.append(el("strong", "", pLabel), el("small", "", stateText));
      chip.addEventListener("click", () => {
        if (!jumpToParticleFocus) return;
        dialog.close();
        jumpToParticleFocus(pKey);
      });
      pmGrid.append(chip);
    }
    pmWrap.append(pmGrid);
    children.push(pmWrap);

    const weakGrammarCards = allLinks
      .map((entry) => {
        if (grammarStatus(entry.mastery, progressMap) !== "需加强") return null;
        let lapses = 0;
        for (const key of entry.mastery) {
          lapses += progressMap.get(key)?.lapses || 0;
        }
        return { entry, lapses };
      })
      .filter(Boolean)
      .sort((a, b) => b.lapses - a.lapses || a.entry.card.level.localeCompare(b.entry.card.level))
      .slice(0, 4);
    if (weakGrammarCards.length) {
      const wkWrap = el("div", "growth-weak-cards-wrap");
      wkWrap.append(el("span", "growth-section-label", `待攻克薄弱语法卡（Top ${weakGrammarCards.length} · 一键靶向专攻）`));
      const wkGrid = el("div", "growth-weak-cards");
      const canDrillWeak = !busy && canStartMistake() && Boolean(startGrammarCard);
      for (const { entry } of weakGrammarCards) {
        const row = el("div", "growth-weak-card");
        row.dataset.weakGrammarId = entry.card.id;
        const info = el("div", "growth-weak-info");
        const titleLine = el("div", "growth-weak-head");
        const jpTitle = el("strong", "jp-text", entry.card.title);
        jpTitle.lang = "ja";
        titleLine.append(el("span", "verb-derivation-class", entry.card.level), jpTitle);
        info.append(titleLine, el("small", "growth-weak-summary", entry.card.summary || ""));
        const drillBtn = button("专攻", "btn growth-level-go");
        drillBtn.dataset.drillWeakGrammar = entry.card.id;
        drillBtn.disabled = !canDrillWeak || !entry.catalog?.size;
        drillBtn.setAttribute("aria-label", `靶向专攻语法卡：${entry.card.title}`);
        drillBtn.addEventListener("click", async () => {
          if (!startGrammarCard) return;
          if (await startGrammarCard(entry)) {
            dialog.close();
          }
        });
        row.append(info, drillBtn);
        wkGrid.append(row);
      }
      wkWrap.append(wkGrid);
      children.push(wkWrap);
    }

    const nextTarget = milestones.find((m) => !m.done);
    const advice = nextTarget
      ? `未来 7 天见效建议：优先冲刺「${nextTarget.title}」（当前 ${nextTarget.cur}/${nextTarget.goal}${nextTarget.unit}），每天 1 轮「今日微课」+ 5 题「干扰块进阶造句」，1–2 周内正确率与语感即可肉眼可见提升。`
      : "全部 6 项核心里程碑已点亮！建议每周做 1 次 JLPT 五维全真模考追踪提分，并向更高一阶稳步推进。";
    children.push(el("p", "growth-advice", advice));

    box.replaceChildren(...children);
    box.hidden = false;
  }

  function renderFiveDims(reviews) {
    const box = $("study-five-dims");
    if (!box) return;
    const dims = [
      { key: "particle", mode: "particles", label: "助词运用" },
      { key: "conjugation", mode: "conjugation", label: "动词活用" },
      { key: "block", mode: "assembly", label: "语块语序" },
      { key: "dialogue", mode: "dialogue", label: "情景对话" },
      { key: "passage", mode: "passage", label: "短文完形" },
    ];
    const counts = Object.fromEntries(dims.map((d) => [d.key, { ok: 0, total: 0 }]));
    for (const r of (reviews || []).slice(0, 400)) {
      if (!counts[r.category]) continue;
      counts[r.category].total += 1;
      if (r.is_correct) counts[r.category].ok += 1;
    }
    const practiced = dims.filter((d) => counts[d.key].total > 0);
    if (!practiced.length) {
      box.hidden = true;
      box.replaceChildren();
      return;
    }
    const weakest = practiced.reduce((min, d) => {
      const rate = counts[d.key].ok / counts[d.key].total;
      const minRate = counts[min.key].ok / counts[min.key].total;
      return rate < minRate ? d : min;
    }, practiced[0]);

    box.replaceChildren(el("h4", "five-dims-title", "五维能力均衡（近 400 题）"));
    for (const dim of dims) {
      const { ok, total } = counts[dim.key];
      const pct = total ? Math.round((ok / total) * 100) : 0;
      const row = el("div", "five-dims-row");
      row.dataset.dim = dim.key;
      if (dim.key === weakest.key && total >= 2 && pct < 85) row.dataset.weakest = "true";
      const meter = el("meter");
      meter.max = 100;
      meter.value = pct;
      meter.setAttribute("aria-label", `${dim.label}正确率 ${pct}%`);
      row.append(
        el("span", "five-dims-label", dim.label),
        meter,
        el("span", "five-dims-val", total ? `${pct}%（${ok}/${total}）` : "未练"),
      );
      if (jumpToMode) {
        const go = button("去补强", "btn five-dims-go");
        go.disabled = busy || !canStartMistake();
        go.addEventListener("click", () => {
          dialog.close();
          jumpToMode(dim.mode);
        });
        row.append(go);
      }
      box.append(row);
    }
    box.hidden = false;
  }

  function renderStats(stats) {
    lastStats = stats;
    $("study-streak").textContent = `连续练习 ${stats.streak_days} 天 · 累计作答 ${stats.total_reviews} 次`;
    const progress = LEVELS.map((level) => {
      const { mastered = 0, total = 0 } = stats.by_level[level] || {};
      const line = el("div", "study-progress-row");
      const reading = total ? `${mastered} / ${total} 已掌握` : "尚未练习";
      const meter = el("meter");
      meter.max = total || 1;
      meter.value = mastered;
      meter.setAttribute("aria-label", `${level} 已练考点的掌握进度`);
      line.append(el("strong", "", level), meter, el("span", "", reading));
      return line;
    });
    $("study-progress").replaceChildren(...progress);

    const activity = new Map(stats.active_days.map(({ day, cnt }) => [day, cnt]));
    const activityDetail = $("study-activity-detail");
    const todayCount = activity.get(stats.today) || 0;
    paintDailyGoal(todayCount);
    if (activityDetail) {
      activityDetail.textContent = todayCount
        ? `今天（${stats.today.slice(5)}）已作答 ${todayCount} 次 · 点任意日期可看当天统计`
        : "点任意日期可看当天作答次数";
    }
    renderHeatmap(stats);

    const entries = [...catalog().values()].map(([entry]) => entry);
    const groups = [];
    const canStart = !busy && canStartMistake();
    for (const [category, id] of [["particle", "study-particles"], ["conjugation", "study-verbs"]]) {
      const rows = stats.weak_by_category[category];
      const list = el("ol", "study-weak-list");
      const keys = [];
      for (const row of rows.slice(0, 5)) {
        const matches = entries.filter((entry) => entry.tag === row.tag && entry.category === category);
        const label = weaknessLabel(row, matches[0]);
        const rowKeys = [...new Set(matches.map(({ key }) => key))];
        const line = el("li");
        const info = el("div", "study-weak-info");
        info.append(el("span", "", label), el("small", "", `错 ${row.misses} / ${row.attempts}`));
        line.append(info);
        if (rowKeys.length && startSingleWeakness) {
          const drill = button("专项练", "btn study-weak-practice");
          drill.disabled = !canStart;
          drill.setAttribute("aria-label", `专项练：${label}`);
          drill.addEventListener("click", async () => {
            setBusy(true);
            const started = await startSingleWeakness(rowKeys, label);
            setBusy(false);
            if (started) dialog.close();
            else $("study-status").textContent = "暂时无法开始专项练习，请重试。";
          });
          line.append(drill);
        }
        list.append(line);
        keys.push(rowKeys);
      }
      $(id).replaceChildren(rows.length ? list : el("p", "", "暂无错题。"));
      groups.push(keys);
    }
    const ranked = [];
    for (let i = 0; i < 5; i += 1) {
      for (const keys of groups) {
        if (keys[i]?.length) ranked.push(keys[i]);
      }
    }
    focusKeys = [...new Set([...ranked.map(([first]) => first), ...ranked.flat()])].slice(0, 8);
    focus.disabled = !canStart || !focusKeys.length;
  }

  function renderItems(rows) {
    const items = playableCustomItems(rows);
    onCustom(items);
    const list = el("ul", "study-custom-list");
    for (const item of items) {
      const line = el("li");
      const summary = el("div");
      const sentence = el("strong", "jp-text", item.target_jp);
      sentence.lang = "ja";
      summary.append(el("small", "", `${item.level} · ${item.register === "formal" ? "正式" : "日常"}`),
        sentence, el("span", "", item.target_zh));
      const actions = el("div", "custom-actions");
      const practice = button("练这句");
      practice.dataset.action = "practice";
      practice.disabled = busy || !canStartMistake();
      practice.addEventListener("click", () => {
        if (startCustom(item)) dialog.close();
      });
      const del = button("删除", "btn btn-danger-ghost");
      del.dataset.action = "delete";
      del.disabled = busy;
      del.addEventListener("click", async () => {
        if (busy) return;
        if (del.dataset.confirm !== "1") {
          del.dataset.confirm = "1";
          del.textContent = "确认删除";
          return;
        }
        setBusy(true);
        try {
          await storage.deleteCustomItem(item.id);
          await refresh();
          formStatus.textContent = "已删除该自建句。";
        } catch {
          formStatus.textContent = "删除失败，请重试。";
        } finally {
          setBusy(false);
        }
      });
      actions.append(practice, del);
      line.append(summary, actions);
      list.append(line);
    }
    const content = items.length ? list : el("p", "", "还没有自建句子。");
    $("custom-list").replaceChildren(content);
  }

  function renderMistakes(reviews) {
    // Both storage clients return the most recent reviews first.
    const latest = new Map();
    const pending = [];
    const resolved = [];
    for (const review of reviews.slice(0, 200)) {
      const key = JSON.stringify([review.item_id, review.category]);
      if (!latest.has(key)) latest.set(key, { latestCorrect: Boolean(review.is_correct) });
      const state = latest.get(key);
      if (review.is_correct || state.lastWrong) continue;
      state.lastWrong = review;
      (state.latestCorrect ? resolved : pending).push(state);
    }
    const candidates = [...pending, ...resolved].slice(0, 20);
    pendingMistakes = [];
    const rows = candidates.map(({ lastWrong: review, latestCorrect }) => {
      const mistake = resolveMistake(review);
      const { item, prompt, card, entry } = mistake;
      if (!latestCorrect && entry) pendingMistakes.push(mistake);
      const row = el("li");
      row.dataset.itemId = review.item_id;
      row.dataset.category = review.category;
      const classification = review.tag.startsWith("verb_class__");
      const label = classification ? weaknessLabel(review, entry)
        : item?.contraction ? "口语缩约" : item?.rapid ? "独立速刷" : MISTAKE_CATEGORIES[review.category] || review.category;
      const scenario = item?.scenario || "旧记录中的题目";
      row.dataset.resolved = String(latestCorrect);
      const meta = el("div", "study-mistake-meta");
      const badge = el("span", "study-mistake-badge", latestCorrect ? "已订正" : "待订正");
      badge.dataset.resolved = row.dataset.resolved;
      meta.append(el("small", "", [review.level, label, classification || scenario === label ? "" : scenario]
        .filter(Boolean).join(" · ")), badge);
      row.append(meta);
      if (prompt) row.append(el("strong", "", prompt));
      const answers = el("p", "study-mistake-answers");
      answers.append(el("span", "study-mistake-chosen", `你上次填：${review.chosen || "（空）"}`),
        el("span", "study-mistake-expected", `→ 正确：${review.expected || "（空）"}`));
      row.append(answers);
      const actions = el("div", "study-mistake-actions");
      if (entry) {
        const retry = button("重练这题");
        retry.dataset.action = "retry-mistake";
        retry.disabled = busy || !canStartMistake();
        retry.addEventListener("click", () => {
          if (startMistake(mistake)) dialog.close();
        });
        actions.append(retry);
      }
      if (card) {
        const open = button("语法卡");
        open.dataset.grammarId = card.id;
        open.setAttribute("aria-haspopup", "dialog");
        open.addEventListener("click", () => openGrammar(card.id, open));
        actions.append(open);
      }
      if (actions.children.length) row.append(actions);
      return row;
    });
    const pendingCount = Math.min(pending.length, rows.length);
    const resolvedCount = rows.length - pendingCount;
    if (!rows.length) {
      mistakeSummary.textContent = "最近暂无错题记录。";
    } else if (!pendingCount) {
      mistakeSummary.textContent = `最近 ${resolvedCount} 道错题均已订正`;
    } else {
      mistakeSummary.textContent = `待订正 ${pendingCount} 道`
        + (resolvedCount ? ` · 已订正 ${resolvedCount} 道` : "");
    }
    const batchCount = Math.min(pendingMistakes.length, 12);
    mistakeBar.hidden = batchCount === 0 || !startMistakes;
    if (batchCount) {
      mistakeRetryAll.textContent = `集中订正待错题（${batchCount} 道）`;
      mistakeRetryAll.disabled = busy || !canStartMistake();
    }
    mistakeList.replaceChildren(...rows);
  }

  mistakeRetryAll.addEventListener("click", () => {
    if (busy || !pendingMistakes.length || !startMistakes) return;
    if (startMistakes(pendingMistakes.slice(0, 12))) dialog.close();
  });

  async function refresh() {
    if (loading) return;
    loading = true;
    focus.disabled = true;
    if (waitComfortReady) await waitComfortReady().catch(() => {});
    paintDailyGoal();
    renderBookmarks();
    renderVocabNotebook();
    $("study-status").textContent = "正在读取学习记录…";
    mistakeSummary.textContent = "正在读取错题…";
    mistakeList.replaceChildren();
    const [stats, items, reviews, srsCards] = await Promise.allSettled([
      storage.getStats(), storage.listCustomItems(), storage.getReviewLogs(1000), storage.getSrsCards(),
    ]);
    if (items.status === "fulfilled") renderItems(items.value);
    if (stats.status === "fulfilled") renderStats(stats.value);
    if (srsCards.status === "fulfilled") {
      const f = forecastReviews(srsCards.value);
      const node = $("study-forecast");
      if (node) {
        node.textContent = f.total
          ? `复习预报：今日到期 ${f.dueToday} · 明日 ${f.dueTomorrow} · 未来 7 天共 ${f.dueWeek} 项 · 已牢固掌握 ${f.mastered} 项`
          : "开始练习后，这里会自动预测未来 7 天的艾宾浩斯复习负荷。";
      }
      renderGrammarOverview(srsCards.value);
      renderLeeches(srsCards.value);
    }
    if (reviews.status === "fulfilled") {
      renderMistakes(reviews.value);
      renderFiveDims(reviews.value);
      renderWeeklyReport(
        reviews.value,
        srsCards.status === "fulfilled" ? srsCards.value : [],
        stats.status === "fulfilled" ? stats.value : null,
      );
      renderGrowthPanel(
        reviews.value,
        srsCards.status === "fulfilled" ? srsCards.value : [],
        stats.status === "fulfilled" ? stats.value : null,
      );
      const ret = summarizeRetention(reviews.value, 30);
      const avgR = srsCards.status === "fulfilled" ? averageRetrievability(srsCards.value) : null;
      const retNode = $("study-retention");
      if (retNode) {
        const base = ret.attempts
          ? `近 30 天累计作答 ${ret.attempts} 题 · 正确 ${ret.correct} 题 · 整体正确率 ${ret.accuracy}%`
          : "";
        retNode.textContent = base && avgR !== null
          ? `${base} · FSRS 预测当前记忆保留率 ${avgR}%`
          : base;
      }
    }
    else mistakeSummary.textContent = "暂时无法读取错题记录，重新打开可重试。";
    $("study-status").textContent = stats.status === "fulfilled" && items.status === "fulfilled"
      ? "" : "部分学习记录未能载入。关闭后重新打开可重试。";
    loading = false;
  }

  $("study-open").addEventListener("click", () => {
    if (busy) return;
    dialog.showModal();
    void refresh();
  });
  dialog.addEventListener("cancel", (event) => {
    if (busy) event.preventDefault();
  });

  focus.addEventListener("click", async () => {
    setBusy(true);
    const started = await startFocus(focusKeys);
    setBusy(false);
    if (started) dialog.close();
    else $("study-status").textContent = "暂时无法开始专项练习，请重试。";
  });

  leechRescueAll?.addEventListener("click", async () => {
    if (!leechKeys.length) return;
    setBusy(true);
    const started = await (startLeechRescue || startFocus)(leechKeys, "顽固错题急救");
    setBusy(false);
    if (started) dialog.close();
    else $("study-status").textContent = "暂时无法开始急救练习，请重试。";
  });

  $("custom-segment").addEventListener("click", () => {
    const field = $("custom-jp");
    const sentence = field.value.trim();
    if (!sentence || /[|｜]/.test(sentence)) return;
    try {
      field.value = suggestBlocks(sentence);
      formStatus.textContent = "请检查分块，需要时可手动移动分隔线。";
    } catch (error) {
      formStatus.textContent = error.message;
    }
  });
  customForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy || loading) return;
    const fields = new FormData(customForm);
    const values = JSON.stringify([...fields]);
    try {
      if (pendingCustom?.values !== values) pendingCustom = { item: customItemFromForm(fields), values };
    } catch (error) {
      formStatus.textContent = error.message;
      return;
    }
    setBusy(true);
    try {
      await storage.saveCustomItem(pendingCustom.item);
      pendingCustom = undefined;
      customForm.reset();
      formStatus.textContent = "已加入句库和今日复习。";
      await refresh();
    } catch {
      formStatus.textContent = "保存失败，请重试。";
    } finally {
      setBusy(false);
    }
  });

  function clearBackup() {
    backup = undefined;
    fileField.value = "";
    $("backup-confirmation").hidden = true;
  }

  dialog.addEventListener("close", () => {
    clearBackup();
    backupStatus.textContent = "";
    if (!$("leave-review").hidden) $("leave-review").focus({ preventScroll: true });
  });
  $("study-export").addEventListener("click", async () => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await storage.exportBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const download = el("a");
      download.href = url;
      download.download = "句块工房进度备份.json";
      download.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      backupStatus.textContent = "已发起备份下载。";
    } catch {
      backupStatus.textContent = "备份导出失败，请重试。";
    } finally {
      setBusy(false);
    }
  });

  $("study-import").addEventListener("click", () => fileField.click());
  fileField.addEventListener("change", async () => {
    const file = fileField.files[0];
    if (!file || busy) return;
    clearBackup();
    setBusy(true);
    try {
      if (file.size > BACKUP_LIMIT) throw new Error("备份超过 10 MB，无法导入。");
      const candidate = JSON.parse(await file.text());
      if (candidate?.schema_version !== 1 || !BACKUP_TABLES.every((name) => Array.isArray(candidate[name]))) {
        throw new Error("请选择句块工房导出的完整 JSON 备份。");
      }
      backup = candidate;
      backupStatus.textContent = "备份包含 " + candidate.review_logs.length + " 条作答、"
        + candidate.srs_cards.length + " 个复习考点、" + candidate.custom_items.length
        + " 条自建句。确认后将替换本机的学习进度，建议先导出当前进度。";
      $("backup-confirmation").hidden = false;
    } catch (error) {
      backupStatus.textContent = error instanceof SyntaxError ? "文件不是有效的 JSON。" : error.message;
    } finally {
      setBusy(false);
    }
  });
  $("study-heatmap-toggle")?.addEventListener("click", () => {
    heatmapRange = heatmapRange === 90 ? 14 : 90;
    renderHeatmap(lastStats);
  });
  $("vocab-shadow-all")?.addEventListener("click", () => {
    if (!openShadowVocab) return;
    dialog.close();
    openShadowVocab();
  });
  $("vocab-flashcard-start")?.addEventListener("click", () => {
    const saved = getVocabNotebook?.() || [];
    const stage = $("vocab-flashcard-stage");
    if (!saved.length || !stage) return;
    flashcardQueue = [...saved];
    flashcardFlipped = false;
    stage.hidden = false;
    renderFlashcard();
  });
  function downloadTextFile(filename, text, mime) {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = el("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  $("vocab-export-anki")?.addEventListener("click", () => {
    const saved = getVocabNotebook?.() || [];
    if (!saved.length) return;
    const clean = (s) => String(s || "").replace(/[\t\r\n]+/g, " ").trim();
    const lines = saved.map((e) => [clean(e.w), clean(e.r), clean(e.m), clean(e.lv || "JP")].join("\t"));
    downloadTextFile("句块工房生词本_Anki.tsv", `${lines.join("\n")}\n`, "text/tab-separated-values;charset=utf-8");
    $("study-status").textContent = `已导出 ${saved.length} 条生词为 Anki TSV 词卡。`;
  });
  $("mistakes-export-md")?.addEventListener("click", () => {
    if (!pendingMistakes.length) return;
    const lines = [
      `# 句块工房 · 待订正错题复习清单（共 ${pendingMistakes.length} 题）`,
      "",
      ...pendingMistakes.map((m, idx) => {
        const rev = m.review || {};
        const prompt = m.prompt || m.item?.target_zh || "";
        return [
          `## ${idx + 1}. [${rev.level || m.item?.level || "JP"}] ${m.item?.scenario || "情景练习"}`,
          prompt ? `- 题意：${prompt}` : "",
          `- 你的作答：${rev.chosen || "（空）"}`,
          `- 正确答案：**${rev.expected || m.item?.target_jp || ""}**`,
          "",
        ].filter(Boolean).join("\n");
      }),
    ];
    downloadTextFile("句块工房待订正错题.md", `${lines.join("\n")}\n`, "text/markdown;charset=utf-8");
    $("study-status").textContent = `已导出 ${pendingMistakes.length} 道待订正错题清单。`;
  });
  $("backup-cancel").addEventListener("click", () => {
    clearBackup();
    backupStatus.textContent = "已取消导入。";
  });
  $("backup-restore").addEventListener("click", async () => {
    if (!backup || busy || loading) return;
    setBusy(true);
    try {
      const { imported } = await storage.importBackup(backup);
      clearBackup();
      onRestore(imported.review_logs);
      await refresh();
      backupStatus.textContent = "恢复完成。已导入 " + imported.review_logs + " 条作答和 "
        + imported.custom_items + " 条自建句。";
    } catch {
      backupStatus.textContent = "无法恢复此备份，请检查文件。";
    } finally {
      setBusy(false);
    }
  });
}
