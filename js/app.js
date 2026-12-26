import { mountAssembly } from "./modes/assembly.js";
import { mountParticles } from "./modes/particles.js";
import { buildConjugationTable, mountConjugation } from "./modes/conjugation.js";
import { mountDialogue } from "./modes/dialogue.js";
import { mountPassage } from "./modes/passage.js";
import { buildContractionItems } from "./contractions.js";
import { renderQrSvg } from "./qrcode.js";
import { reviewTime, storage, timeoutSignal } from "./storage.js";
import { setupSpeech } from "./tts.js";
import {
  advanceReview, balanceByGrammar, boostScheduleForFastRecall, buildClassifyItems, buildRapidItems,
  buildRecentHistory, buildReviewQueue, cardKey, computeScaffoldLevel, conjugationTag, findLeeches, formatMemoryNote,
  isHesitantAnswer, itemFreshness, makeCatalog, matchesParticleSlot, matchesRapidClass, PARTICLE_FOCUSES,
  practiceTag, RAPID_CLASSES, RAPID_FORMS, recordRecentAnswer, scheduleAnswer, selectVariant,
  todayReviewCount, transitivePartner,
} from "./srs.js";
import { makePracticeId, playableCustomItems } from "./custom-items.js";
import { setupLibrary, setupStudy } from "./study.js";
import {
  detectSurfaceGrammar, grammarQueue, grammarStatus, linkGrammar, randomGrammarQueue, relatedGrammar, setupGrammar,
} from "./grammar.js";
import { CURRICULUM_STAGES, setupCurriculum } from "./curriculum.js";
import { setupShadowing } from "./shadowing.js";
import { buildWrongDiagnostic } from "./diagnostics.js";
import { setupCloudPanel } from "./cloud-panel.js";
import { canonical, PRACTICE_RESUME, practiceTrackKey } from "./sync-merge.js";

const $ = (id) => document.getElementById(id);
const form = $("practice");
const exercise = $("exercise");
const modeButtons = [...document.querySelectorAll("[data-mode]")];
const levelInputs = [...document.querySelectorAll('input[name="level"]')];
const registerInputs = [...document.querySelectorAll('input[name="register"]')];
const orderInputs = [...document.querySelectorAll('input[name="order"]')];
const modes = {
  assembly: { mount: mountAssembly, category: "block" },
  particles: { mount: mountParticles, category: "particle" },
  conjugation: { mount: mountConjugation, category: "conjugation" },
  dialogue: { mount: mountDialogue, category: "dialogue" },
  passage: { mount: mountPassage, category: "passage" },
};
const furiganaValues = [
  { key: "all", label: "全显", description: "全显示" },
  { key: "hard", label: "生词", description: "仅显示生词" },
  { key: "off", label: "关闭", description: "关闭" },
];
const SPEAKER_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Zm4 4a4 4 0 0 1 0 6"/></svg>';

let pack;
let mode = "assembly";
let particleVariant = "single";
let particleVariantTouched = false;
let particleVariantWrites = Promise.resolve();
let particleFocus = "all";
let particleFocusTouched = false;
let particleFocusWrites = Promise.resolve();
let particleInputMode = "choice";
let particleInputModeTouched = false;
let particleInputModeWrites = Promise.resolve();
let adaptiveScaffold = true;
let adaptiveScaffoldTouched = false;
let adaptiveScaffoldWrites = Promise.resolve();
let verbVariant = "sentence";
let rapidForm = "all";
let rapidClass = "all";
let specialVerbView = false;
const touchedRapidPreferences = new Set();
const specialReviewed = new Set();
let verbPreferenceWrites = Promise.resolve();
let inputMode = "choice";
let inputModeTouched = false;
let inputModeWrites = Promise.resolve();
let submodePreferenceRequest = 0;
let practiceOrder = "sequential";
let neutralHints = false;
let index = 0;
let poolKey = "";
let poolOrder = [];
let furigana = 0;
let furiganaTouched = false;
let furiganaWrites = Promise.resolve();
let blindListen = false;
let blindListenTouched = false;
let blindListenWrites = Promise.resolve();
let promptRevealed = true;
let themeMode = "light";
let themeTouched = false;
let themeWrites = Promise.resolve();
let fontScale = "normal";
let fontTouched = false;
let fontWrites = Promise.resolve();
let earlyReviewKeys = new Set();
let earlyReviewTouched = false;
let earlyReviewWrites = Promise.resolve();
let savedCount = 0;
let countRequest = 0;
let dueRequest = 0;
let current;
let mounted;
let result;
let initialResultCorrect = null;
let redoOnly = false;
let hintStep = 0;
let started;
let session;
let leaveReviewTimer;
let pendingSave;
let packRequest = 0;
let practiceTouched = false;
let syncedResume;
let trackRequest = 0;
let loadingTrack = false;
let failedTrack = false;
let globalResume;
const trackResumes = new Map();
let saving = false;
let startingReview = false;
let cards = new Map();
let cardsLoaded = false;
let customItems = [];
let recentHistory = buildRecentHistory();
let historyRefresh;
let dailyGoal = 15;
let dailyGoalTouched = false;
let dailyGoalWrites = Promise.resolve();
let bookmarks = [];
let bookmarksTouched = false;
let bookmarkWrites = Promise.resolve();
let grammarNotes = {};
let grammarNotesTouched = false;
let grammarNotesWrites = Promise.resolve();

function paintTodayCount() {
  const count = todayReviewCount(recentHistory);
  const badge = $("today-count");
  if (badge) {
    badge.hidden = count <= 0;
    badge.textContent = count > 0 ? `今日 ${count} 题` : "";
  }
  const goalBadge = $("today-goal-badge");
  if (goalBadge) {
    goalBadge.hidden = count <= 0;
    const reached = count >= dailyGoal;
    goalBadge.dataset.reached = String(reached);
    goalBadge.textContent = count > 0
      ? (reached ? `✓ 今日达标（${dailyGoal} 题）` : `目标 ${count}/${dailyGoal}`)
      : "";
  }
}

function isBookmarked(itemId, category) {
  return bookmarks.some((entry) => entry.id === itemId && entry.category === category);
}

function paintBookmarkButton() {
  const btn = $("bookmark-toggle");
  if (!btn) return;
  if (!current) {
    btn.hidden = true;
    return;
  }
  const category = modes[currentMode()].category;
  const starred = isBookmarked(current.id, category);
  btn.hidden = false;
  btn.setAttribute("aria-pressed", String(starred));
  btn.setAttribute("aria-label", starred ? "取消收藏本题" : "收藏本题");
  btn.textContent = starred ? "★ 已收藏" : "☆ 收藏";
}

function saveBookmarks(next) {
  bookmarks = next.slice(0, 120);
  bookmarksTouched = true;
  paintBookmarkButton();
  bookmarkWrites = bookmarkWrites.then(() => storage.setMeta("bookmarked_items", bookmarks)).catch(() => {});
}

function saveGrammarNote(cardId, text) {
  const cleaned = String(text || "").trim().slice(0, 120);
  const next = { ...grammarNotes };
  if (cleaned) next[cardId] = cleaned;
  else delete next[cardId];
  grammarNotes = next;
  grammarNotesTouched = true;
  grammarNotesWrites = grammarNotesWrites.then(() => storage.setMeta("grammar_notes", grammarNotes)).catch(() => {});
}

function toggleCurrentBookmark() {
  if (!current) return;
  const category = modes[currentMode()].category;
  if (isBookmarked(current.id, category)) {
    saveBookmarks(bookmarks.filter((entry) => !(entry.id === current.id && entry.category === category)));
  } else {
    saveBookmarks([{ id: current.id, category, saved_at: new Date().toISOString() }, ...bookmarks]);
  }
}

function refreshRecentHistory(signal = timeoutSignal(1500)) {
  const refresh = { savedAnswers: [] };
  historyRefresh = refresh;
  refresh.done = storage.getReviewLogs(2000, { signal }).then((reviews) => {
    if (historyRefresh !== refresh) return;
    const history = buildRecentHistory(reviews);
    for (const review of refresh.savedAnswers) recordRecentAnswer(history, review);
    recentHistory = history;
    paintTodayCount();
  }).catch(() => {}).finally(() => {
    if (historyRefresh === refresh) historyRefresh = undefined;
  });
  return refresh.done;
}

async function waitForRecentHistory() {
  while (historyRefresh) await historyRefresh.done;
}

function allItems() {
  return [...pack.items, ...customItems];
}

function fullCatalog() {
  return practiceCatalog(new Set(levelInputs.map(({ value }) => value)));
}

function practiceCatalog(levels, register) {
  return makeCatalog(allItems(), pack.dialogues, levels, register, { ...pack, rapidItems: pack.rapidCatalogItems });
}

function selectedScope() {
  return {
    levels: new Set(levelInputs.filter((input) => input.checked).map((input) => input.value)),
    register: registerInputs.find((input) => input.checked).value,
  };
}

function reviewEntry() {
  return session?.queue[session.cursor];
}

function currentMode() {
  return reviewEntry()?.mode || mode;
}

function isSpecialVerbPractice() {
  return mode === "conjugation" && (verbVariant === "classify" || verbVariant === "contraction"
    || (verbVariant === "rapid" && (rapidForm !== "all" || rapidClass !== "all")));
}

function historyOnlyPractice() {
  return isSpecialVerbPractice() || (mode === "particles" && particleFocus !== "all");
}

function writeVerbPreference(key, value) {
  verbPreferenceWrites = verbPreferenceWrites.then(() => storage.setMeta(key, value)).catch(() => {});
}

function rememberSpecialVerbView() {
  const active = isSpecialVerbPractice();
  if (active || specialVerbView) {
    writeVerbPreference("verb_special_view", active ? { variant: verbVariant, levels: [...selectedScope().levels] } : null);
  }
  specialVerbView = active;
}

function trackScope() {
  const { levels, register } = selectedScope();
  return {
    category: modes[mode].category, levels: [...levels], register, order: practiceOrder,
    track_suffix: mode === "conjugation" && verbVariant === "rapid" ? "rapid" : undefined,
  };
}

function updateNavigation() {
  const busy = startingReview || Boolean(pendingSave);
  $("start-daily-lesson").disabled = !pack || busy || loadingTrack || failedTrack;
  $("start-review").disabled = !pack || busy || loadingTrack || failedTrack;
  $("jump-to-resume").disabled = busy;
  $("study-open").disabled = !pack || busy || loadingTrack || failedTrack;
  $("library-open").disabled = !pack || busy || loadingTrack || failedTrack || Boolean(session);
  $("path-open").disabled = !pack?.grammarLinks?.length || loadingTrack || failedTrack;
  $("grammar-open").disabled = !pack?.grammarLinks?.length || loadingTrack || failedTrack;
  $("random-grammar").hidden = Boolean(session);
  $("random-grammar").disabled = !pack?.grammarLinks?.length || busy || loadingTrack || failedTrack;
  $("register-drill").hidden = Boolean(session);
  $("register-drill").disabled = !pack?.practiceItems?.length || busy || loadingTrack || failedTrack;
  $("session-again").disabled = busy;
  $("session-retry-wrong").disabled = busy;
  $("session-shadowing").disabled = busy;
  $("session-return").disabled = busy;
  grammar.updateNavigation();
  curriculum?.updateNavigation();
  $("leave-review").disabled = busy;
  $("show-hint").disabled = busy;
  const redoBtn = $("feedback").querySelector('[data-action="redo-current"]');
  if (redoBtn) redoBtn.disabled = busy;
  for (const control of [...modeButtons, ...levelInputs, ...registerInputs, ...orderInputs]) control.disabled = busy;
  for (const control of $("submodes").querySelectorAll("button")) control.disabled = busy;
}

function el(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(text, className = "btn") {
  const node = el("button", className, text);
  node.type = "button";
  return node;
}

function appendReading(parent, { text, ruby, hard, parts }) {
  if (parts) {
    for (const part of parts) appendReading(parent, part);
    return;
  }
  if (!ruby || ruby === text) {
    parent.append(text);
    return;
  }

  // Shared kana at either end already show their own reading.
  let left = 0;
  let right = 0;
  while (left < Math.min(text.length, ruby.length) && text[left] === ruby[left]) left += 1;
  while (right < Math.min(text.length, ruby.length) - left && text.at(-right - 1) === ruby.at(-right - 1)) right += 1;
  const annotation = el("rt", "", ruby.slice(left, ruby.length - right));
  if (hard) annotation.dataset.hard = "1";
  const annotated = el("ruby", "", text.slice(left, text.length - right));
  annotated.append(annotation);
  parent.append(text.slice(0, left), annotated, text.slice(text.length - right));
}

function japanese(block, className = "") {
  const node = el("span", className ? `jp-text ${className}` : "jp-text");
  node.lang = "ja";
  appendReading(node, block);
  return node;
}

function shuffle(values) {
  const output = [...values];
  for (let end = output.length - 1; end > 0; end -= 1) {
    const other = Math.floor(Math.random() * (end + 1));
    [output[end], output[other]] = [output[other], output[end]];
  }
  return output;
}

function makeSpeakButton(getTextFn, label = "朗读", rate = 1) {
  const node = button("", "btn speak-inline");
  node.setAttribute("aria-label", label);
  node.title = label;
  node.innerHTML = rate < 1 ? `${SPEAKER_SVG}<span class="speak-tag">慢</span>` : SPEAKER_SVG;
  node.addEventListener("click", () => {
    const text = getTextFn();
    if (!text) return;
    if (!speech.speak(text, rate, { sourceButton: node })) {
      speech.refresh();
      $("tts-dialog").showModal();
    }
  });
  return node;
}

function autoSpeak(text) {
  if (speech.isAutoSpeak()) speech.speak(text, 1, { interactive: false });
}

function autoListen(text) {
  if (blindListen && text && speech.hasVoice()) speech.speak(text, 1, { interactive: false });
}

function paintTheme() {
  const dark = themeMode === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#181a1f" : "#f7f5f0");
  const btn = $("theme-toggle");
  if (btn) {
    btn.setAttribute("aria-pressed", String(dark));
    btn.textContent = dark ? "日间" : "夜读";
    btn.setAttribute("aria-label", dark ? "当前护眼夜读，点击切回日间暖纸" : "当前日间暖纸，点击切换护眼夜读");
  }
}

function paintFontScale() {
  const large = fontScale === "large";
  document.documentElement.dataset.font = large ? "large" : "normal";
  const btn = $("font-toggle");
  if (btn) {
    btn.setAttribute("aria-pressed", String(large));
    btn.textContent = large ? "标准字" : "大字";
    btn.setAttribute("aria-label", large ? "当前大字模式，点击恢复标准字号" : "当前标准字号，点击切换大字模式");
  }
}

function saveEarlyReviewKeys() {
  earlyReviewTouched = true;
  const list = [...earlyReviewKeys].slice(-120);
  earlyReviewWrites = earlyReviewWrites.then(() => storage.setMeta("early_review_keys", list)).catch(() => {});
}

function paintBlindListen() {
  const btn = $("blind-listen-toggle");
  if (!btn) return;
  btn.setAttribute("aria-pressed", String(blindListen));
  btn.setAttribute("aria-label", `盲听模式，目前${blindListen ? "开启" : "关闭"}`);
  $("blind-listen-label").textContent = blindListen ? "开" : "关";
}

function applyPromptBlindState(hasPrompt) {
  const activeMode = currentMode();
  const hideForBlind = hasPrompt && activeMode !== "dialogue" && blindListen && !promptRevealed && !result;
  $("dialogue").hidden = !hasPrompt || hideForBlind;
  $("dialogue-meaning").hidden = !hasPrompt || hideForBlind;
  $("prompt-reveal").hidden = !hideForBlind;
  if (hideForBlind) {
    $("prompt-grammar-hints").hidden = true;
  } else if (hasPrompt && activeMode !== "dialogue") {
    $("prompt-grammar-hints").hidden = !$("prompt-grammar-hints").children.length;
  }
}

function showSubmodes() {
  const registerFilter = $("register-filter");
  if (registerFilter) {
    registerFilter.hidden = Boolean(session) || (mode === "conjugation" && (verbVariant === "rapid" || verbVariant === "classify" || verbVariant === "contraction"));
  }
  const submodes = $("submodes");
  submodes.replaceChildren();
  submodes.hidden = Boolean(session) || (mode !== "particles" && mode !== "conjugation");
  if (submodes.hidden) return;

  function group(parent, label, entries, active, choose, changeTrack = false, className = "pills") {
    const container = el("div", className);
    container.setAttribute("role", "group");
    container.setAttribute("aria-label", label);
    for (const [value, name] of entries) {
      const control = button(name);
      control.dataset.setting = value;
      control.setAttribute("aria-pressed", String(value === active));
      control.addEventListener("click", () => {
        if (value === active) return;
        choose(value);
        if (changeTrack) {
          rememberSpecialVerbView();
          void switchTrack();
        } else showQuestion();
        if (document.activeElement?.id !== "verb-answer") {
          submodes.querySelector(`[aria-label="${label}"] [data-setting="${value}"]`)?.focus({ preventScroll: true });
        }
      });
      container.append(control);
    }
    parent.append(container);
    if (className === "rapid-slice") {
      const selected = container.querySelector('[aria-pressed="true"]');
      const right = selected.getBoundingClientRect().right - container.getBoundingClientRect().right;
      if (right > 0) container.scrollLeft = right + 2;
    }
  }

  if (mode === "particles") {
    const row = el("div", "verb-mode-row");
    group(row, "填空方式", [["single", "单空"], ["multi", "多空"]], particleVariant,
      (value) => {
        particleVariant = value;
        particleVariantTouched = true;
        particleVariantWrites = particleVariantWrites.then(() => storage.setMeta("particle_variant", value)).catch(() => {});
      });
    group(row, "助词作答", [["choice", "四选一"], ["typing", "手打回忆"]], particleInputMode,
      (value) => {
        particleInputMode = value;
        particleInputModeTouched = true;
        particleInputModeWrites = particleInputModeWrites.then(() => storage.setMeta("particle_input_mode", value)).catch(() => {});
      }, false, "pills verb-input-group");
    const guide = button("助词速查");
    guide.id = "particle-guide-open";
    guide.setAttribute("aria-haspopup", "dialog");
    guide.addEventListener("click", () => {
      guide.focus({ preventScroll: true });
      $("particle-guide-dialog").showModal();
    });
    row.append(guide);
    submodes.append(row);
    group(submodes, "助词聚焦", Object.entries(PARTICLE_FOCUSES).map(([key, { label }]) => [key, label]), particleFocus,
      (value) => {
        particleFocus = value;
        particleFocusTouched = true;
        particleFocusWrites = particleFocusWrites.then(() => storage.setMeta("particle_focus", value)).catch(() => {});
      }, true, "rapid-slice");
  }
  if (mode === "conjugation") {
    const row = el("div", "verb-mode-row");
    group(row, "练习方式", [["sentence", "句中活用"], ["classify", "动词分类"], ["rapid", "独立速刷"], ["contraction", "口语缩约"]], verbVariant,
      (value) => { verbVariant = value; }, true);
    if (verbVariant !== "classify") {
      group(row, "作答方式", [["choice", "四选一"], ["typing", "直接输入"]], inputMode,
        (value) => {
          inputMode = value;
          inputModeTouched = true;
          inputModeWrites = inputModeWrites.then(() => storage.setMeta("verb_input_mode", value)).catch(() => {});
        }, false, "pills verb-input-group");
    }
    const guide = button("变形速查");
    guide.id = "verb-guide-open";
    guide.setAttribute("aria-haspopup", "dialog");
    guide.addEventListener("click", () => {
      guide.focus({ preventScroll: true });
      $("verb-guide-dialog").showModal();
    });
    row.append(guide);
    submodes.append(row);
    if (verbVariant === "classify") return;
    if (verbVariant === "rapid") {
      group(submodes, "形态聚焦", Object.entries(RAPID_FORMS).map(([key, { label }]) => [key, label]), rapidForm,
        (value) => {
          rapidForm = value;
          touchedRapidPreferences.add("form");
          writeVerbPreference("verb_rapid_form", value);
        }, true, "rapid-slice");
      group(submodes, "词类与音变", Object.entries(RAPID_CLASSES), rapidClass,
        (value) => {
          rapidClass = value;
          touchedRapidPreferences.add("class");
          writeVerbPreference("verb_rapid_class", value);
        }, true, "rapid-slice");
    }
  }
}

function updateCheckButton() {
  const hiddenByMode = Boolean(!result && mounted?.hidesCheckButton?.());
  $("check-answer").hidden = Boolean(result) || hiddenByMode;
  $("check-answer").disabled = Boolean(result) || !mounted?.ready();
}

function orderedPool(available, savedOrder) {
  if (practiceOrder !== "random") return available;
  const scope = trackScope();
  const key = historyOnlyPractice()
    ? (mode === "particles"
      ? ["particles", particleFocus, ...scope.levels, scope.register].join(":")
      : [verbVariant, rapidForm, rapidClass, ...scope.levels].join(":"))
    : practiceTrackKey(scope);
  const byId = new Map(available.map((item) => [item.id, item]));
  if (key !== poolKey || poolOrder.length !== available.length || poolOrder.some((id) => !byId.has(id))) {
    const sentences = scope.category !== "dialogue"
      && !(scope.category === "conjugation" && verbVariant !== "sentence");
    const priorOrder = savedOrder || (key === poolKey ? poolOrder : []);
    // A pre-v15 queue still contains retired drills. Rebuild it against the current catalog.
    const retiredDrills = sentences && priorOrder.some((id) => id.includes("_drill_") && !byId.has(id));
    const remembered = new Set(retiredDrills ? [] : priorOrder.filter((id) => byId.has(id)));
    const now = Date.now();
    const retryIds = [], freshIds = [], cooled = [];
    for (const id of byId.keys()) {
      if (remembered.has(id)) continue;
      const freshness = itemFreshness(recentHistory, id, scope.category, { now });
      if (freshness.needsRetry) retryIds.push(id);
      else if (freshness.cooled) cooled.push({ id, at: freshness.lastPracticedAt });
      else freshIds.push(id);
    }
    poolKey = key;
    const freshOrder = sentences
      ? balanceByGrammar(freshIds.map((id) => byId.get(id)), { shuffle }).map(({ id }) => id)
      : shuffle(freshIds);
    poolOrder = [...remembered, ...shuffle(retryIds), ...freshOrder,
      ...cooled.sort((a, b) => a.at - b.at).map(({ id }) => id)];
  }
  return poolOrder.map((id) => byId.get(id));
}

function nextFreshIndex(available, startIndex, category, prioritizeWrong = false) {
  if (!available.length) return 0;
  const now = Date.now();
  const base = startIndex % available.length;
  let fresh;
  for (let offset = 0; offset < available.length; offset += 1) {
    const candidate = (base + offset) % available.length;
    const freshness = itemFreshness(recentHistory, available[candidate].id, category, { now });
    if (prioritizeWrong && freshness.needsRetry && !specialReviewed.has(available[candidate].id)) return candidate;
    if (!freshness.cooled) {
      if (!prioritizeWrong) return candidate;
      fresh ??= candidate;
    }
  }
  return fresh ?? base;
}

function advancePractice() {
  const historyOnly = historyOnlyPractice();
  if (historyOnly && current) specialReviewed.add(current.id);
  index = nextFreshIndex(practicePool(mode, selectedScope()), index + 1, modes[mode].category, historyOnly);
}

function practicePool(activeMode, { levels, register }, savedOrder) {
  if (activeMode === "passage") {
    return orderedPool((pack.passages || []).filter((item) => levels.has(item.level)
      && (register === "all" || item.register === register)), savedOrder);
  }
  if (activeMode === "conjugation" && verbVariant === "contraction") {
    return orderedPool((pack.contractionItems || []).filter((item) => levels.has(item.level)), savedOrder);
  }
  if (activeMode === "conjugation" && verbVariant === "rapid") {
    const source = pack.rapidPools.get(rapidForm);
    return orderedPool(source.filter((item) => levels.has(item.level)
      && matchesRapidClass(pack.lexemes.get(item.verb_slot.base_id), rapidClass)), savedOrder);
  }
  if (activeMode === "conjugation" && verbVariant === "classify") {
    return orderedPool(pack.classifyItems.filter((item) => levels.has(item.level)), savedOrder);
  }
  const source = activeMode === "dialogue" ? pack.dialogues : [...pack.practiceItems, ...customItems];
  const available = source.filter((item) => levels.has(item.level)
    && (register === "all" || item.register === register)
    && (activeMode !== "particles" || item.particle_slots?.some((slot) => matchesParticleSlot(slot, particleFocus)))
    && (activeMode !== "conjugation" || item.verb_slot));
  return orderedPool(available, savedOrder);
}

function emptyPracticeMessage(levels) {
  if (!levels.size) return "请先选一个级别。";
  if (mode === "particles" && particleFocus !== "all") {
    return `当前筛选下暂无「${PARTICLE_FOCUSES[particleFocus].label}」助词题，换个级别或语体试试。`;
  }
  if (mode !== "conjugation" || verbVariant !== "rapid") return "这个筛选下暂无练习。";
  const { label, level } = RAPID_FORMS[rapidForm];
  if (level && !levels.has(level)) return `当前级别下没有「${label}」变形，勾上 ${level} 即可开练。`;
  return "当前筛选下没有匹配的变形，换个形态、词类或级别试试。";
}

function resetLeaveReview() {
  clearTimeout(leaveReviewTimer);
  const leave = $("leave-review");
  delete leave.dataset.confirm;
  leave.textContent = session && !reviewEntry() ? "返回练习" : "退出复习";
}

function renderSessionSummary(activeSession) {
  const box = $("session-summary");
  box.replaceChildren();
  const stats = activeSession?.stats;
  if (!stats || !stats.firstAttempts) {
    box.hidden = true;
    return;
  }
  const pct = Math.round((stats.firstCorrect / stats.firstAttempts) * 100);
  const scoreRow = el("div", "summary-score");
  const meter = el("meter");
  meter.max = stats.firstAttempts;
  meter.value = stats.firstCorrect;
  meter.setAttribute("aria-label", "本轮首答正确率");
  scoreRow.append(
    el("strong", "", activeSession.mockExam
      ? `综合得分 ${pct}%（${stats.firstCorrect} / ${stats.firstAttempts}）`
      : `首答正确 ${stats.firstCorrect} / ${stats.firstAttempts} 题（${pct}%）`),
    meter,
  );
  box.append(scoreRow);
  if (activeSession.mockExam && stats.byCategory) {
    const verdict = pct >= 85
      ? "稳步过关！该阶段核心语感已扎实，可以放心进入下一阶段。"
      : pct >= 65
        ? "基本过关！建议一键订正下方错题，再刷一组易混辨析巩固。"
        : "发现几处关键短板，建议先订正本卷错题，再回「学习路径」逐阶打牢。";
    box.append(el("p", "exam-verdict", verdict));
    const names = { block: "语块拼装", particle: "助词卡扣", conjugation: "动词活用", dialogue: "情景对话" };
    const breakdown = el("div", "exam-breakdown");
    for (const [cat, label] of Object.entries(names)) {
      const c = stats.byCategory[cat];
      if (!c?.total) continue;
      const chip = el("span", "exam-cat-chip", `${label} ${c.ok}/${c.total}`);
      chip.dataset.ok = String(c.ok === c.total);
      breakdown.append(chip);
    }
    box.append(breakdown);
  }
  if (stats.wrongEntries.length) {
    box.append(el("p", "summary-wrong-title", `本轮需要巩固（${stats.wrongEntries.length} 项）`));
    const list = el("ul", "summary-mistakes");
    for (const wrong of stats.wrongEntries.slice(0, 6)) {
      const li = el("li");
      const info = el("div", "summary-mistake-info");
      info.append(el("small", "", wrong.scenario), el("span", "", wrong.prompt));
      li.append(info);
      if (wrong.card) {
        const open = button(wrong.card.title, "btn grammar-chip");
        open.lang = "ja";
        open.dataset.grammarId = wrong.card.id;
        open.setAttribute("aria-haspopup", "dialog");
        open.addEventListener("click", () => grammar.open(wrong.card.id, open));
        li.append(open);
      }
      list.append(li);
    }
    box.append(list);
  } else {
    box.append(el("p", "summary-perfect", "本轮全部一次答对，节奏很稳！"));
  }
  box.hidden = false;
}

function resetHint() {
  hintStep = 0;
  const box = $("hint-box");
  box.hidden = true;
  box.replaceChildren();
  const btn = $("show-hint");
  btn.textContent = "思路提示";
  const available = !result && Boolean(mounted?.hint) && (mounted.canHint ? mounted.canHint() : true);
  btn.hidden = !available;
}

function activeCardForCurrent(activeMode) {
  const entry = reviewEntry();
  if (entry?.key) return cards.get(entry.key) || null;
  if (!current || current.custom || current.classify || current.contraction) return null;
  const category = modes[activeMode]?.category;
  if (!category || category === "passage") return null;
  let tag = null;
  if (category === "conjugation" && current.verb_slot) {
    const word = pack.lexemes.get(current.verb_slot.base_id);
    if (word) tag = conjugationTag(current.verb_slot.target_form, word);
  } else if (Array.isArray(current.grammar_tags) && current.grammar_tags.length) {
    tag = practiceTag(current, category);
  }
  if (!tag) return null;
  return cards.get(cardKey(current.level, category, tag)) || null;
}

function mountCurrentExercise(activeMode, { bypassScaffold = false } = {}) {
  const classify = Boolean(current.classify);
  const rapid = Boolean(current.rapid);
  const contraction = Boolean(current.contraction);
  const card = (!bypassScaffold && adaptiveScaffold && !current.custom && !classify && !contraction && activeMode !== "passage")
    ? activeCardForCurrent(activeMode)
    : null;
  const scaffoldLevel = computeScaffoldLevel(card);

  const effectiveNeutral = activeMode === "assembly"
    ? (neutralHints || scaffoldLevel >= 1)
    : neutralHints;
  const autoHidColors = activeMode === "assembly" && !neutralHints && scaffoldLevel >= 1;
  const effectiveParticleInput = activeMode === "particles"
    ? (particleInputMode === "typing" || scaffoldLevel >= 2 ? "typing" : "choice")
    : particleInputMode;
  const autoParticleTyping = activeMode === "particles" && particleInputMode !== "typing" && scaffoldLevel >= 2;
  const effectiveVerbInput = activeMode === "conjugation" && !classify
    ? (inputMode === "typing" || scaffoldLevel >= 2 ? "typing" : "choice")
    : inputMode;
  const autoVerbTyping = activeMode === "conjugation" && !classify && inputMode !== "typing" && scaffoldLevel >= 2;

  const banner = $("scaffold-banner");
  if (banner) {
    banner.replaceChildren();
    const note = autoHidColors
      ? "熟练度进阶 · 已自动隐藏语分颜色"
      : autoParticleTyping
        ? "熟练度进阶 · 本考点升阶为手打回忆"
        : autoVerbTyping
          ? "熟练度进阶 · 本考点升阶为直接输入变形"
          : "";
    banner.hidden = !note;
    if (note) {
      banner.append(el("span", "scaffold-note", note));
      const restoreBtn = button("本题还原", "btn scaffold-action");
      restoreBtn.dataset.action = "scaffold-restore";
      restoreBtn.addEventListener("click", () => {
        if (!result) mountCurrentExercise(activeMode, { bypassScaffold: true });
      });
      const offBtn = button("关闭自动升阶", "btn scaffold-action");
      offBtn.dataset.action = "scaffold-disable";
      offBtn.addEventListener("click", () => {
        adaptiveScaffold = false;
        adaptiveScaffoldTouched = true;
        adaptiveScaffoldWrites = adaptiveScaffoldWrites.then(() => storage.setMeta("adaptive_scaffold", false)).catch(() => {});
        if (!result) mountCurrentExercise(activeMode, { bypassScaffold: true });
      });
      banner.append(restoreBtn, offBtn);
    }
  }

  const content = el("div");
  exercise.replaceChildren(content);
  mounted = modes[activeMode].mount(content, current, {
    el, button, japanese, shuffle,
    changed: updateCheckButton,
    onHintReset: resetHint,
    speakButton: makeSpeakButton,
    autoSpeak,
    autoListen,
    blindListen,
    promptGrammar: renderPromptGrammar,
    neutralHints: effectiveNeutral,
    onToggleHints(next) {
      neutralHints = next;
      void storage.setMeta("assembly_neutral_hints", next).catch(() => {});
    },
    variant: activeMode === "particles" ? (session ? "single" : particleVariant)
      : classify ? "classify" : contraction ? "contraction" : rapid ? "rapid" : "sentence",
    particleFocus: session ? "all" : particleFocus,
    particleInputMode: effectiveParticleInput,
    inputMode: effectiveVerbInput,
    lexemes: pack.lexemes,
    cards,
    recentHistory,
  });
  started = performance.now();
  resetHint();
  updateCheckButton();
  if (activeMode === "conjugation" && effectiveVerbInput === "typing"
      && window.matchMedia?.("(pointer: fine)")?.matches && !document.querySelector("dialog[open]")) {
    exercise.querySelector("#verb-answer")?.focus({ preventScroll: true });
  }
}

function showQuestion() {
  if (!pack || (!session && (loadingTrack || failedTrack))) return;
  const scope = selectedScope();
  const entry = reviewEntry();
  const activeMode = currentMode();
  const available = session ? (entry ? [entry.item] : []) : practicePool(activeMode, scope);

  mounted = null;
  result = null;
  initialResultCorrect = null;
  redoOnly = false;
  resetHint();
  $("jump-to-resume").hidden = !syncedResume || Boolean(session || pendingSave);
  $("feedback").hidden = true;
  $("feedback").replaceChildren();
  $("save-status").textContent = "";
  $("next-question").hidden = true;
  $("retry-save").hidden = true;
  $("check-answer").hidden = false;
  $("check-answer").textContent = activeMode === "dialogue" ? "确认最后一句" : "检查答案";
  $("empty-panel").hidden = available.length > 0;
  $("session-again").hidden = Boolean(available.length || !(session?.randomGrammar || session?.registerSwap || session?.mockExam || session?.dailyLesson));
  if (session?.mockExam) $("session-again").textContent = "再测一套";
  else if (session?.dailyLesson) $("session-again").textContent = "再来一组微课";
  else $("session-again").textContent = "再来一轮";
  const completedSession = Boolean(session && !available.length);
  const wrongCount = completedSession ? (session.stats?.wrongEntries.length || 0) : 0;
  $("session-retry-wrong").hidden = !wrongCount;
  if (wrongCount) $("session-retry-wrong").textContent = `只重练本轮错题（${wrongCount}）`;
  const hasShadowable = completedSession && session.queue.some(({ item }) => item?.target_jp && !item.rounds);
  $("session-shadowing").hidden = !hasShadowable;
  if (hasShadowable) {
    $("session-shadowing").textContent = wrongCount ? "磨耳朵听本轮错题与句子" : "磨耳朵听本轮句子";
  }
  $("session-return").hidden = !completedSession;
  if (completedSession) renderSessionSummary(session);
  else {
    $("session-summary").hidden = true;
    $("session-summary").replaceChildren();
  }
  form.hidden = available.length === 0;
  $("mode-picker").hidden = Boolean(session);
  $("practice-filters").hidden = Boolean(session);
  $("start-daily-lesson").hidden = Boolean(session);
  $("start-review").hidden = Boolean(session);
  $("leave-review").hidden = !session;
  resetLeaveReview();
  showSubmodes();
  updateNavigation();

  if (!available.length) {
    current = null;
    $("load-message").textContent = session
      ? (session.mockExam ? `${session.label}完成。` : (session.randomGrammar || session.registerSwap) ? "本轮练习完成。" : "本轮复习完成。")
      : emptyPracticeMessage(scope.levels);
    if (session) {
      const unit = (session.randomGrammar || session.registerSwap || session.mockExam) ? "道题" : session.label === "语法专项" ? "道专项题" : "个考点";
      $("review-status").textContent = `已完成 ${session.initialCount} ${unit}`;
    }
    $("retry-load").hidden = true;
    return;
  }

  if (!session) index %= available.length;
  current = entry?.slot ? { ...entry.item, particle_slots: [entry.slot] } : available[session ? 0 : index];
  $("scene").textContent = `${current.level} · ${current.scenario}`;
  $("position").textContent = session ? `${session.cursor + 1} / ${session.queue.length}` : `${index + 1} / ${available.length}`;
  paintBookmarkButton();
  if (session) {
    $("review-status").textContent = entry.retry
      ? "错题回炉 · 再练一次"
      : entry.lessonPhase
        ? `${session.label} · ${entry.lessonPhase}`
        : session.label || `到期 ${session.dueCount} · 新学 ${session.newCount}`;
  }
  const registerLabel = $("register-label");
  const rapid = Boolean(current.rapid);
  const classify = Boolean(current.classify);
  const contraction = Boolean(current.contraction);
  $("scene").textContent = activeMode === "passage"
    ? `${current.level} · ${current.genre || "短文完形"}`
    : `${current.level} · ${current.scenario}`;
  registerLabel.hidden = classify || rapid || contraction;
  registerLabel.dataset.register = current.register;
  registerLabel.textContent = current.register === "formal" ? "正式" : "日常";
  const registerSwapPair = session?.registerSwap && current.pair_id ? pack.byId.get(current.pair_id) : null;
  const hideDialogue = !registerSwapPair && (classify || rapid || contraction || current.custom || !current.dialogue_prompt?.jp);
  $("prompt").hidden = activeMode === "dialogue" || activeMode === "passage";
  $("dialogue-row").hidden = hideDialogue;
  $("dialogue").hidden = hideDialogue;
  $("prompt-speak").hidden = hideDialogue;
  $("prompt-speak-slow").hidden = hideDialogue;
  $("dialogue-meaning").hidden = hideDialogue;
  if (activeMode !== "dialogue" && activeMode !== "passage") {
    if (registerSwapPair) {
      $("dialogue").replaceChildren(...registerSwapPair.blocks.map((block) => japanese(block)));
      const fromLabel = registerSwapPair.register === "formal" ? "正式敬体" : "日常简体";
      const toLabel = current.register === "formal" ? "正式敬体" : "日常简体";
      $("dialogue-meaning").textContent = `参考句（${fromLabel}）：${registerSwapPair.target_zh}`;
      renderPromptGrammar($("prompt-grammar-hints"), "", current.target_jp, []);
      promptRevealed = !blindListen;
      applyPromptBlindState(true);
      if (blindListen) autoListen(registerSwapPair.target_jp);
      $("target").textContent = `把上面的「${fromLabel}」改写成「${toLabel}」`;
    } else {
      const prompt = current.dialogue_prompt;
      $("dialogue").replaceChildren(...(prompt ? [japanese({ text: prompt.jp, parts: prompt.parts })] : []));
      $("dialogue-meaning").textContent = prompt?.zh || "";
      const grammarItem = pack.byId.get(current.id) || current;
      const mainCards = hideDialogue ? [] : relatedGrammar(pack.grammarLinks, grammarItem, modes[activeMode].category,
        { limit: Infinity });
      renderPromptGrammar($("prompt-grammar-hints"), hideDialogue ? "" : prompt.jp, current.target_jp, mainCards);
      promptRevealed = !blindListen || hideDialogue;
      applyPromptBlindState(!hideDialogue);
      if (!hideDialogue && blindListen) autoListen(prompt.jp);
      $("target").textContent = classify ? "判断这个动词属于哪一类"
        : rapid ? `请变成「${current.verb_slot.display_hint}」` : current.target_zh;
    }
  } else {
    $("prompt-reveal").hidden = true;
  }

  try {
    // Each exercise owns its listeners and state until the next question is mounted.
    mountCurrentExercise(activeMode);
  } catch (error) {
    console.error("Unable to render exercise", error);
    form.hidden = true;
    $("empty-panel").hidden = false;
    $("load-message").textContent = "这道练习暂时无法打开。请切换题型或重新载入。";
    $("retry-load").hidden = false;
  }
}

function renderGrammarCards(container, label, grammarCards, buttonClass) {
  container.replaceChildren();
  container.hidden = !grammarCards.length;
  if (!grammarCards.length) return;
  container.append(el("span", "", label));
  for (const card of grammarCards) {
    const open = button(card.title, buttonClass);
    open.lang = "ja";
    open.dataset.action = "grammar";
    open.dataset.grammarId = card.id;
    open.setAttribute("aria-haspopup", "dialog");
    open.addEventListener("click", () => grammar.open(card.id, open));
    container.append(open);
  }
}

function renderPromptGrammar(container, promptText, answerText, mainCards = []) {
  if (!promptText) {
    renderGrammarCards(container, "", []);
    return;
  }
  const links = pack.grammarLinks;
  const excluded = [...mainCards, ...detectSurfaceGrammar(links, answerText, { limit: Infinity })];
  const cards = detectSurfaceGrammar(links, promptText, { excludeIds: excluded.map(({ id }) => id), limit: 3 });
  renderGrammarCards(container, "题干涉及：", cards, "btn grammar-chip");
}

function buildPairComparison(pair) {
  const box = el("div", "pair-compare");
  const isFormal = pair.register === "formal";
  const label = el("span", "register-label", isFormal ? "正式" : "日常");
  label.dataset.register = pair.register;
  const header = el("div", "pair-compare-head");
  header.append(label, el("small", "", isFormal ? "敬体 / 正式场合" : "简体 / 朋友日常"));
  box.append(header);

  if (pair.rounds) {
    const answerText = pair.rounds.map((r) => r.answer.text).join(" ");
    const row = el("div", "speech-row");
    const sentence = el("p", "jp-text pair-sentence");
    sentence.lang = "ja";
    pair.rounds.forEach((round, i) => {
      if (i) sentence.append(" ／ ");
      sentence.append(japanese(round.answer));
    });
    row.append(sentence, makeSpeakButton(() => answerText, "朗读对应语体"));
    box.append(row);
  } else {
    const answerText = pair.target_jp || pair.blocks.map((b) => b.text).join("");
    const row = el("div", "speech-row");
    const sentence = el("p", "jp-text pair-sentence");
    sentence.lang = "ja";
    for (const block of pair.blocks) sentence.append(japanese(block));
    row.append(sentence, makeSpeakButton(() => answerText, "朗读对应语体"));
    box.append(row);
  }
  return box;
}

function renderFeedback(answer, { isRedo = false } = {}) {
  const feedback = $("feedback");
  feedback.dataset.correct = String(answer.correct);
  const titleText = isRedo
    ? (answer.correct ? "订正通过！" : "再试一次")
    : (answer.correct ? "答对了" : "再看一眼");
  const title = el("h2", "", titleText);
  const answerText = answer.answer.map((block) => block.text).join("").replace(/\s*／\s*/g, "。");
  const sentenceRow = el("div", "speech-row");
  const sentence = el("p", "jp-text feedback-sentence");
  sentence.lang = "ja";
  for (const block of answer.answer) sentence.append(japanese(block));
  const speakNormal = makeSpeakButton(() => answerText, "常速朗读答案", 1);
  const speakSlow = makeSpeakButton(() => answerText, "慢速朗读答案", 0.72);
  sentenceRow.append(sentence, speakNormal, speakSlow);

  feedback.replaceChildren(title, sentenceRow);
  if ((!answer.correct || current.classify) && answer.hint) feedback.append(el("p", "feedback-hint", answer.hint));

  const actions = el("div", "feedback-actions");
  if (!answer.correct) {
    const redo = button("趁热重做一遍");
    redo.dataset.action = "redo-current";
    redo.addEventListener("click", () => {
      if (pendingSave || startingReview || !current) return;
      redoOnly = true;
      result = null;
      $("feedback").hidden = true;
      $("feedback").replaceChildren();
      $("next-question").hidden = true;
      $("retry-save").hidden = true;
      $("check-answer").hidden = false;
      $("check-answer").textContent = currentMode() === "dialogue" ? "确认最后一句" : "检查答案";
      $("save-status").textContent = "趁热巩固（不改本次复习排程）";
      mountCurrentExercise(currentMode());
      updateNavigation();
    });
    actions.append(redo);
  }
  if (answer.details) {
    const open = button(answer.detailTitle);
    open.dataset.action = "details";
    open.setAttribute("aria-haspopup", "dialog");
    open.addEventListener("click", () => {
      $("details-title").textContent = answer.detailTitle;
      $("details-content").replaceChildren(answer.details);
      $("details-dialog").showModal();
    });
    actions.append(open);
  }
  if (answer.dialogueLines?.length) {
    const playAll = button("听完整对话");
    playAll.dataset.action = "speak-dialogue";
    playAll.addEventListener("click", () => {
      if (!speech.speakSequence(answer.dialogueLines, 1, { sourceButton: playAll })) {
        speech.refresh();
        $("tts-dialog").showModal();
      }
    });
    const playAllSlow = button("慢速听完整对话");
    playAllSlow.dataset.action = "speak-dialogue-slow";
    playAllSlow.addEventListener("click", () => {
      if (!speech.speakSequence(answer.dialogueLines, 0.72, { sourceButton: playAllSlow })) {
        speech.refresh();
        $("tts-dialog").showModal();
      }
    });
    actions.append(playAll, playAllSlow);
  }
  if (current.classify) {
    if (actions.children.length) feedback.append(actions);
    feedback.hidden = false;
    if (answer.correct) autoSpeak(answerText);
    return;
  }

  const pair = current?.pair_id ? pack?.byId.get(current.pair_id) : null;
  let pairPanel = null;
  if (pair) {
    const otherLabel = pair.register === "formal" ? "正式体" : "日常体";
    const toggle = button(`看${otherLabel}怎么说`);
    toggle.dataset.action = "pair-compare";
    toggle.setAttribute("aria-expanded", "false");
    toggle.addEventListener("click", () => {
      if (!pairPanel) {
        pairPanel = buildPairComparison(pair);
        feedback.append(pairPanel);
        toggle.setAttribute("aria-expanded", "true");
        toggle.textContent = `收起${otherLabel}对照`;
      } else {
        pairPanel.hidden = !pairPanel.hidden;
        const openNow = !pairPanel.hidden;
        toggle.setAttribute("aria-expanded", String(openNow));
        toggle.textContent = openNow ? `收起${otherLabel}对照` : `看${otherLabel}怎么说`;
      }
    });
    actions.append(toggle);
    if (session?.registerSwap) {
      pairPanel = buildPairComparison(pair);
      toggle.setAttribute("aria-expanded", "true");
      toggle.textContent = `收起${otherLabel}对照`;
    }
  }
  const category = modes[currentMode()].category;
  const grammarItem = pack.byId.get(current.id) || current;
  const mainCards = relatedGrammar(pack.grammarLinks, grammarItem, category);
  if (!answer.correct) {
    const diagnostic = buildWrongDiagnostic({
      el, mainCards, item: current, answer, speakButton: makeSpeakButton,
    });
    if (diagnostic) feedback.append(diagnostic);
  }
  if (actions.children.length) feedback.append(actions);
  if (pairPanel) feedback.append(pairPanel);
  const main = el("div", "feedback-main-grammar");
  renderGrammarCards(main, "本题语法：", mainCards, "btn grammar-main-chip");
  const sentences = current.rounds
    ? current.rounds.flatMap((round) => [round.prompt.jp, round.answer.text])
    : [current.dialogue_prompt?.jp, current.target_jp || answerText];
  const extra = el("div", "feedback-extra-grammar");
  const extraCards = detectSurfaceGrammar(pack.grammarLinks, sentences.filter(Boolean).join("\n"),
    { excludeIds: mainCards.map(({ id }) => id) });
  renderGrammarCards(extra, "句中还出现：", extraCards, "btn grammar-chip");
  feedback.append(main, extra);
  feedback.hidden = false;

  if (answer.correct) autoSpeak(answerText);
}

function showCount(count) {
  savedCount = Math.max(savedCount, count);
  $("practice-count").textContent = `累计作答 ${savedCount} 次`;
}

function refreshCount() {
  const request = ++countRequest;
  void storage.getReviewCount().then((count) => {
    if (request === countRequest) showCount(count);
  }).catch(() => {});
}

function refreshDueSummary() {
  if (!pack || session) return;
  const { levels, register } = selectedScope();
  if (!levels.size) {
    $("review-status").textContent = "";
    return;
  }
  const request = ++dueRequest;
  void storage.getSrsCards().then((existing) => {
    if (request !== dueRequest || session) return;
    cards = new Map(existing.map((card) => [card.card_key, card]));
    cardsLoaded = true;
    const catalog = practiceCatalog(levels, register);
    const prepared = buildReviewQueue(catalog, existing, Date.now(), { earlyReviewKeys });
    if (!prepared.queue.length) {
      $("review-status").textContent = "今日暂无待复习";
    } else if (prepared.dueCount > 0) {
      $("review-status").textContent = `待复习 ${prepared.dueCount} · 可学新考点 ${prepared.newCount}`;
    } else {
      $("review-status").textContent = `今日可学新考点 ${prepared.newCount}`;
    }
  }).catch(() => {});
}

async function saveReview() {
  if (!pendingSave || saving) return;
  const { review, submissionId, practice } = pendingSave;
  saving = true;
  $("save-status").textContent = "正在保存…";
  $("retry-save").hidden = true;
  try {
    let card = cards.get(review.card_key);
    let savedCard;
    let earlyPractice = false;
    for (let attempts = 0; ; attempts += 1) {
      try {
        const nowTs = Math.max(Date.parse(review.reviewed_at), Date.parse(card?.last_reviewed_at) || 0);
        earlyPractice = Boolean(review.is_correct && card && Date.parse(card.due_at) > nowTs);
        const schedule = scheduleAnswer(card, review, nowTs);
        const saved = await storage.recordSrsReview(review, schedule, card?.updated_at ?? null, submissionId, practice);
        const answer = saved.review || review;
        recordRecentAnswer(recentHistory, answer);
        paintTodayCount();
        historyRefresh?.savedAnswers.push(answer);
        savedCard = saved.card || schedule;
        if (saved.card) cards.set(review.card_key, saved.card);
        if (earlyReviewKeys.has(review.card_key) && review.is_correct && !review.assisted) {
          earlyReviewKeys.delete(review.card_key);
          saveEarlyReviewKeys();
        }
        if (practice) {
          const key = practiceTrackKey({ ...practice, category: review.category });
          if (saved.practice_resume) {
            const { value, updated_at } = saved.practice_resume;
            rememberResume(PRACTICE_RESUME, value, updated_at);
            rememberResume(key, value, updated_at);
            if (syncedResume && Date.parse(syncedResume.updated_at) <= Date.parse(updated_at)) syncedResume = undefined;
          } else {
            // A replay (or an older server) may already have a newer checkpoint.
            trackResumes.delete(key);
            const position = await storage.getMeta(PRACTICE_RESUME, { signal: timeoutSignal(5000) }).catch(() => null);
            if (position) globalResume = { value: position };
          }
        }
        break;
      } catch (error) {
        if (error.status !== 409 || attempts >= 2) throw error;
        card = error.data.card;
      }
    }
    pendingSave = undefined;
    $("save-status").textContent = "已保存";
    const hesitant = isHesitantAnswer(review);
    const srsNoteText = formatMemoryNote(savedCard, {
      isCorrect: review.is_correct,
      assisted: Boolean(review.assisted),
      earlyPractice,
      hesitant,
    });
    if (srsNoteText && !$("feedback").hidden) {
      const existingNote = $("feedback").querySelector("#feedback-srs-note");
      const noteEl = existingNote || el("p", "feedback-srs");
      noteEl.id = "feedback-srs-note";
      noteEl.textContent = srsNoteText;
      if (!existingNote) {
        const actionsRow = $("feedback").querySelector(".feedback-actions");
        if (actionsRow) $("feedback").insertBefore(noteEl, actionsRow);
        else $("feedback").append(noteEl);
      }
      if (review.is_correct && !review.assisted && !earlyReviewKeys.has(review.card_key)
          && !$("feedback").querySelector('[data-action="mark-shaky"]')) {
        let actionsRow = $("feedback").querySelector(".feedback-actions");
        if (!actionsRow) {
          actionsRow = el("div", "feedback-actions");
          noteEl.after(actionsRow);
        }
        const shakyBtn = button("记不太牢 · 提前再复习");
        shakyBtn.dataset.action = "mark-shaky";
        let fastBtn = null;
        if (!earlyPractice && !hesitant && savedCard) {
          fastBtn = button("秒懂 · 拉长间隔");
          fastBtn.dataset.action = "mark-fast";
          fastBtn.addEventListener("click", async () => {
            const boosted = boostScheduleForFastRecall(cards.get(review.card_key) || savedCard, Date.now());
            if (!boosted) return;
            fastBtn.disabled = true;
            shakyBtn.disabled = true;
            try {
              const updated = await storage.saveSrsCard(boosted);
              const latest = updated || boosted;
              cards.set(review.card_key, latest);
              fastBtn.textContent = `已拉长至 ${latest.interval_days} 天`;
              noteEl.textContent = formatMemoryNote(latest, { isCorrect: true, boosted: true });
              refreshDueSummary();
            } catch {
              fastBtn.disabled = false;
              shakyBtn.disabled = false;
            }
          });
          actionsRow.append(fastBtn);
        }
        shakyBtn.addEventListener("click", () => {
          earlyReviewKeys.add(review.card_key);
          saveEarlyReviewKeys();
          shakyBtn.disabled = true;
          if (fastBtn) fastBtn.disabled = true;
          shakyBtn.textContent = "已加入优先复习";
          noteEl.textContent = "已标记为薄弱记忆 · 下次「今日复习」将优先回炉";
          refreshDueSummary();
        });
        actionsRow.append(shakyBtn);
      }
    }
    $("next-question").hidden = false;
    $("next-question").disabled = false;
    $("next-question").focus({ preventScroll: true });
    $("next-question").scrollIntoView({ block: "nearest" });
    refreshCount();
    refreshDueSummary();
    void grammar.refresh();
    void curriculum?.refresh();
  } catch {
    $("save-status").textContent = "这次作答尚未确认保存，请重试。";
    $("next-question").hidden = true;
    $("retry-save").hidden = false;
    $("retry-save").focus({ preventScroll: true });
    $("retry-save").scrollIntoView({ block: "nearest" });
  } finally {
    saving = false;
    updateNavigation();
  }
}

$("show-hint").addEventListener("click", () => {
  if (result || !mounted?.hint) return;
  const next = mounted.hint(hintStep);
  if (!next?.text) {
    $("show-hint").hidden = true;
    return;
  }
  const box = $("hint-box");
  box.append(el("p", "", `提示 ${hintStep + 1}：${next.text}`));
  box.hidden = false;
  hintStep += 1;
  if (next.more) {
    $("show-hint").textContent = "再给一步提示";
  } else {
    $("show-hint").hidden = true;
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (result || startingReview || !mounted?.ready()) return;
  result = mounted.check();
  if (!promptRevealed) {
    promptRevealed = true;
    applyPromptBlindState(!$("dialogue-row").hidden);
  }
  $("show-hint").hidden = true;
  $("jump-to-resume").hidden = true;
  if (redoOnly) {
    renderFeedback(result, { isRedo: true });
    $("check-answer").hidden = true;
    $("next-question").hidden = false;
    $("next-question").disabled = false;
    $("save-status").textContent = result.correct ? "已巩固 · 后续复习仍会再回炉" : "可再趁热重做，或直接点下一题";
    $("next-question").focus({ preventScroll: true });
    $("next-question").scrollIntoView({ block: "nearest" });
    updateNavigation();
    return;
  }
  initialResultCorrect = result.correct;
  renderFeedback(result);
  const entry = reviewEntry();
  const category = modes[currentMode()].category;
  const tag = entry?.tag || result.tag || practiceTag(current, category);
  const key = entry?.key || cardKey(current.level, category, tag);
  if (session?.stats && entry && !entry.retry) {
    session.stats.firstAttempts += 1;
    if (session.stats.byCategory?.[category]) {
      session.stats.byCategory[category].total += 1;
      if (result.correct) session.stats.byCategory[category].ok += 1;
    }
    if (result.correct) {
      session.stats.firstCorrect += 1;
    } else {
      const seenKey = `${key}\0${current.id}`;
      if (!session.stats.wrongEntries.some((item) => item.seenKey === seenKey)) {
        const grammarItem = pack.byId.get(current.id) || current;
        const [card] = current.classify ? [] : relatedGrammar(pack.grammarLinks, grammarItem, category);
        const prompt = current.rapid || current.classify
          ? `${pack.lexemes.get(current.verb_slot.base_id).dict_form} · ${current.verb_slot.display_hint}`
          : current.rounds ? current.rounds[0].target_zh : (current.target_zh || current.scenario);
        session.stats.wrongEntries.push({
          seenKey, entry, prompt, scenario: `${current.level} · ${current.scenario}`, card: card || null,
        });
      }
    }
  }
  pendingSave = {
    // getRandomValues is available when a phone opens the HTTP LAN address.
    submissionId: makePracticeId(""),
    practice: session || historyOnlyPractice() ? undefined : {
      ...trackScope(),
      pool_order: practiceOrder === "random" ? poolOrder : undefined,
    },
    review: {
      card_key: key,
      item_id: current.id,
      level: current.level,
      category,
      tag,
      is_correct: result.correct,
      assisted: hintStep > 0,
      chosen: result.chosen,
      expected: result.expected ?? result.answer.map((block) => block.text).join(""),
      duration_ms: Math.round(performance.now() - started),
      reviewed_at: reviewTime(),
    },
  };
  $("check-answer").hidden = true;
  $("next-question").hidden = false;
  $("next-question").disabled = true;
  updateNavigation();
  void saveReview();
});

$("retry-save").addEventListener("click", saveReview);

$("next-question").addEventListener("click", async () => {
  if (!result || pendingSave) return;
  if (!session && historyRefresh) {
    const answer = result;
    await waitForRecentHistory();
    if (answer !== result || session) return;
  }
  if (session?.randomGrammar || session?.registerSwap || session?.mockExam) session.cursor += 1;
  else if (session) advanceReview(session, initialResultCorrect ?? result.correct);
  else advancePractice();
  showQuestion();
  const heading = currentMode() === "dialogue" ? exercise.querySelector(".dialogue-target") : $("target");
  if (heading && !form.hidden) {
    if (document.activeElement?.id !== "verb-answer") {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    form.scrollIntoView({ block: "nearest" });
  } else if (session) {
    ((session.randomGrammar || session.registerSwap || session.mockExam) ? $("session-again") : $("leave-review")).focus();
  }
});

function showReview(prepared, catalog, label = "") {
  session = {
    ...prepared, catalog, label, cursor: 0, initialCount: prepared.queue.length,
    stats: {
      firstAttempts: 0,
      firstCorrect: 0,
      wrongEntries: [],
      byCategory: {
        block: { ok: 0, total: 0 },
        particle: { ok: 0, total: 0 },
        conjugation: { ok: 0, total: 0 },
        dialogue: { ok: 0, total: 0 },
      },
    },
  };
  showQuestion();
}

function focusedReview(catalog, keys, label, preparedQueue) {
  const queue = preparedQueue || keys.filter((key) => catalog.has(key)).map((key) =>
    selectVariant(catalog.get(key), cards.get(key)?.last_item_id));
  if (!queue.length) return false;
  showReview({ queue }, catalog, label);
  return true;
}

async function startRandomGrammar(links, count, label, register = selectedScope().register, repeat = false, modeFilter = "") {
  if (repeat ? (!session?.randomGrammar || reviewEntry() || startingReview) : !canStartFocusedReview()) return false;
  const currentPack = pack;
  const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
  startingReview = true;
  updateNavigation();
  try {
    const progress = await readGrammarProgress().catch(() => cards);
    if (historyRefresh) await waitForRecentHistory();
    if (pack !== currentPack) return false;
    cards = progress;
    const queue = randomGrammarQueue(links, cards, { count, register, recentItemIds, history: recentHistory, modeFilter });
    if (!queue.length) {
      $("review-status").textContent = "这组语法暂时没有可练的题。";
      return false;
    }
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue, randomGrammar: { links, count, label, register, modeFilter } }, null, label);
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startRegisterSwap(levels, register, repeat = false) {
  if (repeat ? (!session?.registerSwap || reviewEntry() || startingReview) : !canStartFocusedReview()) return false;
  if (!levels.size) {
    $("review-status").textContent = "请先选一个级别。";
    return false;
  }
  const currentPack = pack;
  const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
  startingReview = true;
  updateNavigation();
  try {
    if (historyRefresh) await waitForRecentHistory();
    if (pack !== currentPack) return false;
    const now = Date.now();
    const candidates = pack.practiceItems.filter((item) => levels.has(item.level)
      && (register === "all" || item.register === register)
      && item.pair_id && pack.byId.has(item.pair_id));
    if (!candidates.length) {
      $("review-status").textContent = "当前筛选下暂无可互译的语体配对。";
      return false;
    }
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
    if (!queue.length) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue, registerSwap: { levels: new Set(levels), register } }, catalog, "敬体↔简体互译");
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startMockExam(levelChoice = "ALL", repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  const levels = levelChoice === "ALL" ? new Set(["N5", "N4", "N3"]) : new Set([levelChoice]);
  startingReview = true;
  updateNavigation();
  try {
    if (historyRefresh) await waitForRecentHistory();
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const catalog = practiceCatalog(levels, "all");
    const now = Date.now();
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
    if (!queue.length) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    const title = levelChoice === "ALL" ? "N5–N3 综合小测" : `${levelChoice} 综合小测`;
    showReview({ queue, mockExam: { levelChoice } }, catalog, title);
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startDailyLesson(repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  const { levels, register } = selectedScope();
  const activeLevels = levels.size ? levels : new Set(["N5", "N4", "N3"]);
  startingReview = true;
  updateNavigation();
  $("review-status").textContent = "正在编排今日微课…";
  try {
    const [existing, custom] = await Promise.all([
      storage.getSrsCards(),
      storage.listCustomItems().then(playableCustomItems).catch(() => customItems),
    ]);
    if (historyRefresh) await waitForRecentHistory();
    customItems = custom;
    cards = new Map(existing.map((card) => [card.card_key, card]));
    cardsLoaded = true;
    const now = Date.now();
    const catalog = practiceCatalog(activeLevels, register);
    const fullCat = fullCatalog();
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
    for (const leech of findLeeches(existing, 2)) {
      if (rescueCount >= 2) break;
      const variants = catalog.get(leech.card_key) || fullCat.get(leech.card_key);
      if (!variants?.length) continue;
      if (pushEntry(selectVariant(variants, leech.last_item_id), "① 热身急救")) rescueCount += 1;
    }
    if (rescueCount < 2) {
      for (const [key, variants] of catalog) {
        if (rescueCount >= 2) break;
        const retryCandidate = variants.find((v) => !v.legacy && itemFreshness(recentHistory, v.item.id, v.category, { now }).needsRetry);
        if (retryCandidate && pushEntry(retryCandidate, "① 热身急救")) rescueCount += 1;
      }
    }

    // Phase 2: Due SRS reinforcement (up to 5 anti-avalanche due items, interleaved by category)
    const duePrepared = buildReviewQueue(catalog, existing, now, { earlyReviewKeys });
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
      const picks = randomGrammarQueue([link], cards, { count: 2, register, recentItemIds: seenItems, history: recentHistory });
      for (const entry of picks) {
        if (crossPicked >= 2) break;
        if (pushEntry(entry, "③ 弱点跨题型巩固")) crossPicked += 1;
      }
    }

    // Phase 4: Next unmastered stage from 15-stage curriculum (fill up to 11 items total)
    const targetTotal = 11;
    const stagePool = CURRICULUM_STAGES.filter((s) => activeLevels.has(s.level));
    const orderedStages = stagePool.length ? stagePool : CURRICULUM_STAGES;
    const unmasteredLinks = [];
    for (const stage of orderedStages) {
      for (const cardId of stage.cards) {
        const link = linkMap.get(cardId);
        if (!link) continue;
        if (grammarStatus(link.mastery, cards) !== "已掌握") unmasteredLinks.push(link);
      }
      if (unmasteredLinks.length >= 4) break;
    }
    const pathLinks = unmasteredLinks.length ? unmasteredLinks.slice(0, 4) : pack.grammarLinks.filter(({ card }) => activeLevels.has(card.level)).slice(0, 4);
    const needed = Math.max(3, targetTotal - queue.length);
    const pathPicks = randomGrammarQueue(pathLinks, cards, {
      count: needed + 2, register, recentItemIds: seenItems, history: recentHistory,
    });
    for (const entry of pathPicks) {
      if (queue.length >= targetTotal) break;
      pushEntry(entry, "④ 路线推新");
    }

    if (!queue.length) {
      $("review-status").textContent = "当前筛选下暂无可编排的微课题目。";
      return false;
    }
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue, dailyLesson: true }, catalog, "今日微课");
    return true;
  } catch {
    $("review-status").textContent = "暂时无法编排今日微课，请重试。";
    return false;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

$("start-daily-lesson").addEventListener("click", async () => {
  if (await startDailyLesson()) $("leave-review").focus({ preventScroll: true });
});

$("session-shadowing").addEventListener("click", () => {
  if (!session || reviewEntry()) return;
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
  const combined = [...wrongTracks, ...otherTracks];
  if (!combined.length) return;
  const label = wrongTracks.length ? "本轮错题与句子胶囊" : "本轮句子胶囊";
  shadowing.openPlaylist(combined, label);
});

$("random-grammar").addEventListener("click", async () => {
  const { levels, register } = selectedScope();
  if (!levels.size) {
    $("review-status").textContent = "请先选一个级别。";
    return;
  }
  const links = pack.grammarLinks.filter(({ card }) => levels.has(card.level));
  if (await startRandomGrammar(links, 10, "随机语法", register)) $("leave-review").focus({ preventScroll: true });
});

$("register-drill").addEventListener("click", async () => {
  const { levels, register } = selectedScope();
  if (await startRegisterSwap(levels, register)) $("leave-review").focus({ preventScroll: true });
});

$("session-again").addEventListener("click", async () => {
  if (session?.randomGrammar) {
    const { links, count, label, register, modeFilter } = session.randomGrammar;
    if (await startRandomGrammar(links, count, label, register, true, modeFilter || "")) $("leave-review").focus({ preventScroll: true });
  } else if (session?.registerSwap) {
    const { levels, register } = session.registerSwap;
    if (await startRegisterSwap(levels, register, true)) $("leave-review").focus({ preventScroll: true });
  } else if (session?.mockExam) {
    if (await startMockExam(session.mockExam.levelChoice, true)) $("leave-review").focus({ preventScroll: true });
  } else if (session?.dailyLesson) {
    if (await startDailyLesson(true)) $("leave-review").focus({ preventScroll: true });
  }
});

$("session-retry-wrong").addEventListener("click", () => {
  if (!session || reviewEntry() || pendingSave || startingReview) return;
  const wrongQueue = (session.stats?.wrongEntries || []).map(({ entry }) => ({ ...entry, retry: false }));
  if (!wrongQueue.length) return;
  const catalog = session.catalog || fullCatalog();
  if (focusedReview(catalog, [], "本轮错题重练", wrongQueue)) $("leave-review").focus({ preventScroll: true });
});

function exitReviewSession() {
  session = undefined;
  $("review-status").textContent = "";
  if (historyOnlyPractice()) {
    index = nextFreshIndex(practicePool(mode, selectedScope()), index, modes[mode].category, true);
  }
  showQuestion();
  refreshDueSummary();
  $("start-review").focus({ preventScroll: true });
}

$("session-return").addEventListener("click", () => {
  if (pendingSave || !session || reviewEntry()) return;
  exitReviewSession();
});

$("start-review").addEventListener("click", async () => {
  if (startingReview || pendingSave || !pack || loadingTrack || failedTrack) return;
  const { levels, register } = selectedScope();
  if (!levels.size) {
    $("review-status").textContent = "请先选一个级别。";
    return;
  }
  startingReview = true;
  updateNavigation();
  $("review-status").textContent = "正在读取复习进度…";
  try {
    const [existing, custom] = await Promise.all([
      storage.getSrsCards(), storage.listCustomItems().then(playableCustomItems).catch(() => customItems),
    ]);
    customItems = custom;
    cards = new Map(existing.map((card) => [card.card_key, card]));
    const catalog = practiceCatalog(levels, register);
    const prepared = buildReviewQueue(catalog, existing, Date.now(), { earlyReviewKeys });
    if (!prepared.queue.length) {
      $("review-status").textContent = "当前筛选下暂无到期或新题。";
      return;
    }
    showReview(prepared, catalog);
    $("leave-review").focus({ preventScroll: true });
  } catch {
    $("review-status").textContent = "暂时无法读取复习进度，请重试。";
  } finally {
    startingReview = false;
    updateNavigation();
  }
});

$("leave-review").addEventListener("click", () => {
  if (pendingSave || !session) return;
  const leave = $("leave-review");
  if (reviewEntry() && leave.dataset.confirm !== "1") {
    leave.dataset.confirm = "1";
    leave.textContent = "再点确认退出";
    leaveReviewTimer = setTimeout(resetLeaveReview, 4500);
    return;
  }
  exitReviewSession();
});

for (const control of modeButtons) {
  control.addEventListener("click", () => {
    if (mode === control.dataset.mode) return;
    mode = control.dataset.mode;
    for (const tab of modeButtons) tab.setAttribute("aria-pressed", String(tab === control));
    rememberSpecialVerbView();
    void switchTrack();
  });
}

for (const input of [...levelInputs, ...registerInputs]) {
  input.addEventListener("change", () => {
    if (input.name === "level") rememberSpecialVerbView();
    void switchTrack();
    refreshDueSummary();
  });
}

for (const input of orderInputs) {
  input.addEventListener("change", () => {
    if (!input.checked) return;
    practiceOrder = input.value;
    void storage.setMeta("practice_order", practiceOrder).catch(() => {});
    void switchTrack();
  });
}

$("bookmark-toggle").addEventListener("click", toggleCurrentBookmark);
$("shortcuts-open").addEventListener("click", () => $("shortcuts-dialog").showModal());
$("theme-toggle").addEventListener("click", () => {
  themeTouched = true;
  themeMode = themeMode === "dark" ? "light" : "dark";
  paintTheme();
  themeWrites = themeWrites.then(() => storage.setMeta("theme_mode", themeMode)).catch(() => {});
});
$("font-toggle").addEventListener("click", () => {
  fontTouched = true;
  fontScale = fontScale === "large" ? "normal" : "large";
  paintFontScale();
  fontWrites = fontWrites.then(() => storage.setMeta("font_scale", fontScale)).catch(() => {});
});
$("prompt-reveal").addEventListener("click", () => {
  promptRevealed = true;
  applyPromptBlindState(!$("dialogue-row").hidden);
});
$("blind-listen-toggle").addEventListener("click", () => {
  blindListenTouched = true;
  blindListen = !blindListen;
  paintBlindListen();
  blindListenWrites = blindListenWrites.then(() => storage.setMeta("blind_listen", blindListen)).catch(() => {});
  if (pack && current && !result) {
    const activeMode = currentMode();
    if (activeMode === "dialogue" || activeMode === "assembly") {
      if (activeMode === "assembly") {
        const hasPrompt = !$("dialogue-row").hidden;
        promptRevealed = !blindListen || !hasPrompt;
        applyPromptBlindState(hasPrompt);
      }
      mountCurrentExercise(activeMode);
    } else {
      const hasPrompt = !$("dialogue-row").hidden;
      promptRevealed = !blindListen || !hasPrompt;
      applyPromptBlindState(hasPrompt);
      if (blindListen && hasPrompt && current.dialogue_prompt?.jp) autoListen(current.dialogue_prompt.jp);
    }
  }
});

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || document.querySelector("dialog[open]")) return;
  const inEditable = event.target instanceof Element && Boolean(event.target.closest("input, textarea, select, [contenteditable]"));
  if (!inEditable && !event.altKey && !event.ctrlKey && !event.metaKey) {
    if (event.key === "r" || event.key === "R") {
      const text = readingText();
      if (text && speech.hasVoice()) {
        event.preventDefault();
        speech.speak(text, event.shiftKey ? 0.72 : 1, { interactive: false });
      }
      return;
    }
    if (event.key === "h" || event.key === "H") {
      if (!result && !$("show-hint").hidden && !$("show-hint").disabled) {
        event.preventDefault();
        $("show-hint").click();
      }
      return;
    }
    if (event.key === "b" || event.key === "B") {
      if (current && !$("bookmark-toggle").hidden && !$("bookmark-toggle").disabled) {
        event.preventDefault();
        $("bookmark-toggle").click();
      }
      return;
    }
    if (event.key === "v" || event.key === "V") {
      if (blindListen && !result) {
        if (!$("prompt-reveal").hidden) {
          event.preventDefault();
          $("prompt-reveal").click();
        } else if (mounted?.revealPrompt?.()) {
          event.preventDefault();
        }
      }
      return;
    }
    if (event.key === "?") {
      event.preventDefault();
      $("shortcuts-dialog").showModal();
      return;
    }
  }
  const enter = event.key === "Enter" && !event.altKey && !event.ctrlKey && !event.metaKey;
  if (result) {
    if (enter && !pendingSave && !$("next-question").hidden) {
      if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable], button")) {
        return;
      }
      event.preventDefault();
      $("next-question").click();
    }
    return;
  }
  if (!mounted) return;
  if (event.target instanceof Element) {
    if (event.target.closest("input, textarea, select, [contenteditable]")) return;
    const control = event.target.closest("button, a[href], summary");
    if (event.key === "Enter" && control && !control.matches(".choice, .block-control")) return;
  }
  const check = $("check-answer");
  if (enter && mounted.ready() && !check.hidden && !check.disabled) {
    event.preventDefault();
    check.click();
  } else {
    mounted.keyboard(event);
  }
  if (event.defaultPrevented) practiceTouched = true;
});

for (const control of document.querySelectorAll("[data-close]")) {
  control.addEventListener("click", () => control.closest("dialog").close());
}

$("verb-guide-dialog").addEventListener("close", () => $("verb-guide-open")?.focus({ preventScroll: true }));
$("particle-guide-dialog").addEventListener("close", () => $("particle-guide-open")?.focus({ preventScroll: true }));

function paintFurigana() {
  document.documentElement.classList.remove("furigana-all", "furigana-hard", "furigana-off");
  const { key, label, description } = furiganaValues[furigana];
  document.documentElement.classList.add(`furigana-${key}`);
  $("furigana-label").textContent = label;
  $("furigana-toggle").setAttribute("aria-label", `振假名，目前${description}`);
}

function loadPreferences({ remount = false } = {}) {
  void storage.getMeta("furigana_mode").then((saved) => {
    const position = furiganaValues.findIndex(({ key }) => key === saved);
    if (!furiganaTouched) {
      furigana = position === -1 ? 0 : position;
      paintFurigana();
    }
  }).catch(() => {});

  void storage.getMeta("assembly_neutral_hints").then((saved) => {
    if (typeof saved === "boolean" && saved !== neutralHints) {
      neutralHints = saved;
      if (pack && currentMode() === "assembly" && !result) showQuestion();
    }
  }).catch(() => {});

  void storage.getMeta("tts_auto_speak").then((saved) => {
    if (typeof saved === "boolean") speech.setAutoSpeak(saved);
  }).catch(() => {});

  void storage.getMeta("tts_voice_name").then((saved) => {
    if (typeof saved === "string") speech.setPreferredVoice(saved);
  }).catch(() => {});

  const request = ++submodePreferenceRequest;
  const signal = timeoutSignal(1500);
  const submodeReady = Promise.allSettled([
    storage.getMeta("particle_variant", { signal }),
    storage.getMeta("particle_focus", { signal }),
    storage.getMeta("verb_input_mode", { signal }),
    storage.getMeta("verb_rapid_form", { signal }),
    storage.getMeta("verb_rapid_class", { signal }),
  ]).then(([particle, pFocus, verb, formFocus, classFocus]) => {
    if (request !== submodePreferenceRequest) return;
    const previousParticle = particleVariant;
    const previousParticleFocus = particleFocus;
    const previousInput = inputMode;
    if (!particleVariantTouched && particle.status === "fulfilled") {
      particleVariant = particle.value === "multi" ? "multi" : "single";
    }
    if (!particleFocusTouched && pFocus.status === "fulfilled") {
      particleFocus = Object.hasOwn(PARTICLE_FOCUSES, pFocus.value) ? pFocus.value : "all";
    }
    if (!inputModeTouched && verb.status === "fulfilled") {
      inputMode = verb.value === "typing" ? "typing" : "choice";
    }
    if (remount && practiceTouched) return;
    const previousForm = rapidForm;
    const previousClass = rapidClass;
    if (!touchedRapidPreferences.has("form") && formFocus.status === "fulfilled") {
      rapidForm = Object.hasOwn(RAPID_FORMS, formFocus.value) ? formFocus.value : "all";
    }
    if (!touchedRapidPreferences.has("class") && classFocus.status === "fulfilled") {
      rapidClass = Object.hasOwn(RAPID_CLASSES, classFocus.value) ? classFocus.value : "all";
    }
    if (remount && !session && !result && ((mode === "conjugation" && verbVariant === "rapid"
        && (rapidForm !== previousForm || rapidClass !== previousClass))
        || (mode === "particles" && particleFocus !== previousParticleFocus))) return switchTrack();
    if (remount && !session && !result
        && ((mode === "particles" && particleVariant !== previousParticle)
          || (mode === "conjugation" && inputMode !== previousInput))) showQuestion();
  });

  // Load comfort & secondary preferences after critical submode fetches so startup never starves HTTP/1.1 sockets.
  void submodeReady.then(() => {
    const comfortSignal = timeoutSignal(3000);
    return Promise.allSettled([
      storage.getMeta("daily_goal", { signal: comfortSignal }),
      storage.getMeta("bookmarked_items", { signal: comfortSignal }),
      storage.getMeta("blind_listen", { signal: comfortSignal }),
      storage.getMeta("theme_mode", { signal: comfortSignal }),
      storage.getMeta("font_scale", { signal: comfortSignal }),
      storage.getMeta("early_review_keys", { signal: comfortSignal }),
      storage.getMeta("grammar_notes", { signal: comfortSignal }),
      storage.getMeta("particle_input_mode", { signal: comfortSignal }),
      storage.getMeta("adaptive_scaffold", { signal: comfortSignal }),
    ]).then(([goalSaved, bookmarksSaved, blindSaved, themeSaved, fontSaved, earlySaved, notesSaved, pInputSaved, scaffoldSaved]) => {
      if (request !== submodePreferenceRequest) return;
      if (!particleInputModeTouched && pInputSaved.status === "fulfilled") {
        particleInputMode = pInputSaved.value === "typing" ? "typing" : "choice";
        if (remount && !session && !result && mode === "particles") showQuestion();
      }
      if (!adaptiveScaffoldTouched && scaffoldSaved.status === "fulfilled" && typeof scaffoldSaved.value === "boolean") {
        adaptiveScaffold = scaffoldSaved.value;
      }
      if (!grammarNotesTouched && notesSaved.status === "fulfilled" && notesSaved.value && typeof notesSaved.value === "object" && !Array.isArray(notesSaved.value)) {
        const cleaned = {};
        for (const [k, v] of Object.entries(notesSaved.value)) {
          if (typeof v === "string" && v.trim()) cleaned[k] = v.trim().slice(0, 120);
        }
        grammarNotes = cleaned;
      }
      if (!themeTouched && themeSaved.status === "fulfilled" && (themeSaved.value === "dark" || themeSaved.value === "light")) {
        themeMode = themeSaved.value;
        paintTheme();
      }
      if (!fontTouched && fontSaved.status === "fulfilled" && (fontSaved.value === "large" || fontSaved.value === "normal")) {
        fontScale = fontSaved.value;
        paintFontScale();
      }
      if (!earlyReviewTouched && earlySaved.status === "fulfilled" && Array.isArray(earlySaved.value)) {
        earlyReviewKeys = new Set(earlySaved.value.filter((k) => typeof k === "string"));
      }
      if (!blindListenTouched && blindSaved.status === "fulfilled" && typeof blindSaved.value === "boolean") {
        blindListen = blindSaved.value;
        paintBlindListen();
      }
      if (!dailyGoalTouched && goalSaved.status === "fulfilled") {
        const n = Number(goalSaved.value);
        if ([10, 15, 20, 30].includes(n)) {
          dailyGoal = n;
          paintTodayCount();
        }
      }
      if (!bookmarksTouched && bookmarksSaved.status === "fulfilled" && Array.isArray(bookmarksSaved.value)) {
        bookmarks = bookmarksSaved.value
          .filter((entry) => entry && typeof entry.id === "string" && typeof entry.category === "string")
          .slice(0, 120);
        paintBookmarkButton();
      }
    });
  });

  return submodeReady;
}

$("furigana-toggle").addEventListener("click", () => {
  furiganaTouched = true;
  furigana = (furigana + 1) % furiganaValues.length;
  paintFurigana();
  const { key } = furiganaValues[furigana];
  furiganaWrites = furiganaWrites.then(() => storage.setMeta("furigana_mode", key)).catch(() => {});
});

function readingText() {
  if (!current) return "";
  if (result) return result.answer.map((block) => block.text).join("").replace(/\s*／\s*/g, "。");
  if (currentMode() === "dialogue" || currentMode() === "passage") return mounted?.speechText() || "";
  if (current.contraction) return current.target_jp || current.full_jp || "";
  if (current.rapid || current.classify) {
    return pack.lexemes.get(current.verb_slot.base_id).dict_form;
  }
  if (session?.registerSwap && current.pair_id) {
    return pack.byId.get(current.pair_id)?.target_jp || "";
  }
  return current.dialogue_prompt?.jp || "";
}

const speech = setupSpeech({
  dialog: $("tts-dialog"), open: $("tts-open"), status: $("voice-status"),
  normal: $("voice-normal"), slow: $("voice-slow"), test: $("voice-test"),
  autoToggle: $("voice-auto"), voiceRow: $("voice-picker-row"), voiceSelect: $("voice-select"),
  getText: readingText,
  onAutoChange(enabled) {
    void storage.setMeta("tts_auto_speak", enabled).catch(() => {});
  },
  onVoiceNameChange(name) {
    void storage.setMeta("tts_voice_name", name).catch(() => {});
  },
});

$("prompt-speak").addEventListener("click", (event) => {
  const text = session?.registerSwap && current?.pair_id
    ? pack.byId.get(current.pair_id)?.target_jp
    : current?.dialogue_prompt?.jp;
  if (!text) return;
  if (!speech.speak(text, 1, { sourceButton: event.currentTarget })) {
    speech.refresh();
    $("tts-dialog").showModal();
  }
});

$("prompt-speak-slow").addEventListener("click", (event) => {
  const text = session?.registerSwap && current?.pair_id
    ? pack.byId.get(current.pair_id)?.target_jp
    : current?.dialogue_prompt?.jp;
  if (!text) return;
  if (!speech.speak(text, 0.72, { sourceButton: event.currentTarget })) {
    speech.refresh();
    $("tts-dialog").showModal();
  }
});

let lanUrl = "";
function paintPhoneQr(url) {
  lanUrl = url;
  const theme = getComputedStyle(document.documentElement);
  $("qr-frame").innerHTML = renderQrSvg(lanUrl, {
    darkColor: theme.getPropertyValue("--ink").trim(),
    lightColor: theme.getPropertyValue("--bg-card").trim(),
  });
  $("lan-link").textContent = lanUrl;
  $("lan-link").href = lanUrl;
  $("copy-link").disabled = false;
  for (const btn of $("lan-candidates").querySelectorAll("button")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.url === lanUrl));
  }
}

async function loadPhoneLink() {
  try {
    const info = await storage.health();
    const urls = Array.isArray(info.lan_urls) && info.lan_urls.length
      ? info.lan_urls
      : [info.lan_url || new URL("./", location.href).href];
    const candidates = $("lan-candidates");
    candidates.replaceChildren();
    if (urls.length > 1) {
      for (const candidate of urls) {
        const host = candidate.replace(/^https?:\/\//, "").replace(/:\d+$/, "");
        const item = button(host);
        item.dataset.url = candidate;
        item.addEventListener("click", () => paintPhoneQr(candidate));
        candidates.append(item);
      }
      candidates.hidden = false;
    } else {
      candidates.hidden = true;
    }
    paintPhoneQr(urls[0]);
    $("phone-status").textContent = "";
    const offline = info.storage === "indexeddb";
    $("local-status").textContent = offline ? "本机存储" : "本地进度已连接";
    $("phone-help").textContent = offline ? "扫码打开练习。同步配对在「学情与句库 → 云端同步」。"
      : "手机和电脑连同一个 Wi-Fi，扫码一起练。";
    $("shutdown-server").hidden = !info.can_shutdown;
  } catch {
    $("phone-status").textContent = "暂时无法读取扫码地址。请确认电脑上的学习软件正在运行。";
    $("local-status").textContent = "暂未连接本地服务";
  }
}

$("phone-open").addEventListener("click", () => {
  $("phone-dialog").showModal();
  void loadPhoneLink();
});

$("copy-link").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(lanUrl);
    $("phone-status").textContent = "已复制链接。";
  } catch {
    const range = document.createRange();
    range.selectNodeContents($("lan-link"));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    $("phone-status").textContent = "链接已选中，可手动复制。";
  }
});

let shutdownTimer = null;
$("shutdown-server").addEventListener("click", async () => {
  const btn = $("shutdown-server");
  if (btn.dataset.confirm !== "1") {
    btn.dataset.confirm = "1";
    btn.textContent = "确认关闭服务";
    clearTimeout(shutdownTimer);
    shutdownTimer = setTimeout(() => {
      delete btn.dataset.confirm;
      btn.textContent = "关闭服务";
    }, 4500);
    return;
  }
  clearTimeout(shutdownTimer);
  btn.disabled = true;
  try {
    await storage.shutdown();
    $("local-status").textContent = "本地服务已安全关闭，可关闭本窗口。";
    btn.hidden = true;
  } catch {
    delete btn.dataset.confirm;
    btn.textContent = "关闭服务";
    btn.disabled = false;
    $("local-status").textContent = "关闭服务失败，请重试。";
  }
});

function interleavePacks(packs) {
  const items = [];
  const length = Math.max(...packs.map((unit) => unit.length));
  for (let i = 0; i < length; i += 1) {
    for (const unit of packs) {
      if (i < unit.length) items.push(unit[i]);
    }
  }
  return items;
}

async function readPracticeResume(signal) {
  const position = await storage.getMeta(PRACTICE_RESUME, { signal });
  if (position !== null) return position;
  const [lastReview] = await storage.getReviewLogs(1, { signal });
  return lastReview;
}

function restorePracticeScope(position, preferredOrder) {
  const order = preferredOrder ?? position?.order;
  practiceOrder = order === "random" ? "random" : "sequential";
  for (const input of orderInputs) input.checked = input.value === practiceOrder;

  const levels = Array.isArray(position?.levels) ? position.levels : [position?.level];
  const knownLevels = levelInputs.filter((input) => levels.includes(input.value));
  if (knownLevels.length) {
    for (const input of levelInputs) input.checked = knownLevels.includes(input);
  }
  const register = registerInputs.some((input) => input.value === position?.register) ? position.register : "all";
  for (const input of registerInputs) input.checked = input.value === register;
  mode = Object.keys(modes).find((name) => modes[name].category === position?.category) || "assembly";
  const itemId = position?.item_id;
  verbVariant = mode === "conjugation" && typeof itemId === "string" && itemId.startsWith("rapid_")
    ? "rapid" : "sentence";
  for (const tab of modeButtons) tab.setAttribute("aria-pressed", String(tab.dataset.mode === mode));
}

function restoreTrackPosition(position) {
  poolKey = "";
  specialReviewed.clear();
  const historyOnly = historyOnlyPractice();
  const savedOrder = !historyOnly && Array.isArray(position?.pool_order) ? position.pool_order : undefined;
  const available = practicePool(mode, selectedScope(), savedOrder);
  const last = historyOnly ? -1 : available.findIndex((item) => item.id === position?.item_id);
  index = nextFreshIndex(available, last + 1, modes[mode].category, historyOnly);
}

function rememberResume(key, value, updated_at) {
  const current = key === PRACTICE_RESUME ? globalResume : trackResumes.get(key);
  if (Date.parse(current?.updated_at) > Date.parse(updated_at)) return false;
  const resume = { value, updated_at };
  if (key === PRACTICE_RESUME) globalResume = resume;
  else trackResumes.set(key, resume);
  return true;
}

async function switchTrack(legacyPosition) {
  if (!pack) return;
  const request = ++trackRequest;
  const key = historyOnlyPractice() ? null : practiceTrackKey(trackScope());
  failedTrack = false;
  loadingTrack = Boolean(key && !trackResumes.has(key));
  if (loadingTrack) {
    mounted = null;
    result = null;
    form.hidden = true;
    $("empty-panel").hidden = false;
    $("load-message").textContent = "正在读取这组练习的位置…";
    $("retry-load").hidden = true;
    $("jump-to-resume").hidden = true;
    showSubmodes();
    updateNavigation();
  }
  try {
    const pendingCards = mode === "particles" && !cardsLoaded
      ? storage.getSrsCards({ signal: timeoutSignal(1500) }).catch(() => null)
      : null;
    if (loadingTrack) {
      const value = await storage.getMeta(key, { signal: timeoutSignal(5000) });
      if (request !== trackRequest) return;
      if (!trackResumes.has(key)) rememberResume(key, value);
    }
    if (historyRefresh) await waitForRecentHistory();
    const existingCards = pendingCards && await pendingCards;
    if (request !== trackRequest) return;
    if (!cardsLoaded && existingCards) {
      cards = new Map(existingCards.map((card) => [card.card_key, card]));
      cardsLoaded = true;
    }
    loadingTrack = false;
    const matchingGlobal = practiceTrackKey(globalResume?.value) === key ? globalResume?.value : undefined;
    const position = trackResumes.get(key)?.value || matchingGlobal || legacyPosition;
    if (syncedResume && (!syncedResume.global || practiceTouched)
        && (syncedResume.track !== key || canonical(syncedResume.value) === canonical(position))) {
      syncedResume = undefined;
    }
    restoreTrackPosition(position);
    showQuestion();
  } catch {
    if (request !== trackRequest) return;
    loadingTrack = false;
    failedTrack = true;
    $("load-message").textContent = "暂时读不到这组练习的位置，请点重试。";
    $("retry-load").hidden = false;
    updateNavigation();
  }
}

async function jumpToSyncedResume() {
  if (historyRefresh) await waitForRecentHistory();
  if (!syncedResume || !pack || result || session || pendingSave || startingReview || loadingTrack || failedTrack) return;
  const { value } = syncedResume;
  syncedResume = undefined;
  restorePracticeScope(value);
  restoreTrackPosition(value);
  showQuestion();
  refreshDueSummary();
}

$("jump-to-resume").addEventListener("click", jumpToSyncedResume);

async function loadPack(preferencesReady) {
  const request = ++packRequest;
  $("load-message").textContent = "正在载入练习…";
  $("retry-load").hidden = true;
  let resumeReadFailed = false;
  try {
    const signal = timeoutSignal(20000);
    const customSignal = timeoutSignal(1500);
    const levels = levelInputs.map(({ value }) => value);
    const historyReady = refreshRecentHistory(customSignal);
    const [lexemes, dialogues, grammarCards, passages, custom, position, preferredOrder, verbView, ...packs] = await Promise.all([
      storage.getDataPack("verbs_adjectives.json", { signal }),
      storage.getDataPack("dialogues.json", { signal }),
      storage.getDataPack("grammar.json", { signal }).then((data) => Array.isArray(data) ? data : []).catch(() => []),
      storage.getDataPack("passages.json", { signal }).then((data) => Array.isArray(data) ? data : []).catch(() => []),
      storage.listCustomItems("", { signal: customSignal }).then(playableCustomItems).catch(() => customItems),
      readPracticeResume(signal).catch((error) => {
        resumeReadFailed = true;
        throw error;
      }),
      storage.getMeta("practice_order", { signal: customSignal }).catch(() => null),
      storage.getMeta("verb_special_view", { signal: customSignal }).catch(() => null),
      ...levels.map((level) => storage.getDataPack(`${level.toLowerCase()}.json`, { signal })),
    ]);
    await Promise.all([historyReady, preferencesReady]);
    if (![lexemes, dialogues, ...packs].every(Array.isArray)) throw new Error("Invalid practice data");
    if (request !== packRequest) return;
    customItems = custom;
    const allBuiltInItems = interleavePacks(packs);
    const byLevel = (items) => interleavePacks(levels.map((level) => items.filter((item) => item.level === level)));
    const isSceneDialogue = (item) => item.id.startsWith("dialogue_scene_");
    const isV5Dialogue = (item) => item.id.startsWith("dialogue_v5_");
    const isV22Dialogue = (item) => item.id.startsWith("dialogue_v22_");
    const isV26Dialogue = (item) => item.id.startsWith("dialogue_v26_");
    const isV30Dialogue = (item) => item.id.startsWith("dialogue_v30_");
    // Interleave each release in sequence to retain the order of older mixed-level tracks.
    const allDialogues = [
      ...byLevel(dialogues.filter((item) => !isSceneDialogue(item) && !isV5Dialogue(item) && !isV22Dialogue(item) && !isV26Dialogue(item) && !isV30Dialogue(item))),
      ...byLevel(dialogues.filter(isSceneDialogue)),
      ...byLevel(dialogues.filter(isV5Dialogue)),
      ...byLevel(dialogues.filter(isV22Dialogue)),
      ...byLevel(dialogues.filter(isV26Dialogue)),
      ...byLevel(dialogues.filter(isV30Dialogue)),
    ];
    const normalizedPassages = byLevel(passages.map((p) => ({
      ...p, scenario: p.title || p.genre || "短文完形", target_jp: p.full_jp, target_zh: p.full_zh,
    })));
    const contractionItems = byLevel(buildContractionItems());
    pack = {
      items: allBuiltInItems,
      practiceItems: interleavePacks(packs.map((items) => balanceByGrammar(items, { leading: 4 }))),
      grammar: grammarCards,
      passages: normalizedPassages,
      contractionItems,
      lexemes: new Map(lexemes.map((word) => [word.id, word])),
      dialogues: allDialogues,
      byId: new Map([...allBuiltInItems, ...allDialogues, ...normalizedPassages, ...contractionItems].map((item) => [item.id, item])),
    };
    pack.grammarLinks = linkGrammar(pack.grammar, pack.items, pack.lexemes);
    pack.rapidPools = new Map(Object.keys(RAPID_FORMS).map((slice) => [slice, byLevel(buildRapidItems(pack.lexemes, slice))]));
    const uniqueRapidItems = new Map();
    for (const pool of pack.rapidPools.values()) {
      for (const item of pool) if (!uniqueRapidItems.has(item.id)) uniqueRapidItems.set(item.id, item);
    }
    pack.rapidCatalogItems = [...uniqueRapidItems.values()];
    pack.classifyItems = buildClassifyItems(pack.lexemes);
    for (const item of [...pack.rapidCatalogItems, ...pack.classifyItems]) pack.byId.set(item.id, item);
    if (!globalResume && practiceTrackKey(position)) rememberResume(PRACTICE_RESUME, position);
    const useVerbView = Array.isArray(verbView?.levels) && (verbView.variant === "classify"
      || (verbView.variant === "rapid" && (rapidForm !== "all" || rapidClass !== "all")));
    const initial = useVerbView ? { ...position, category: "conjugation", levels: verbView.levels } : position;
    restorePracticeScope(initial, preferredOrder);
    if (useVerbView) {
      verbVariant = verbView.variant;
      for (const input of levelInputs) input.checked = verbView.levels.includes(input.value);
    } else if (mode === "conjugation" && position?.item_id?.startsWith("classify_")) {
      verbVariant = "classify";
    }
    specialVerbView = isSpecialVerbPractice();
    await switchTrack(practiceTrackKey(position) ? undefined : position);
    if (request !== packRequest) return;
    if (!practiceTouched && !historyOnlyPractice()) void jumpToSyncedResume();
    refreshDueSummary();
  } catch {
    if (request !== packRequest) return;
    $("load-message").textContent = resumeReadFailed
      ? "暂时读不到上次做题的位置，请点重试。"
      : "练习未能载入，请检查网络或本地服务后重试。";
    $("retry-load").hidden = false;
  }
}

const WORD_DRILL_FORM_PRIORITY = [
  "masu", "te", "ta", "nai", "potential", "volitional", "passive", "causative",
  "conditional_ba", "desu", "plain", "nakatta",
];

function launchWordRapidDrill(words, title) {
  if (!canStartFocusedReview()) return false;
  const rank = (form) => {
    const idx = WORD_DRILL_FORM_PRIORITY.indexOf(form);
    return idx === -1 ? 99 : idx;
  };
  const perWord = words.length > 1 ? 3 : 6;
  const buckets = words.map((word) => pack.rapidCatalogItems
    .filter((item) => item.verb_slot?.base_id === word.id)
    .sort((a, b) => rank(a.verb_slot.target_form) - rank(b.verb_slot.target_form))
    .slice(0, perWord));
  const chosen = interleavePacks(buckets);
  if (!chosen.length) return false;
  if (result) advancePractice();
  practiceTouched = true;
  const catalog = makeCatalog([], [], new Set(["N5", "N4", "N3"]), "all", { lexemes: pack.lexemes, rapidItems: chosen });
  const byId = new Map();
  for (const entries of catalog.values()) {
    for (const entry of entries) {
      if (!entry.legacy && !byId.has(entry.item.id)) byId.set(entry.item.id, entry);
    }
  }
  const queue = chosen.map((item) => byId.get(item.id)).filter(Boolean);
  if (!queue.length) return false;
  return focusedReview(catalog, [], title, queue);
}

function showWordTableDialog(word) {
  const wrap = el("div");
  const row = el("div", "speech-row");
  row.append(
    japanese({ text: word.dict_form, ruby: word.reading }, "verb-word"),
    makeSpeakButton(() => word.dict_form, `朗读 ${word.dict_form}`, 1),
    makeSpeakButton(() => word.dict_form, `慢速朗读 ${word.dict_form}`, 0.72),
  );
  wrap.append(row);
  const pair = transitivePartner(pack.lexemes, word.id);
  if (pair) {
    const bar = el("div", "word-partner-bar");
    const info = el("div");
    info.append(
      el("strong", "", `${pair.role} ↔ ${pair.partnerRole}：`),
      japanese({ text: pair.partner.dict_form, ruby: pair.partner.reading }),
      `（${pair.partner.meaning}）`,
    );
    const barActions = el("div", "library-actions");
    const jump = button(`看${pair.partner.dict_form}变形表`, "btn library-mode-btn");
    jump.dataset.action = "jump-partner-table";
    jump.addEventListener("click", () => showWordTableDialog(pair.partner));
    const pairDrill = button("自他配对速刷", "btn btn-primary");
    pairDrill.dataset.action = "start-pair-drill";
    pairDrill.disabled = !canStartFocusedReview();
    pairDrill.addEventListener("click", () => {
      if (launchWordRapidDrill([word, pair.partner], `自他配对 · ${word.dict_form} / ${pair.partner.dict_form}`)) {
        $("details-dialog").close();
        if ($("library-dialog").open) $("library-dialog").close();
        $("leave-review").focus({ preventScroll: true });
      }
    });
    barActions.append(jump, pairDrill);
    bar.append(info, barActions);
    wrap.append(bar);
  }
  wrap.append(buildConjugationTable(word, el, japanese));
  $("details-title").textContent = `${word.dict_form} · 常用变形`;
  $("details-content").replaceChildren(wrap);
  if (!$("details-dialog").open) $("details-dialog").showModal();
}

setupLibrary({
  el, button, japanese, speakButton: makeSpeakButton,
  items: () => [...pack.items, ...pack.dialogues],
  lexemes: () => [...(pack?.lexemes?.values() || [])],
  lexemeMap: () => pack?.lexemes,
  openWordTable: showWordTableDialog,
  startWordDrill: (word) => launchWordRapidDrill([word], `词条速刷 · ${word.dict_form}`),
  startPractice(item, preferredMode = "") {
    if (!canStartFocusedReview()) return false;
    if (result) advancePractice();
    practiceTouched = true;
    const catalog = makeCatalog(item.rounds ? [] : [item], item.rounds ? [item] : [], new Set([item.level]), "all",
      { lexemes: pack.lexemes });
    let keys = [...catalog.keys()].slice(0, 1);
    if (preferredMode === "particles") {
      const found = [...catalog.entries()].find(([, [entry]]) => entry.category === "particle")?.[0];
      if (found) keys = [found];
    } else if (preferredMode === "conjugation") {
      const found = [...catalog.entries()].find(([, [entry]]) => entry.category === "conjugation" && !entry.legacy)?.[0];
      if (found) keys = [found];
    }
    return focusedReview(catalog, keys, "题库练习");
  },
});

const inActiveReview = () => Boolean(session && reviewEntry());
const canStartFocusedReview = () => !inActiveReview() && !pendingSave && !startingReview && !loadingTrack && !failedTrack;
const readGrammarProgress = async () => new Map((await storage.getSrsCards()).map((card) => [card.card_key, card]));
const grammar = setupGrammar({
  el, button, japanese, speakButton: makeSpeakButton,
  links: () => pack?.grammarLinks || [],
  getProgress: readGrammarProgress,
  canStart: canStartFocusedReview,
  startRandom: startRandomGrammar,
  getNote: (id) => grammarNotes[id] || "",
  setNote: saveGrammarNote,
  async startPractice({ catalog }, progress, modeFilter = "") {
    if (!canStartFocusedReview()) return false;
    if (historyRefresh) {
      const currentPack = pack;
      startingReview = true;
      updateNavigation();
      await waitForRecentHistory();
      startingReview = false;
      updateNavigation();
      if (pack !== currentPack || (!$("grammar-dialog").open && !$("path-dialog").open) || !canStartFocusedReview()) return false;
    }
    if (progress) cards = progress;
    const queue = grammarQueue(catalog, cards, { history: recentHistory, modeFilter });
    if (!queue.length) return false;
    if (result) advancePractice();
    practiceTouched = true;
    const started = focusedReview(catalog, [], "语法专项", queue);
    if (started && $("study-dialog").open) $("study-dialog").close();
    return started;
  },
});

const curriculum = setupCurriculum({
  el, button,
  links: () => pack?.grammarLinks || [],
  getProgress: readGrammarProgress,
  canStart: canStartFocusedReview,
  openCard: (id, opener) => grammar.open(id, opener),
  startCardPractice: async (entry, progress) => {
    if (!canStartFocusedReview()) return false;
    if (historyRefresh) await waitForRecentHistory();
    if (progress) cards = progress;
    const queue = grammarQueue(entry.catalog, cards, { history: recentHistory });
    if (!queue.length) return false;
    if (result) advancePractice();
    practiceTouched = true;
    return focusedReview(entry.catalog, [], `路径学习 · ${entry.card.title}`, queue);
  },
  startStagePractice: async (stage, stageLinks, modeFilter = "") => {
    const suffix = modeFilter === "particles" ? "（助词/介词）" : modeFilter === "conjugation" ? "（活用）" : "";
    return startRandomGrammar(stageLinks, 8, `${stage.level} 第${stage.order}阶${suffix}`, selectedScope().register, false, modeFilter);
  },
  startConfusionDrill: async (set, setLinks) =>
    startRandomGrammar(setLinks, 10, `易混辨析 · ${set.title.split("（")[0]}`, selectedScope().register, false, ""),
  startMockExam: (levelChoice) => startMockExam(levelChoice, false),
});

$("path-open").addEventListener("click", () => {
  const activeLevels = [...selectedScope().levels];
  curriculum.open(activeLevels[0] || "N5");
});

const shadowing = setupShadowing({
  el,
  japanese,
  speech,
  async getPlaylist(source) {
    if (!pack) return [];
    const withPair = (item) => ({
      ...item,
      pairText: item.pair_id ? (pack.byId.get(item.pair_id)?.target_jp || "") : "",
    });
    if (source === "bookmarks") {
      const seen = new Set();
      return bookmarks
        .map(({ id }) => pack.byId.get(id) || customItems.find((c) => c.id === id))
        .filter((item) => item && !item.rounds && item.target_jp && !seen.has(item.id) && seen.add(item.id))
        .slice(0, 25)
        .map(withPair);
    }
    if (source === "due") {
      try {
        const srsCards = await storage.getSrsCards();
        const cat = fullCatalog();
        const now = Date.now();
        const prioritized = srsCards
          .filter((c) => (Date.parse(c.due_at) || 0) <= now || (c.lapses || 0) >= 1)
          .sort((a, b) => (b.lapses - a.lapses) || ((Date.parse(a.due_at) || 0) - (Date.parse(b.due_at) || 0)));
        const out = [];
        const seen = new Set();
        for (const c of prioritized) {
          for (const entry of cat.get(c.card_key) || []) {
            if (!entry.item?.target_jp || entry.item.rounds || seen.has(entry.item.id)) continue;
            seen.add(entry.item.id);
            out.push(withPair(entry.item));
            break;
          }
          if (out.length >= 20) break;
        }
        if (out.length) return out;
      } catch {}
    }
    const levels = ["N5", "N4", "N3"].includes(source)
      ? new Set([source])
      : selectedScope().levels;
    const pool = pack.practiceItems.filter((item) => levels.has(item.level) && item.target_jp);
    return balanceByGrammar(pool, { shuffle }).slice(0, 20).map(withPair);
  },
});

$("shadowing-open").addEventListener("click", () => shadowing.open());
$("tts-open-shadowing").addEventListener("click", () => {
  $("tts-dialog").close();
  shadowing.open();
});

function resolveMistake(review) {
  const item = pack.byId.get(review.item_id) || customItems.find(({ id }) => id === review.item_id);
  if (!item) return {};
  if (item.blanks) {
    const key = cardKey(item.level, "passage", `passage_${item.id}`);
    const entry = { key, item, mode: "passage", category: "passage", tag: `passage_${item.id}` };
    const catalog = new Map([[key, [entry]]]);
    return { item, prompt: `${item.genre} · ${item.title}`, card: null, entry, catalog };
  }
  if (item.contraction) {
    const key = cardKey(item.level, "conjugation", item.rule_tag);
    const entry = { key, item, mode: "conjugation", category: "conjugation", tag: item.rule_tag };
    const catalog = new Map([[key, [entry]]]);
    return { item, prompt: `${item.source_phrase} → 口语缩约`, card: null, entry, catalog };
  }
  const standalone = item.rapid || item.classify;
  const catalog = makeCatalog(item.rounds || standalone ? [] : [item], item.rounds ? [item] : [],
    new Set([item.level]), "all", { lexemes: pack.lexemes, rapidItems: item.rapid ? [item] : [],
      classifyItems: item.classify ? [item] : [] });
  const entry = catalog.get(review.card_key)?.find(({ category }) => category === review.category)
    || [...catalog.values()].flat().find(({ category, legacy }) => category === review.category && !legacy);
  const [card] = item.classify ? [] : relatedGrammar(pack.grammarLinks, item, review.category);

  let prompt = item.target_zh || item.target_jp;
  if (item.rounds) {
    const choices = review.chosen.split(" / ");
    const round = item.rounds.find(({ answer }, i) => choices[i] !== answer.text) || item.rounds[0];
    prompt = round.target_zh;
  } else if (standalone) {
    const word = pack.lexemes.get(item.verb_slot.base_id);
    prompt = `${word.dict_form}（${word.meaning}）· ${item.verb_slot.display_hint}`;
  }
  return { item, prompt, card, entry, catalog };
}

function resolveBookmark({ id, category }) {
  return resolveMistake({ item_id: id, category, card_key: "", chosen: "" });
}

setupStudy({
  storage, el, button, catalog: fullCatalog,
  grammarLinks: () => pack?.grammarLinks || [],
  resolveMistake, canStartMistake: canStartFocusedReview, openGrammar: grammar.open,
  async startLeechRescue(keys, title = "顽固错题急救") {
    if (!canStartFocusedReview() || !keys?.length) return false;
    try {
      cards = new Map((await storage.getSrsCards()).map((card) => [card.card_key, card]));
      if (result) advancePractice();
      practiceTouched = true;
      return focusedReview(fullCatalog(), keys, title);
    } catch {
      return false;
    }
  },
  getDailyGoal: () => dailyGoal,
  setDailyGoal(value) {
    if (![10, 15, 20, 30].includes(value)) return;
    dailyGoal = value;
    dailyGoalTouched = true;
    paintTodayCount();
    dailyGoalWrites = dailyGoalWrites.then(() => storage.setMeta("daily_goal", value)).catch(() => {});
  },
  getTodayCount: () => todayReviewCount(recentHistory),
  getBookmarks: () => bookmarks,
  removeBookmark(id, category) {
    saveBookmarks(bookmarks.filter((entry) => !(entry.id === id && entry.category === category)));
  },
  resolveBookmark,
  startBookmark({ entry, catalog }) {
    if (!entry || !canStartFocusedReview()) return false;
    if (result) advancePractice();
    practiceTouched = true;
    return focusedReview(catalog, [], "收藏夹练习", [entry]);
  },
  startBookmarks(list) {
    if (!list?.length || !canStartFocusedReview()) return false;
    const merged = new Map();
    const queue = [];
    for (const { entry, catalog } of list) {
      if (!entry) continue;
      queue.push(entry);
      for (const [k, v] of catalog) {
        if (!merged.has(k)) merged.set(k, v);
      }
    }
    if (!queue.length) return false;
    if (result) advancePractice();
    practiceTouched = true;
    return focusedReview(merged, [], "收藏夹重练", queue);
  },
  startMistake({ entry, catalog }) {
    if (!entry || !canStartFocusedReview()) return false;
    if (result) advancePractice();
    practiceTouched = true;
    return focusedReview(catalog, [], "错题重练", [entry]);
  },
  startMistakes(mistakes) {
    if (!mistakes?.length || !canStartFocusedReview()) return false;
    const merged = new Map();
    const queue = [];
    for (const { entry, catalog } of mistakes) {
      if (!entry) continue;
      queue.push(entry);
      for (const [k, v] of catalog) {
        if (!merged.has(k)) merged.set(k, v);
      }
    }
    if (!queue.length) return false;
    if (result) advancePractice();
    practiceTouched = true;
    return focusedReview(merged, [], "错题集中订正", queue);
  },
  onCustom(items) {
    customItems = items;
    refreshDueSummary();
  },
  async startFocus(keys) {
    if (!canStartFocusedReview()) return false;
    try {
      cards = new Map((await storage.getSrsCards()).map((card) => [card.card_key, card]));
      if (result) advancePractice();
      practiceTouched = true;
      return focusedReview(fullCatalog(), keys, "薄弱考点专项");
    } catch {
      return false;
    }
  },
  async startSingleWeakness(keys, label) {
    if (!keys?.length || !canStartFocusedReview()) return false;
    try {
      cards = new Map((await storage.getSrsCards()).map((card) => [card.card_key, card]));
      const catalog = fullCatalog();
      const now = Date.now();
      const seen = new Set();
      const candidates = [];
      for (const key of keys) {
        for (const entry of catalog.get(key) || []) {
          if (seen.has(entry.item.id)) continue;
          seen.add(entry.item.id);
          candidates.push({ entry, ...itemFreshness(recentHistory, entry.item.id, entry.category, { now }), tie: Math.random() });
        }
      }
      candidates.sort((a, b) => a.tier - b.tier || a.lastPracticedAt - b.lastPracticedAt || a.tie - b.tie);
      const queue = candidates.slice(0, 6).map(({ entry }) => entry);
      if (!queue.length) return false;
      if (result) advancePractice();
      practiceTouched = true;
      return focusedReview(catalog, [], `弱点直练 · ${label}`, queue);
    } catch {
      return false;
    }
  },
  startCustom(item) {
    if (!canStartFocusedReview()) return false;
    if (result) advancePractice();
    practiceTouched = true;
    const catalog = makeCatalog([item], [], new Set([item.level]));
    return focusedReview(catalog, [...catalog.keys()], "自建句练习");
  },
  onRestore: reloadRestoredProgress,
});

function reloadRestoredProgress(count) {
  ++countRequest;
  savedCount = 0;
  showCount(count);
  session = undefined;
  resetLeaveReview();
  syncedResume = undefined;
  globalResume = undefined;
  trackResumes.clear();
  ++trackRequest;
  failedTrack = false;
  loadingTrack = false;
  cards.clear();
  cardsLoaded = false;
  recentHistory = buildRecentHistory();
  paintTodayCount();
  index = 0;
  poolKey = "";
  $("review-status").textContent = "";
  furiganaTouched = false;
  blindListenTouched = false;
  blindListen = false;
  paintBlindListen();
  themeTouched = false;
  themeMode = "light";
  paintTheme();
  fontTouched = false;
  fontScale = "normal";
  paintFontScale();
  earlyReviewTouched = false;
  earlyReviewKeys = new Set();
  particleVariantTouched = false;
  particleFocusTouched = false;
  particleInputModeTouched = false;
  particleInputMode = "choice";
  adaptiveScaffoldTouched = false;
  adaptiveScaffold = true;
  inputModeTouched = false;
  dailyGoalTouched = false;
  bookmarksTouched = false;
  bookmarks = [];
  grammarNotesTouched = false;
  grammarNotes = {};
  dailyGoal = 15;
  touchedRapidPreferences.clear();
  void loadPack(loadPreferences());
}

$("retry-load").addEventListener("click", () => failedTrack ? switchTrack() : loadPack(loadPreferences()));
for (const target of [form, $("mode-picker"), $("practice-filters"), $("submodes"), $("start-review")]) {
  for (const event of ["pointerdown", "keydown", "click", "input"]) {
    target.addEventListener(event, () => { practiceTouched = true; }, true);
  }
}
void loadPack(loadPreferences());
void loadPhoneLink();
refreshCount();
setupCloudPanel({
  onApplied({ practiceResumes }) {
    const historyReady = refreshRecentHistory();
    const special = historyOnlyPractice();
    const track = practiceTrackKey(trackScope());
    const updates = practiceResumes.filter(({ key, value, updated_at }) => rememberResume(key, value, updated_at));
    const candidate = updates.find(({ key }) => key === track)
      || updates.find(({ key, value }) => key === PRACTICE_RESUME
        && (!practiceTouched || practiceTrackKey(value) === track));
    if (!special && candidate?.value?.item_id) {
      const resume = {
        ...candidate, global: candidate.key === PRACTICE_RESUME, track: practiceTrackKey(candidate.value),
      };
      syncedResume = resume;
      void historyReady.then(async () => {
        if (historyRefresh) await waitForRecentHistory();
        if (syncedResume !== resume || !pack || result || session || pendingSave || loadingTrack || failedTrack) return;
        if (!practiceTouched && !startingReview) void jumpToSyncedResume();
        else $("jump-to-resume").hidden = false;
      });
    }
    if (special && !practiceTouched) void historyReady.then(() => {
      if (!practiceTouched && !session && !result && !pendingSave && historyOnlyPractice()) void switchTrack();
    });
    if (!practiceTouched) loadPreferences({ remount: true });
    void storage.listCustomItems().then((rows) => {
      customItems = playableCustomItems(rows);
      refreshDueSummary();
      refreshCount();
    }).catch(() => {});
    void grammar.refresh();
  },
  onRestore: reloadRestoredProgress,
});
