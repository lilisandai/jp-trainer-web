/**
 * Post-answer feedback, dual-register comparison, golden-5s diagnostics,
 * and end-of-session diagnostic summary renderer.
 */

import { buildWrongDiagnostic } from "./diagnostics.js";
import { detectSurfaceGrammar, relatedGrammar } from "./grammar.js";

const SYNTAX_ROLE_ZH = {
  topic: "主题", subject: "主语", object: "宾语", predicate: "谓语",
  time: "时间", place: "地点", modifier: "修饰", clause: "从句",
  connector: "接续", adverb: "副词", target: "对象", means: "方式", reason: "原因",
};
const SYNTAX_CORE_ROLES = new Set(["topic", "subject", "object", "predicate"]);

export function buildSyntaxTree(item, { el, japanese }) {
  const blocks = item?.blocks;
  if (!Array.isArray(blocks) || blocks.length < 3) return null;
  if (item.rapid || item.classify || item.contraction || item.keigo) return null;
  if (!blocks.some((b) => b.role || typeof b.modifies === "number")) return null;

  const details = el("details", "syntax-tree-box");
  details.append(el("summary", "syntax-tree-summary", `查看句法骨架（谁修饰谁 · ${blocks.length} 块）`));
  const body = el("div", "syntax-tree-body");

  const coreBlocks = blocks.map((b, i) => ({ b, i })).filter(({ b }) => SYNTAX_CORE_ROLES.has(b.role) || b.modifies === null);
  if (coreBlocks.length) {
    const trunk = el("div", "syntax-trunk");
    trunk.append(el("span", "syntax-section-label", "核心主干"));
    const chips = el("div", "syntax-trunk-chips");
    for (const { b } of coreBlocks) {
      const chip = el("span", "syntax-chip");
      if (b.role) chip.dataset.role = b.role;
      chip.append(el("small", "syntax-role-tag", SYNTAX_ROLE_ZH[b.role] || "主干"), " ");
      const txt = el("span", "jp-text");
      txt.lang = "ja";
      txt.append(japanese ? japanese(b) : b.text);
      chip.append(txt);
      chips.append(chip);
    }
    trunk.append(chips);
    body.append(trunk);
  }

  const branches = blocks
    .map((b, i) => ({ b, i }))
    .filter(({ b, i }) => typeof b.modifies === "number" && b.modifies >= 0 && b.modifies < blocks.length && b.modifies !== i);
  if (branches.length) {
    const branchBox = el("div", "syntax-branches");
    branchBox.append(el("span", "syntax-section-label", "修饰指向（谁修饰谁）"));
    const list = el("ul", "syntax-branch-list");
    for (const { b } of branches) {
      const target = blocks[b.modifies];
      const li = el("li", "syntax-branch-item");
      const src = el("span", "jp-text syntax-src");
      src.lang = "ja";
      src.append(japanese ? japanese(b) : b.text);
      const dst = el("strong", "jp-text syntax-dst");
      dst.lang = "ja";
      dst.append(japanese ? japanese(target) : target.text);
      li.append(el("span", "syntax-role-tag", SYNTAX_ROLE_ZH[b.role] || "修饰"), src, el("span", "syntax-arrow", "↳ 修饰"), dst);
      list.append(li);
    }
    branchBox.append(list);
    body.append(branchBox);
  }
  details.append(body);
  return details;
}

export function buildPairComparison(pair, { el, japanese, makeSpeakButton }) {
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

export function renderSessionSummaryPanel(box, activeSession, { el, button, openGrammar, todayCount = null, dailyGoal = 15 }) {
  box.replaceChildren();
  const stats = activeSession?.stats;
  if (!stats || !stats.firstAttempts) {
    box.hidden = true;
    return;
  }
  const pct = Math.round((stats.firstCorrect / stats.firstAttempts) * 100);
  const ringTone = pct >= 85 ? "great" : pct >= 60 ? "good" : "keep";
  const ringTitle = pct === 100
    ? "完美通关！"
    : pct >= 85
      ? "表现出色！"
      : pct >= 60
        ? "稳步推进中"
        : "发现提分关键点";
  const circumference = 188.5;
  const dashOffset = +(circumference * (1 - pct / 100)).toFixed(2);
  const hero = el("div", "summary-hero");
  hero.dataset.tone = ringTone;

  const ringWrap = el("div", "summary-ring-wrap");
  ringWrap.innerHTML = `<svg class="summary-ring" viewBox="0 0 72 72" aria-hidden="true">`
    + `<circle class="summary-ring-bg" cx="36" cy="36" r="30"/>`
    + `<circle class="summary-ring-fg" cx="36" cy="36" r="30" style="--ring-offset:${dashOffset}"/>`
    + `</svg><strong class="summary-ring-pct">${pct}%</strong>`;

  const heroInfo = el("div", "summary-hero-info");
  const meter = el("meter", "sr-only");
  meter.max = stats.firstAttempts;
  meter.value = stats.firstCorrect;
  meter.setAttribute("aria-label", "本轮首答正确率");
  const scoreLine = el("strong", "summary-score-line", activeSession.mockExam
    ? `综合得分 ${pct}%（${stats.firstCorrect} / ${stats.firstAttempts}）`
    : `首答正确 ${stats.firstCorrect} / ${stats.firstAttempts} 题（${pct}%）`);
  const kpis = el("div", "summary-kpis");
  if (stats.wrongEntries.length === 0) {
    const badge = el("span", "summary-kpi-pill", "零失误通关");
    badge.dataset.tone = "great";
    kpis.append(badge);
  } else {
    const badge = el("span", "summary-kpi-pill", `已攻克 ${stats.wrongEntries.length} 项错题`);
    badge.dataset.tone = "good";
    kpis.append(badge);
  }
  if (todayCount !== null) {
    const goalBadge = el("span", "summary-kpi-pill", todayCount >= dailyGoal ? `今日 ${todayCount}/${dailyGoal} ✓` : `今日 ${todayCount}/${dailyGoal}`);
    if (todayCount >= dailyGoal) goalBadge.dataset.tone = "great";
    kpis.append(goalBadge);
  }
  heroInfo.append(el("span", "summary-hero-title", ringTitle), scoreLine, kpis, meter);
  hero.append(ringWrap, heroInfo);
  box.append(hero);
  if (activeSession.mockExam && stats.byCategory) {
    const verdict = pct >= 85
      ? "稳步过关！该阶段核心语感已扎实，可以放心进入下一阶段。"
      : pct >= 65
        ? "基本过关！建议一键订正下方错题，再刷一组易混辨析巩固。"
        : "发现几处关键短板，建议先订正本卷错题，再回「学习路径」逐阶打牢。";
    box.append(el("p", "exam-verdict", verdict));
    const names = { block: activeSession.jlptFull ? "★星号排序" : "语块拼装", particle: "助词卡扣", conjugation: "动词活用", dialogue: "情景对话", passage: "短文完形" };
    const breakdown = el("div", "exam-breakdown");
    for (const [cat, label] of Object.entries(names)) {
      const c = stats.byCategory[cat];
      if (!c?.total) continue;
      const chip = el("span", "exam-cat-chip", `${label} ${c.ok}/${c.total}`);
      chip.dataset.ok = String(c.ok === c.total);
      breakdown.append(chip);
    }
    if (activeSession.examElapsedSec != null && stats.firstAttempts > 0) {
      const mins = Math.floor(activeSession.examElapsedSec / 60);
      const secs = activeSession.examElapsedSec % 60;
      const avg = Math.max(1, Math.round(activeSession.examElapsedSec / stats.firstAttempts));
      const timeChip = el("span", "exam-time-chip", `用时 ${mins > 0 ? `${mins} 分 ` : ""}${secs} 秒 · 均速 ${avg} 秒/题`);
      breakdown.append(timeChip);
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
        open.addEventListener("click", () => openGrammar(wrong.card.id, open));
        li.append(open);
      }
      list.append(li);
    }
    box.append(list);
  } else {
    box.append(el("p", "summary-perfect", "本轮全部一次答对，节奏很稳！"));
  }
  const bits = [`本轮累计完成 ${stats.firstAttempts} 题`];
  if (stats.wrongEntries.length) bits.push(`当轮错题已全部重做攻克（${stats.wrongEntries.length} 项）`);
  if (todayCount !== null) {
    bits.push(todayCount >= dailyGoal
      ? `今日目标 ${todayCount}/${dailyGoal} 题 ✓ 已达标`
      : `今日进度 ${todayCount}/${dailyGoal} 题`);
  }
  box.append(el("p", "summary-gain", `本轮收获：${bits.join(" · ")}`));
  box.hidden = false;
}

export function renderFeedbackPanel(feedback, answer, {
  isRedo = false,
  current,
  category,
  pack,
  session,
  el,
  button,
  japanese,
  makeSpeakButton,
  autoSpeak,
  speech,
  renderGrammarCards,
  onRedo,
  onOpenDetails,
  onOpenTts,
  extraBadges,
}) {
  feedback.dataset.correct = String(answer.correct);
  const titleText = isRedo
    ? (answer.correct ? "订正通过！" : "再试一次")
    : (answer.correct ? "答对了" : "再看一眼");
  const headRow = el("div", "feedback-head");
  const iconWrap = el("span", answer.correct ? "feedback-badge feedback-badge-ok" : "feedback-badge feedback-badge-err");
  iconWrap.setAttribute("aria-hidden", "true");
  iconWrap.innerHTML = answer.correct
    ? '<svg viewBox="0 0 24 24"><path class="check-path" d="M5 13l4 4L19 7"/></svg>'
    : '<svg viewBox="0 0 24 24"><path d="M12 8v5m0 4h.01"/></svg>';
  const title = el("h2", "", titleText);
  headRow.append(iconWrap, title);
  const answerText = answer.answer.map((block) => block.text).join("").replace(/\s*／\s*/g, "。");
  const sentenceRow = el("div", "speech-row");
  const sentence = el("p", "jp-text feedback-sentence");
  sentence.lang = "ja";
  for (const block of answer.answer) sentence.append(japanese(block));
  const speakNormal = makeSpeakButton(() => answerText, "常速朗读答案", 1);
  const speakSlow = makeSpeakButton(() => answerText, "慢速朗读答案", 0.72);
  sentenceRow.append(sentence, speakNormal, speakSlow);

  feedback.replaceChildren(headRow, sentenceRow);
  if (extraBadges) feedback.append(extraBadges);
  if (answer.banner) feedback.append(answer.banner);
  if ((!answer.correct || current.classify) && answer.hint) feedback.append(el("p", "feedback-hint", answer.hint));

  const actions = el("div", "feedback-actions");
  if (!answer.correct) {
    const redo = button("趁热重做一遍");
    redo.dataset.action = "redo-current";
    redo.addEventListener("click", () => onRedo());
    actions.append(redo);
  }
  if (answer.details) {
    const open = button(answer.detailTitle);
    open.dataset.action = "details";
    open.setAttribute("aria-haspopup", "dialog");
    open.addEventListener("click", () => onOpenDetails(answer.detailTitle, answer.details));
    actions.append(open);
  }
  if (answer.dialogueLines?.length) {
    const playAll = button("听完整对话");
    playAll.dataset.action = "speak-dialogue";
    playAll.addEventListener("click", () => {
      if (!speech.speakSequence(answer.dialogueLines, 1, { sourceButton: playAll })) {
        speech.refresh();
        onOpenTts();
      }
    });
    const playAllSlow = button("慢速听完整对话");
    playAllSlow.dataset.action = "speak-dialogue-slow";
    playAllSlow.addEventListener("click", () => {
      if (!speech.speakSequence(answer.dialogueLines, 0.72, { sourceButton: playAllSlow })) {
        speech.refresh();
        onOpenTts();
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
        pairPanel = buildPairComparison(pair, { el, japanese, makeSpeakButton });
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
      pairPanel = buildPairComparison(pair, { el, japanese, makeSpeakButton });
      toggle.setAttribute("aria-expanded", "true");
      toggle.textContent = `收起${otherLabel}对照`;
    }
  }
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
  const syntaxTree = buildSyntaxTree(current, { el, japanese });
  if (syntaxTree) feedback.append(syntaxTree);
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
