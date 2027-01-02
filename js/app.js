import { mountAssembly } from "./modes/assembly.js";
import { mountParticles } from "./modes/particles.js";
import { buildConjugationTable, mountConjugation } from "./modes/conjugation.js";
import { mountDialogue } from "./modes/dialogue.js";
import { mountPassage } from "./modes/passage.js";
import { buildStarPuzzle, mountJlptStar } from "./modes/jlpt_star.js";
import { buildContractionItems } from "./contractions.js";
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
import { setupCurriculum } from "./curriculum.js";
import { setupShadowing } from "./shadowing.js";
import { renderFeedbackPanel, renderSessionSummaryPanel } from "./feedback.js";
import { renderPitchBadge } from "./pitch.js";
import {
  buildAdverbDrillPlan, buildCounterDrillPlan, buildDailyLessonPlan, buildJlptFullExamPlan,
  buildKeigoDrillPlan, buildListeningDrillPlan, buildMockExamPlan, buildRegisterSwapPlan,
  buildSessionShadowingTracks, buildStarDrillPlan, buildThemePackPlan, interleavePacks, THEME_PACKS,
} from "./sessions.js";
import { setupCloudPanel } from "./cloud-panel.js";
import { playCelebrate, playCorrect, playTap, playWrong, setSfxEnabled } from "./sfx.js";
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
  jlpt_star: { mount: mountJlptStar, category: "block" },
  listening: { mount: null, category: "dialogue" },
  keigo: { mount: null, category: "dialogue" },
  counter: { mount: null, category: "dialogue" },
  adverb: { mount: null, category: "dialogue" },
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
let assemblyDistractor = false;
let assemblyDistractorTouched = false;
let assemblyDistractorWrites = Promise.resolve();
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
let vocabNotebook = [];
let vocabNotebookTouched = false;
let vocabNotebookWrites = Promise.resolve();
let vocabIndex = null;
let examHistory = [];
let examHistoryTouched = false;
let examHistoryWrites = Promise.resolve();
let shadowPrefs = null;
let shadowPrefsTouched = false;
let shadowPrefsWrites = Promise.resolve();
const ACTIVE_SESSION_SNAPSHOT = "active_session_snapshot";
let savedSessionSnapshot = null;
let sessionSnapshotWrites = Promise.resolve();
let soundEffects = true;
let soundEffectsTouched = false;
let soundEffectsWrites = Promise.resolve();
let sessionCombo = 0;
let toastTimer = null;

function showToast(message, tone = "info") {
  const box = $("app-toast");
  if (!box || !message) return;
  clearTimeout(toastTimer);
  box.dataset.tone = tone;
  box.textContent = message;
  box.hidden = false;
  box.classList.remove("toast-show");
  void box.offsetWidth;
  box.classList.add("toast-show");
  toastTimer = setTimeout(() => {
    box.hidden = true;
    box.classList.remove("toast-show");
  }, 2200);
}

function paintSoundEffects() {
  setSfxEnabled(soundEffects);
  const cb = $("sfx-toggle");
  if (cb) cb.checked = soundEffects;
  const foot = $("sfx-footer-toggle");
  if (foot) {
    foot.setAttribute("aria-pressed", String(soundEffects));
    foot.textContent = soundEffects ? "音效 开" : "音效 关";
  }
}

function paintComboPill() {
  const pill = $("live-combo-pill");
  if (!pill) return;
  const show = sessionCombo >= 2;
  pill.hidden = !show;
  if (!show) return;
  pill.textContent = `连对 ${sessionCombo}`;
  pill.classList.remove("combo-pop");
  void pill.offsetWidth;
  pill.classList.add("combo-pop");
}

function toggleSoundEffects(nextVal) {
  soundEffectsTouched = true;
  soundEffects = typeof nextVal === "boolean" ? nextVal : !soundEffects;
  paintSoundEffects();
  if (soundEffects) playTap();
  showToast(soundEffects ? "已开启触感音效" : "已静音触感音效", soundEffects ? "ok" : "info");
  soundEffectsWrites = soundEffectsWrites
    .then(() => storage.setMeta("sound_effects", soundEffects))
    .catch(() => {});
}

function haptic(pattern) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Ignore on browsers without Vibration API support.
  }
}

function setSaveStatus(text, state = "idle") {
  const statusEl = $("save-status");
  const hintEl = $("autosave-hint");
  if (statusEl) {
    statusEl.textContent = text;
    if (state === "saved") {
      statusEl.dataset.state = "";
      void statusEl.offsetWidth;
    }
    statusEl.dataset.state = state;
  }
  if (hintEl) hintEl.hidden = Boolean(text);
}

function paintLiveProgress() {
  const fill = $("live-progress-fill");
  const todayPill = $("live-today-pill");
  const count = todayReviewCount(recentHistory);
  const reachedGoal = count >= dailyGoal;
  if (todayPill) {
    const showToday = !session?.mockExam;
    todayPill.hidden = !showToday;
    if (showToday) {
      todayPill.dataset.reached = String(reachedGoal);
      todayPill.textContent = reachedGoal ? `今日 ${count}/${dailyGoal} ✓` : `今日 ${count}/${dailyGoal}`;
    }
  }
  if (!fill) return;
  if (session && session.queue?.length) {
    const total = session.queue.length;
    const done = Math.min(total, session.cursor + (result ? 1 : 0));
    const pct = Math.max(0, Math.min(100, Math.round((done / total) * 100)));
    fill.style.width = `${pct}%`;
    fill.dataset.reached = String(done >= total);
    fill.dataset.mode = "session";
  } else {
    const pct = Math.max(0, Math.min(100, Math.round((count / Math.max(1, dailyGoal)) * 100)));
    fill.style.width = `${pct}%`;
    fill.dataset.reached = String(reachedGoal);
    fill.dataset.mode = "daily";
  }
}

function serializeSessionSnapshot(activeSession, answeredCurrent = false) {
  if (!activeSession || !Array.isArray(activeSession.queue) || !activeSession.queue.length) return null;
  if (activeSession.keigoDrill || activeSession.counterDrill || activeSession.adverbDrill) return null;
  const isLinear = Boolean(
    activeSession.randomGrammar || activeSession.registerSwap || activeSession.mockExam
    || activeSession.starDrill || activeSession.listeningDrill || activeSession.themePack,
  );
  const nextCursor = answeredCurrent ? activeSession.cursor + 1 : activeSession.cursor;
  if (nextCursor <= 0 || nextCursor >= activeSession.queue.length) return null;
  const entries = [];
  for (const entry of activeSession.queue) {
    const itemId = entry?.item?.id;
    if (!itemId) return null;
    const slotIndex = entry.slot && Array.isArray(entry.item?.particle_slots)
      ? entry.item.particle_slots.findIndex((s) => s.block_index === entry.slot.block_index && s.answer === entry.slot.answer)
      : -1;
    entries.push({
      key: entry.key,
      itemId,
      mode: entry.mode,
      category: entry.category,
      tag: entry.tag || "",
      slotIndex,
      retry: Boolean(entry.retry),
      lessonPhase: entry.lessonPhase || "",
    });
  }
  return {
    label: activeSession.label || "今日复习",
    cursor: nextCursor,
    initialCount: activeSession.initialCount || entries.length,
    dueCount: activeSession.dueCount || 0,
    newCount: activeSession.newCount || 0,
    isLinear,
    flags: {
      dailyLesson: Boolean(activeSession.dailyLesson),
      registerSwap: Boolean(activeSession.registerSwap),
      mockExam: activeSession.mockExam || null,
      jlptFull: Boolean(activeSession.jlptFull),
      starDrill: activeSession.starDrill || null,
      listeningDrill: activeSession.listeningDrill || null,
      themePack: activeSession.themePack || null,
    },
    stats: {
      firstAttempts: activeSession.stats?.firstAttempts || 0,
      firstCorrect: activeSession.stats?.firstCorrect || 0,
      byCategory: activeSession.stats?.byCategory || null,
    },
    entries,
    savedAt: new Date().toISOString(),
  };
}

function persistSessionSnapshot(snapshot) {
  savedSessionSnapshot = snapshot;
  paintSessionResumeBanner();
  sessionSnapshotWrites = sessionSnapshotWrites
    .then(() => storage.setMeta(ACTIVE_SESSION_SNAPSHOT, snapshot))
    .catch(() => {});
}

function paintSessionResumeBanner() {
  const banner = $("session-resume-banner");
  if (!banner) return;
  const snap = savedSessionSnapshot;
  const canShow = Boolean(
    pack && !session && snap && Array.isArray(snap.entries)
    && snap.cursor > 0 && snap.cursor < snap.entries.length,
  );
  banner.hidden = !canShow;
  if (!canShow) return;
  const remaining = snap.entries.length - snap.cursor;
  $("session-resume-title").textContent = `继续上次练习 · ${snap.label}`;
  $("session-resume-meta").textContent = `已完成 ${snap.cursor} / ${snap.entries.length} 题（还剩 ${remaining} 题）· 进度已实时保存`;
}

async function resumeSavedSession() {
  const snap = savedSessionSnapshot;
  if (!pack || !snap || !Array.isArray(snap.entries) || session || startingReview || pendingSave) return false;
  const customById = new Map(customItems.map((item) => [item.id, item]));
  const needListening = snap.entries.some((e) => e.mode === "listening");
  if (needListening && !modes.listening.mount) {
    const mod = await import("./modes/listening.js");
    modes.listening.mount = mod.mountListening;
  }
  const queue = [];
  for (const raw of snap.entries) {
    const base = pack.byId.get(raw.itemId) || customById.get(raw.itemId);
    if (!base) continue;
    let item = base;
    if (raw.mode === "jlpt_star") {
      const starPuzzle = buildStarPuzzle(base);
      if (!starPuzzle) continue;
      item = { ...base, starPuzzle };
    }
    const slot = raw.slotIndex >= 0 ? base.particle_slots?.[raw.slotIndex] : undefined;
    queue.push({
      key: raw.key,
      item,
      mode: raw.mode,
      category: raw.category,
      tag: raw.tag,
      slot,
      retry: raw.retry,
      lessonPhase: raw.lessonPhase,
    });
  }
  if (!queue.length || snap.cursor >= queue.length) {
    persistSessionSnapshot(null);
    return false;
  }
  if (result) advancePractice();
  practiceTouched = true;
  stopExamTimer(false);
  const f = snap.flags || {};
  session = {
    queue,
    catalog: fullCatalog(),
    label: snap.label,
    cursor: snap.cursor,
    initialCount: snap.initialCount || queue.length,
    dueCount: snap.dueCount || 0,
    newCount: snap.newCount || 0,
    dailyLesson: f.dailyLesson ? { resumed: true } : undefined,
    registerSwap: f.registerSwap ? { levels: new Set(selectedScope().levels), register: selectedScope().register } : undefined,
    mockExam: f.mockExam || undefined,
    jlptFull: Boolean(f.jlptFull),
    starDrill: f.starDrill || undefined,
    listeningDrill: f.listeningDrill || undefined,
    themePack: f.themePack || undefined,
    examStartedAt: f.mockExam ? Date.now() : null,
    stats: {
      firstAttempts: snap.stats?.firstAttempts || 0,
      firstCorrect: snap.stats?.firstCorrect || 0,
      wrongEntries: [],
      byCategory: snap.stats?.byCategory || {
        block: { ok: 0, total: 0 },
        particle: { ok: 0, total: 0 },
        conjugation: { ok: 0, total: 0 },
        dialogue: { ok: 0, total: 0 },
        passage: { ok: 0, total: 0 },
      },
    },
  };
  paintSessionResumeBanner();
  showQuestion();
  $("leave-review").focus({ preventScroll: true });
  return true;
}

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
  paintLiveProgress();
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

function toggleVocabWord(entry) {
  if (!entry?.w) return;
  const exists = vocabNotebook.some((item) => item.w === entry.w);
  vocabNotebook = exists
    ? vocabNotebook.filter((item) => item.w !== entry.w)
    : [{ ...entry, saved_at: new Date().toISOString() }, ...vocabNotebook].slice(0, 200);
  vocabNotebookTouched = true;
  vocabNotebookWrites = vocabNotebookWrites.then(() => storage.setMeta("vocab_notebook", vocabNotebook)).catch(() => {});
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

function recordExamResult(activeSession) {
  if (!activeSession?.mockExam || activeSession._recordedExam || !activeSession.stats?.firstAttempts) return;
  activeSession._recordedExam = true;
  const total = activeSession.stats.firstAttempts;
  const correct = activeSession.stats.firstCorrect;
  const pct = Math.round((correct / total) * 100);
  examHistory = [
    { title: activeSession.label || "综合小测", pct, correct, total, at: new Date().toISOString() },
    ...examHistory,
  ].slice(0, 20);
  examHistoryTouched = true;
  examHistoryWrites = examHistoryWrites.then(() => storage.setMeta("exam_history", examHistory)).catch(() => {});
}

let examCountdownId = null;

function stopExamTimer(recordElapsed = false) {
  if (examCountdownId) {
    clearInterval(examCountdownId);
    examCountdownId = null;
  }
  if (recordElapsed && session?.examStartedAt && session.examElapsedSec == null) {
    session.examElapsedSec = Math.max(1, Math.round((Date.now() - session.examStartedAt) / 1000));
  }
  const badge = $("exam-timer");
  if (badge) {
    badge.hidden = true;
    badge.textContent = "";
    delete badge.dataset.urgent;
  }
}

function startExamTimer(limitSec = 720) {
  stopExamTimer(false);
  if (!session) return;
  session.examStartedAt = Date.now();
  session.examLimitSec = limitSec;
  const badge = $("exam-timer");
  const paint = () => {
    if (!session || !reviewEntry()) {
      stopExamTimer(true);
      return;
    }
    const elapsed = Math.floor((Date.now() - session.examStartedAt) / 1000);
    const left = Math.max(0, limitSec - elapsed);
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    if (badge) {
      badge.hidden = false;
      badge.textContent = left > 0 ? `剩余 ${mm}:${ss}` : "时间已到（可继续答完）";
      badge.dataset.urgent = String(left <= 120);
    }
    if (left === 0 && examCountdownId) {
      clearInterval(examCountdownId);
      examCountdownId = null;
    }
  };
  paint();
  examCountdownId = setInterval(paint, 1000);
}

function renderSessionSummary(activeSession) {
  stopExamTimer(true);
  recordExamResult(activeSession);
  if (activeSession?.stats?.firstAttempts) playCelebrate();
  renderSessionSummaryPanel($("session-summary"), activeSession, {
    el, button, openGrammar: grammar.open,
    todayCount: todayReviewCount(recentHistory),
    dailyGoal,
  });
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
    speech,
    submit: () => form.requestSubmit(),
    autoSpeak,
    autoListen,
    blindListen,
    distractorMode: activeMode === "assembly" && !session && assemblyDistractor,
    onToggleDistractor: activeMode === "assembly" && !session ? (next) => {
      assemblyDistractor = Boolean(next);
      assemblyDistractorTouched = true;
      assemblyDistractorWrites = assemblyDistractorWrites
        .then(() => storage.setMeta("assembly_distractor", assemblyDistractor))
        .catch(() => {});
      if (!result) mountCurrentExercise(activeMode);
    } : null,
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
  setSaveStatus("", "idle");
  $("next-question").hidden = true;
  $("retry-save").hidden = true;
  $("check-answer").hidden = false;
  $("check-answer").textContent = activeMode === "dialogue" ? "确认最后一句" : "检查答案";
  $("empty-panel").hidden = available.length > 0;
  $("session-again").hidden = Boolean(available.length || !(session?.randomGrammar || session?.registerSwap || session?.mockExam || session?.dailyLesson || session?.starDrill || session?.listeningDrill || session?.keigoDrill || session?.counterDrill || session?.adverbDrill || session?.themePack));
  if (session?.mockExam) $("session-again").textContent = "再测一套";
  else if (session?.dailyLesson) $("session-again").textContent = "再来一组微课";
  else if (session?.starDrill) $("session-again").textContent = "再练 10 题 ★排序";
  else if (session?.listeningDrill) $("session-again").textContent = "再听 10 题盲听";
  else if (session?.keigoDrill) $("session-again").textContent = "再练 12 题敬语";
  else if (session?.counterDrill) $("session-again").textContent = "再练 12 题量词";
  else if (session?.adverbDrill) $("session-again").textContent = "再练 12 题副词";
  else if (session?.themePack) $("session-again").textContent = "再来一组同主题";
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
    if (session && savedSessionSnapshot) persistSessionSnapshot(null);
    paintLiveProgress();
    paintSessionResumeBanner();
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
  paintLiveProgress();
  paintSessionResumeBanner();
  form.classList.remove("question-enter");
  void form.offsetWidth;
  form.classList.add("question-enter");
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
  $("prompt").hidden = activeMode === "dialogue" || activeMode === "passage" || activeMode === "listening";
  $("dialogue-row").hidden = hideDialogue;
  $("dialogue").hidden = hideDialogue;
  $("prompt-speak").hidden = hideDialogue;
  $("prompt-speak-slow").hidden = hideDialogue;
  $("dialogue-meaning").hidden = hideDialogue;
  if (activeMode !== "dialogue" && activeMode !== "passage" && activeMode !== "listening") {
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

function renderFeedback(answer, { isRedo = false } = {}) {
  let extraBadges = null;
  if (current?.verb_slot?.base_id) {
    const word = pack?.lexemes?.get(current.verb_slot.base_id);
    const badge = renderPitchBadge(word, el);
    if (badge) {
      extraBadges = el("div", "feedback-pitch-row");
      extraBadges.append(el("span", "feedback-pitch-label", "原形音调："), badge);
    }
  }
  renderFeedbackPanel($("feedback"), answer, {
    isRedo,
    current,
    category: modes[currentMode()].category,
    pack,
    session,
    el,
    button,
    japanese,
    makeSpeakButton,
    autoSpeak,
    speech,
    renderGrammarCards,
    extraBadges,
    onRedo() {
      if (pendingSave || startingReview || !current) return;
      redoOnly = true;
      result = null;
      $("feedback").hidden = true;
      $("feedback").replaceChildren();
      $("next-question").hidden = true;
      $("retry-save").hidden = true;
      $("check-answer").hidden = false;
      $("check-answer").textContent = currentMode() === "dialogue" ? "确认最后一句" : "检查答案";
      setSaveStatus("趁热巩固（不改本次复习排程）", "idle");
      mountCurrentExercise(currentMode());
      updateNavigation();
    },
    onOpenDetails(detailTitle, details) {
      $("details-title").textContent = detailTitle;
      $("details-content").replaceChildren(details);
      $("details-dialog").showModal();
    },
    onOpenTts() {
      $("tts-dialog").showModal();
    },
  });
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
  setSaveStatus("正在保存…", "saving");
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
    setSaveStatus("已保存", "saved");
    if (session) {
      persistSessionSnapshot(serializeSessionSnapshot(session, true));
    }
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
    setSaveStatus("这次作答尚未确认保存，请重试。", "error");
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
  haptic(result.correct ? [12, 28, 16] : [22, 36, 22]);
  if (!redoOnly) {
    const prevToday = todayReviewCount(recentHistory);
    if (result.correct) {
      sessionCombo += 1;
      if (prevToday + 1 === dailyGoal) {
        playCelebrate();
        showToast(`今日目标 ${dailyGoal}/${dailyGoal} 达成！`, "ok");
      } else {
        playCorrect(sessionCombo);
        if (sessionCombo === 3 || sessionCombo === 5 || (sessionCombo >= 10 && sessionCombo % 5 === 0)) {
          showToast(`连对 ${sessionCombo} 题 · 手感火热！`, "warn");
        }
      }
    } else {
      sessionCombo = 0;
      playWrong();
    }
    paintComboPill();
  } else {
    if (result.correct) playCorrect(1);
    else playWrong();
  }
  paintLiveProgress();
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
    setSaveStatus(result.correct ? "已巩固 · 后续复习仍会再回炉" : "可再趁热重做，或直接点下一题", result.correct ? "saved" : "idle");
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
  if (session?.randomGrammar || session?.registerSwap || session?.mockExam || session?.starDrill || session?.listeningDrill || session?.keigoDrill || session?.counterDrill || session?.adverbDrill || session?.themePack) session.cursor += 1;
  else if (session) advanceReview(session, initialResultCorrect ?? result.correct);
  else advancePractice();
  if (session) persistSessionSnapshot(serializeSessionSnapshot(session, false));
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
  stopExamTimer(false);
  session = {
    ...prepared, catalog, label, cursor: 0, initialCount: prepared.queue.length,
    examStartedAt: prepared.mockExam ? Date.now() : null,
    stats: {
      firstAttempts: 0,
      firstCorrect: 0,
      wrongEntries: [],
      byCategory: {
        block: { ok: 0, total: 0 },
        particle: { ok: 0, total: 0 },
        conjugation: { ok: 0, total: 0 },
        dialogue: { ok: 0, total: 0 },
        passage: { ok: 0, total: 0 },
      },
    },
  };
  showQuestion();
  if (prepared.examTimedSec) startExamTimer(prepared.examTimedSec);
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
    const plan = buildRegisterSwapPlan({ pack, levels, register, recentItemIds, recentHistory, shuffle });
    if (!plan) {
      $("review-status").textContent = "当前筛选下暂无可互译的语体配对。";
      return false;
    }
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue: plan.queue, registerSwap: { levels: new Set(levels), register } }, plan.catalog, "敬体↔简体互译");
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startMockExam(levelChoice = "ALL", repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  const levels = levelChoice === "ALL" ? new Set(["N5", "N4", "N3", "N2"]) : new Set([levelChoice]);
  startingReview = true;
  updateNavigation();
  try {
    if (historyRefresh) await waitForRecentHistory();
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const plan = buildMockExamPlan({ catalog: practiceCatalog(levels, "all"), recentItemIds, recentHistory });
    if (!plan) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    const title = levelChoice === "ALL" ? "N5–N2 综合小测" : `${levelChoice} 综合小测`;
    showReview({ queue: plan.queue, mockExam: { levelChoice } }, plan.catalog, title);
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startStarDrill(levelChoice = "N5", repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  const levels = levelChoice === "ALL" ? new Set(["N5", "N4", "N3", "N2"]) : new Set([levelChoice]);
  startingReview = true;
  updateNavigation();
  try {
    if (historyRefresh) await waitForRecentHistory();
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const plan = buildStarDrillPlan({ pack, levels, recentItemIds, recentHistory, count: 10 });
    if (!plan) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue: plan.queue, starDrill: { levelChoice } }, null, `${levelChoice} ★星号语序排列`);
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startListeningDrill(levelChoice = "N5", repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  const levels = levelChoice === "ALL" ? new Set(["N5", "N4", "N3", "N2"]) : new Set([levelChoice]);
  startingReview = true;
  updateNavigation();
  try {
    if (!modes.listening.mount) {
      const mod = await import("./modes/listening.js");
      modes.listening.mount = mod.mountListening;
    }
    if (historyRefresh) await waitForRecentHistory();
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const plan = buildListeningDrillPlan({ pack, levels, recentItemIds, recentHistory, shuffle, count: 10 });
    if (!plan) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    const title = levelChoice === "ALL" ? "四级混合情景听辨" : `${levelChoice} 情景听辨实战`;
    showReview({ queue: plan.queue, listeningDrill: { levelChoice } }, null, title);
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startKeigoDrill(repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  startingReview = true;
  updateNavigation();
  try {
    const keigoMod = await import("./keigo.js");
    modes.keigo.mount = keigoMod.mountKeigo;
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const plan = buildKeigoDrillPlan({ quizzes: keigoMod.KEIGO_QUIZZES, shuffle, count: 12, recentItemIds });
    if (!plan) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue: plan.queue, keigoDrill: true }, null, "敬语实战道场");
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startCounterDrill(repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  startingReview = true;
  updateNavigation();
  try {
    const mod = await import("./counters.js");
    modes.counter.mount = mod.mountCounter;
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const plan = buildCounterDrillPlan({ quizzes: mod.COUNTER_QUIZZES, shuffle, count: 12, recentItemIds });
    if (!plan) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue: plan.queue, counterDrill: true }, null, "量词・日期读音道场");
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startAdverbDrill(repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  startingReview = true;
  updateNavigation();
  try {
    const mod = await import("./adverbs.js");
    modes.adverb.mount = mod.mountAdverb;
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const plan = buildAdverbDrillPlan({ quizzes: mod.ADVERB_QUIZZES, shuffle, count: 12, recentItemIds });
    if (!plan) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue: plan.queue, adverbDrill: true }, null, "高频副词与拟态词道场");
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startThemePack(themeId, repeat = false) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  startingReview = true;
  updateNavigation();
  try {
    if (historyRefresh) await waitForRecentHistory();
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const plan = buildThemePackPlan({ pack, themeId, recentItemIds, recentHistory, shuffle, count: 12 });
    if (!plan) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue: plan.queue, themePack: { themeId } }, null, `情景主题 · ${plan.theme.title}`);
    return true;
  } finally {
    startingReview = false;
    updateNavigation();
  }
}

async function startJlptExam(levelChoice = "N5", repeat = false, { timed = false } = {}) {
  if (!pack || pendingSave || startingReview || loadingTrack || failedTrack) return false;
  if (!repeat && inActiveReview()) return false;
  const levels = levelChoice === "ALL" ? new Set(["N5", "N4", "N3", "N2"]) : new Set([levelChoice]);
  startingReview = true;
  updateNavigation();
  try {
    if (historyRefresh) await waitForRecentHistory();
    const recentItemIds = new Set(repeat ? session.queue.map(({ item }) => item.id) : []);
    const plan = buildJlptFullExamPlan({ pack, levels, catalog: practiceCatalog(levels, "all"), recentItemIds, recentHistory });
    if (!plan) return false;
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    const isTimed = Boolean(timed || (repeat && session?.mockExam?.timed));
    const title = `${levelChoice} 五维全真模考${isTimed ? "（计时）" : ""}`;
    showReview(
      { queue: plan.queue, mockExam: { levelChoice, jlptFull: true, timed: isTimed }, jlptFull: true, examTimedSec: isTimed ? 720 : 0 },
      plan.catalog, title,
    );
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
  const activeLevels = levels.size ? levels : new Set(["N5", "N4", "N3", "N2"]);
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
    const plan = buildDailyLessonPlan({
      pack, activeLevels, register, existingCards: existing, cardsMap: cards,
      catalog: practiceCatalog(activeLevels, register), fullCat: fullCatalog(),
      recentHistory, earlyReviewKeys,
    });
    if (!plan) {
      $("review-status").textContent = "当前筛选下暂无可编排的微课题目。";
      return false;
    }
    if (!repeat && !session && result) advancePractice();
    practiceTouched = true;
    showReview({ queue: plan.queue, dailyLesson: true }, plan.catalog, "今日微课");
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
  const { tracks, label } = buildSessionShadowingTracks(session, pack);
  if (!tracks.length) return;
  shadowing.openPlaylist(tracks, label);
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
    if (session.mockExam.jlptFull) {
      if (await startJlptExam(session.mockExam.levelChoice, true)) $("leave-review").focus({ preventScroll: true });
    } else if (await startMockExam(session.mockExam.levelChoice, true)) {
      $("leave-review").focus({ preventScroll: true });
    }
  } else if (session?.starDrill) {
    if (await startStarDrill(session.starDrill.levelChoice, true)) $("leave-review").focus({ preventScroll: true });
  } else if (session?.listeningDrill) {
    if (await startListeningDrill(session.listeningDrill.levelChoice, true)) $("leave-review").focus({ preventScroll: true });
  } else if (session?.keigoDrill) {
    if (await startKeigoDrill(true)) $("leave-review").focus({ preventScroll: true });
  } else if (session?.counterDrill) {
    if (await startCounterDrill(true)) $("leave-review").focus({ preventScroll: true });
  } else if (session?.adverbDrill) {
    if (await startAdverbDrill(true)) $("leave-review").focus({ preventScroll: true });
  } else if (session?.themePack) {
    if (await startThemePack(session.themePack.themeId, true)) $("leave-review").focus({ preventScroll: true });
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
  stopExamTimer(false);
  if (session) {
    const snap = serializeSessionSnapshot(session, Boolean(result && !pendingSave));
    if (snap) persistSessionSnapshot(snap);
  }
  session = undefined;
  $("review-status").textContent = "";
  if (historyOnlyPractice()) {
    index = nextFreshIndex(practicePool(mode, selectedScope()), index, modes[mode].category, true);
  }
  showQuestion();
  refreshDueSummary();
  $("start-review").focus({ preventScroll: true });
}

$("session-resume-continue")?.addEventListener("click", () => {
  haptic(10);
  void resumeSavedSession();
});

$("session-resume-discard")?.addEventListener("click", () => {
  haptic(8);
  persistSessionSnapshot(null);
});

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

$("bookmark-toggle").addEventListener("click", () => {
  playTap();
  haptic(8);
  toggleCurrentBookmark();
  const category = modes[currentMode()].category;
  if (current) showToast(isBookmarked(current.id, category) ? "已加入收藏夹" : "已移出收藏夹", "info");
});
$("sfx-toggle")?.addEventListener("change", (event) => toggleSoundEffects(event.target.checked));
$("sfx-footer-toggle")?.addEventListener("click", () => toggleSoundEffects());
document.addEventListener("click", (event) => {
  const target = event.target?.closest?.("[data-tile],[data-particle],[data-choice],[data-dialogue-choice],[data-passage-option],[data-star-choice],[data-mode],.pill");
  if (!target || target.disabled) return;
  playTap();
});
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

let pendingComfortLoad = null;
let comfortReady = Promise.resolve();

function loadComfortPreferences(request, remount) {
  const comfortSignal = timeoutSignal(4000);
  const run = Promise.allSettled([
    storage.getMeta("daily_goal", { signal: comfortSignal }),
    storage.getMeta("bookmarked_items", { signal: comfortSignal }),
    storage.getMeta("blind_listen", { signal: comfortSignal }),
    storage.getMeta("theme_mode", { signal: comfortSignal }),
    storage.getMeta("font_scale", { signal: comfortSignal }),
    storage.getMeta("particle_input_mode", { signal: comfortSignal }),
    storage.getMeta("adaptive_scaffold", { signal: comfortSignal }),
  ]).then(([goalSaved, bookmarksSaved, blindSaved, themeSaved, fontSaved, pInputSaved, scaffoldSaved]) => {
    if (request !== submodePreferenceRequest) return;
    if (!bookmarksTouched && bookmarksSaved.status === "fulfilled" && Array.isArray(bookmarksSaved.value)) {
      bookmarks = bookmarksSaved.value
        .filter((entry) => entry && typeof entry.id === "string" && typeof entry.category === "string")
        .slice(0, 120);
      paintBookmarkButton();
    }
    if (!particleInputModeTouched && pInputSaved.status === "fulfilled") {
      particleInputMode = pInputSaved.value === "typing" ? "typing" : "choice";
      if (remount && !session && !result && mode === "particles") showQuestion();
    }
    if (!adaptiveScaffoldTouched && scaffoldSaved.status === "fulfilled" && typeof scaffoldSaved.value === "boolean") {
      adaptiveScaffold = scaffoldSaved.value;
    }
    if (!themeTouched && themeSaved.status === "fulfilled" && (themeSaved.value === "dark" || themeSaved.value === "light")) {
      themeMode = themeSaved.value;
      paintTheme();
    }
    if (!fontTouched && fontSaved.status === "fulfilled" && (fontSaved.value === "large" || fontSaved.value === "normal")) {
      fontScale = fontSaved.value;
      paintFontScale();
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
    const wave2Signal = timeoutSignal(4000);
    return Promise.allSettled([
      storage.getMeta("early_review_keys", { signal: wave2Signal }),
      storage.getMeta("grammar_notes", { signal: wave2Signal }),
      storage.getMeta("vocab_notebook", { signal: wave2Signal }),
      storage.getMeta("exam_history", { signal: wave2Signal }),
      storage.getMeta("shadow_prefs", { signal: wave2Signal }),
      storage.getMeta("assembly_neutral_hints", { signal: wave2Signal }),
      storage.getMeta("tts_auto_speak", { signal: wave2Signal }),
      storage.getMeta("tts_voice_name", { signal: wave2Signal }),
      storage.getMeta("assembly_distractor", { signal: wave2Signal }),
    ]).then(([earlySaved, notesSaved, vocabSaved, examSaved, shadowSaved, neutralSaved, autoSpeakSaved, voiceSaved, distractorSaved]) => {
      if (request !== submodePreferenceRequest) return;
      if (!assemblyDistractorTouched && distractorSaved.status === "fulfilled" && typeof distractorSaved.value === "boolean" && distractorSaved.value !== assemblyDistractor) {
        assemblyDistractor = distractorSaved.value;
        if (pack && !session && !result && currentMode() === "assembly") showQuestion();
      }
      if (neutralSaved.status === "fulfilled" && typeof neutralSaved.value === "boolean" && neutralSaved.value !== neutralHints) {
        neutralHints = neutralSaved.value;
        if (pack && currentMode() === "assembly" && !result) showQuestion();
      }
      if (autoSpeakSaved.status === "fulfilled" && typeof autoSpeakSaved.value === "boolean") {
        speech.setAutoSpeak(autoSpeakSaved.value);
      }
      if (voiceSaved.status === "fulfilled" && typeof voiceSaved.value === "string") {
        speech.setPreferredVoice(voiceSaved.value);
      }
      if (!shadowPrefsTouched && shadowSaved.status === "fulfilled" && shadowSaved.value && typeof shadowSaved.value === "object") {
        shadowPrefs = shadowSaved.value;
      }
      if (!examHistoryTouched && examSaved.status === "fulfilled" && Array.isArray(examSaved.value)) {
        examHistory = examSaved.value.filter((r) => r && typeof r.pct === "number").slice(0, 20);
      }
      if (!vocabNotebookTouched && vocabSaved.status === "fulfilled" && Array.isArray(vocabSaved.value)) {
        vocabNotebook = vocabSaved.value
          .filter((entry) => entry && typeof entry.w === "string")
          .slice(0, 200);
      }
      if (!grammarNotesTouched && notesSaved.status === "fulfilled" && notesSaved.value && typeof notesSaved.value === "object" && !Array.isArray(notesSaved.value)) {
        const cleaned = {};
        for (const [k, v] of Object.entries(notesSaved.value)) {
          if (typeof v === "string" && v.trim()) cleaned[k] = v.trim().slice(0, 120);
        }
        grammarNotes = cleaned;
      }
      if (!earlyReviewTouched && earlySaved.status === "fulfilled" && Array.isArray(earlySaved.value)) {
        earlyReviewKeys = new Set(earlySaved.value.filter((k) => typeof k === "string"));
      }
    });
  });
  comfortReady = run;
  return run;
}

function loadPreferences({ remount = false } = {}) {
  void storage.getMeta("furigana_mode").then((saved) => {
    const position = furiganaValues.findIndex(({ key }) => key === saved);
    if (!furiganaTouched) {
      furigana = position === -1 ? 0 : position;
      paintFurigana();
    }
  }).catch(() => {});

  const request = ++submodePreferenceRequest;
  const signal = timeoutSignal(4000);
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

  // Defer comfort preferences until loadPack renders the first question on cold boot so HTTP/1.1 sockets never starve.
  if (remount) {
    void submodeReady.then(() => loadComfortPreferences(request, true));
  } else {
    pendingComfortLoad = () => loadComfortPreferences(request, false);
  }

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
  if (current.listening || current.keigo || current.counter || current.adverb) return current.target_jp || "";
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
let qrRenderer = null;
async function paintPhoneQr(url) {
  lanUrl = url;
  if (!qrRenderer) {
    const mod = await import("./qrcode.js");
    qrRenderer = mod.renderQrSvg;
  }
  const theme = getComputedStyle(document.documentElement);
  $("qr-frame").innerHTML = qrRenderer(lanUrl, {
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
    const customSignal = timeoutSignal(4000);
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
    const isV48Dialogue = (item) => item.id.startsWith("dialogue_v48_");
    const isV59Dialogue = (item) => item.id.startsWith("dialogue_v59_");
    const isV61Dialogue = (item) => item.id.startsWith("dialogue_v61_");
    const isV73Dialogue = (item) => item.id.startsWith("dialogue_v73_");
    const isV81Dialogue = (item) => item.id.startsWith("dialogue_v81_");
    const isV90Dialogue = (item) => item.id.startsWith("dialogue_v90_");
    // Interleave each release in sequence to retain the order of older mixed-level tracks.
    const allDialogues = [
      ...byLevel(dialogues.filter((item) => !isSceneDialogue(item) && !isV5Dialogue(item) && !isV22Dialogue(item) && !isV26Dialogue(item) && !isV30Dialogue(item) && !isV48Dialogue(item) && !isV59Dialogue(item) && !isV61Dialogue(item) && !isV73Dialogue(item) && !isV81Dialogue(item) && !isV90Dialogue(item))),
      ...byLevel(dialogues.filter(isSceneDialogue)),
      ...byLevel(dialogues.filter(isV5Dialogue)),
      ...byLevel(dialogues.filter(isV22Dialogue)),
      ...byLevel(dialogues.filter(isV26Dialogue)),
      ...byLevel(dialogues.filter(isV30Dialogue)),
      ...byLevel(dialogues.filter(isV48Dialogue)),
      ...byLevel(dialogues.filter(isV59Dialogue)),
      ...byLevel(dialogues.filter(isV61Dialogue)),
      ...byLevel(dialogues.filter(isV73Dialogue)),
      ...byLevel(dialogues.filter(isV81Dialogue)),
      ...byLevel(dialogues.filter(isV90Dialogue)),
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
    void storage.getMeta("sound_effects", { signal: timeoutSignal(2500) }).then((savedSfx) => {
      if (request !== packRequest || soundEffectsTouched) return;
      if (typeof savedSfx === "boolean") {
        soundEffects = savedSfx;
        paintSoundEffects();
      }
    }).catch(() => {});
    void storage.getMeta(ACTIVE_SESSION_SNAPSHOT, { signal: timeoutSignal(2500) }).then((snap) => {
      if (request !== packRequest || session) return;
      if (snap && Array.isArray(snap.entries) && snap.cursor > 0 && snap.cursor < snap.entries.length) {
        savedSessionSnapshot = snap;
        paintSessionResumeBanner();
      }
    }).catch(() => {});
    if (pendingComfortLoad) {
      const runComfort = pendingComfortLoad;
      pendingComfortLoad = null;
      void runComfort();
    }
    if (!vocabIndex) {
      void Promise.all([import("./vocab.js"), storage.getDataPack("vocab_lookup.json")]).then(([vocabMod, list]) => {
        if (Array.isArray(list)) vocabIndex = vocabMod.buildVocabIndex(list);
        if (!vocabLookupReady) {
          vocabLookupReady = true;
          vocabMod.setupVocabLookup({
            el,
            button,
            speech,
            getIndex: () => vocabIndex,
            getLexemes: () => pack?.lexemes,
            getSentences: () => pack?.practiceItems,
            getNotebook: () => vocabNotebook,
            toggleNotebookWord: toggleVocabWord,
            openWordTable: showWordTableDialog,
          });
        }
      }).catch(() => {});
    }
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
  const catalog = makeCatalog([], [], new Set(["N5", "N4", "N3", "N2"]), "all", { lexemes: pack.lexemes, rapidItems: chosen });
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
  startStarDrill: (levelChoice) => startStarDrill(levelChoice, false),
  startJlptExam: (levelChoice, repeat = false, opts) => startJlptExam(levelChoice, repeat, opts),
  startListeningDrill: (levelChoice) => startListeningDrill(levelChoice, false),
  startKeigoDrill: () => startKeigoDrill(false),
  async openKeigoReference() {
    const keigoMod = await import("./keigo.js");
    $("details-title").textContent = "14 组必背特殊敬语对照表";
    $("details-content").replaceChildren(keigoMod.buildKeigoReferenceContent({ el, button, speech }));
    if (!$("details-dialog").open) $("details-dialog").showModal();
  },
  startCounterDrill: () => startCounterDrill(false),
  async openCounterReference() {
    const mod = await import("./counters.js");
    $("details-title").textContent = "12 组量词与日期读音速查表";
    $("details-content").replaceChildren(mod.buildCounterReferenceContent({ el, button, speech }));
    if (!$("details-dialog").open) $("details-dialog").showModal();
  },
  startAdverbDrill: () => startAdverbDrill(false),
  async openAdverbReference() {
    const mod = await import("./adverbs.js");
    $("details-title").textContent = "6 组高频易混副词速查表";
    $("details-content").replaceChildren(mod.buildAdverbReferenceContent({ el, button, speech }));
    if (!$("details-dialog").open) $("details-dialog").showModal();
  },
  startThemePack: (themeId) => startThemePack(themeId, false),
  themePacks: THEME_PACKS,
  getExamHistory: () => examHistory,
  speakText: (text) => speech.speak(text, 1),
});

$("path-open").addEventListener("click", () => {
  const activeLevels = [...selectedScope().levels];
  curriculum.open(activeLevels[0] || "N5");
});

const shadowing = setupShadowing({
  el,
  japanese,
  speech,
  getPrefs: () => shadowPrefs,
  savePrefs(prefs) {
    shadowPrefs = prefs;
    shadowPrefsTouched = true;
    shadowPrefsWrites = shadowPrefsWrites.then(() => storage.setMeta("shadow_prefs", prefs)).catch(() => {});
  },
  async getPlaylist(source) {
    if (!pack) return [];
    const withPair = (item) => ({
      ...item,
      pairText: item.pair_id ? (pack.byId.get(item.pair_id)?.target_jp || "") : "",
    });
    if (source === "dialogue_roleplay") {
      const { levels, register } = selectedScope();
      const activeLevels = levels.size ? levels : new Set(["N5", "N4", "N3", "N2"]);
      const pool = (pack.dialogues || []).filter((d) => activeLevels.has(d.level)
        && (register === "all" || d.register === register));
      const turns = [];
      for (const dlg of shuffle(pool)) {
        for (const [rIdx, round] of (dlg.rounds || []).entries()) {
          turns.push({
            roleplay: true,
            level: dlg.level,
            register: dlg.register,
            scenario: `${dlg.scenario}（第 ${rIdx + 1} 轮）`,
            promptJp: round.prompt.jp,
            promptParts: round.prompt.parts,
            promptZh: round.prompt.zh,
            target_jp: round.answer.text,
            replyParts: round.answer.parts,
            target_zh: round.target_zh,
          });
          if (turns.length >= 24) return turns;
        }
      }
      return turns;
    }
    if (source === "passages_listen") {
      const { levels, register } = selectedScope();
      const activeLevels = levels.size ? levels : new Set(["N5", "N4", "N3", "N2"]);
      const pool = (pack.passages || []).filter((p) => activeLevels.has(p.level)
        && (register === "all" || p.register === register));
      const sentences = [];
      for (const psg of shuffle(pool).slice(0, 8)) {
        const jpSentences = psg.full_jp.split(/(?<=[。！？])/).map((s) => s.trim()).filter(Boolean);
        const zhSentences = (psg.full_zh || "").split(/(?<=[。！？])/).map((s) => s.trim()).filter(Boolean);
        jpSentences.forEach((jp, idx) => {
          sentences.push({
            level: psg.level,
            register: psg.register,
            scenario: `${psg.genre} · ${psg.title}`,
            target_jp: jp,
            target_zh: zhSentences[idx] || psg.full_zh,
            blocks: [{ text: jp }],
          });
        });
      }
      return sentences.slice(0, 24);
    }
    if (source === "keigo_listen") {
      const { KEIGO_QUIZZES } = await import("./keigo.js");
      return shuffle([...KEIGO_QUIZZES]).map((q) => {
        const full = `${q.before}${q.answer}${q.after}`;
        return {
          level: q.level,
          register: "formal",
          scenario: `敬语 · ${q.scenario}`,
          target_jp: full,
          target_zh: q.prompt,
          blocks: [{ text: full }],
        };
      });
    }
    if (source === "vocab_notebook") {
      return vocabNotebook.map((entry) => ({
        level: entry.lv || "生词",
        register: "",
        scenario: "我的生词本",
        target_jp: entry.w,
        target_zh: `${entry.r ? `（${entry.r}）` : ""}${entry.m || ""}`,
        blocks: [{ text: entry.w, ruby: entry.r || undefined }],
      }));
    }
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
    const levels = ["N5", "N4", "N3", "N2"].includes(source)
      ? new Set([source])
      : selectedScope().levels;
    const pool = pack.practiceItems.filter((item) => levels.has(item.level) && item.target_jp);
    return balanceByGrammar(pool, { shuffle }).slice(0, 20).map(withPair);
  },
});

let vocabLookupReady = false;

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
  getExamHistory: () => examHistory,
  waitComfortReady: () => comfortReady,
  getBookmarks: () => bookmarks,
  getVocabNotebook: () => vocabNotebook,
  removeVocabWord(word) {
    vocabNotebook = vocabNotebook.filter((item) => item.w !== word);
    vocabNotebookTouched = true;
    vocabNotebookWrites = vocabNotebookWrites.then(() => storage.setMeta("vocab_notebook", vocabNotebook)).catch(() => {});
  },
  speakText: (text) => speech.speak(text, 1),
  openShadowVocab: () => shadowing.open("vocab_notebook"),
  getLexemes: () => pack?.lexemes,
  jumpToMode(targetMode) {
    if (session || !modes[targetMode]) return;
    const btn = document.querySelector(`[data-mode="${targetMode}"]`);
    if (btn) btn.click();
  },
  jumpToVerbForm(formKey) {
    if (session || !Object.hasOwn(RAPID_FORMS, formKey)) return;
    mode = "conjugation";
    verbVariant = "rapid";
    rapidForm = formKey;
    touchedRapidPreferences.add("form");
    writeVerbPreference("verb_rapid_form", formKey);
    for (const btn of $("mode-picker").querySelectorAll("[data-mode]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.mode === "conjugation"));
    }
    rememberSpecialVerbView();
    void switchTrack();
  },
  jumpToParticleFocus(focusKey) {
    if (session || !Object.hasOwn(PARTICLE_FOCUSES, focusKey)) return;
    mode = "particles";
    particleFocus = focusKey;
    particleFocusTouched = true;
    particleFocusWrites = particleFocusWrites
      .then(() => storage.setMeta("particle_focus", focusKey))
      .catch(() => {});
    for (const btn of $("mode-picker").querySelectorAll("[data-mode]")) {
      btn.setAttribute("aria-pressed", String(btn.dataset.mode === "particles"));
    }
    void switchTrack();
  },
  openPathLevel(lv) {
    curriculum.open(lv, "stages");
  },
  async startGrammarCard(entry) {
    if (!entry || !canStartFocusedReview()) return false;
    if (historyRefresh) await waitForRecentHistory();
    const queue = grammarQueue(entry.catalog, cards, { history: recentHistory });
    if (!queue.length) return false;
    if (result) advancePractice();
    practiceTouched = true;
    return focusedReview(entry.catalog, [], `语法专攻 · ${entry.card.title}`, queue);
  },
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
  vocabNotebookTouched = false;
  vocabNotebook = [];
  examHistoryTouched = false;
  examHistory = [];
  shadowPrefsTouched = false;
  shadowPrefs = null;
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
