import { romajiToHiragana } from "../romaji.js";
import { cardKey, matchesParticleSlot, PARTICLE_CONTEXT, particleSlotFreshness, particleTag } from "../srs.js";

function normalizeParticleInput(raw) {
  const cleaned = String(raw || "")
    .normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))
    .replace(/\s+/gu, "")
    .replace(/[。．.！!？?、,]+$/gu, "");
  if (!cleaned) return "";
  return romajiToHiragana(cleaned).replace(/\s+/gu, "");
}

function particleAnswerMatches(typedRaw, expected) {
  const converted = normalizeParticleInput(typedRaw);
  const target = normalizeParticleInput(expected);
  if (!converted) return { ok: false, converted, phoneticHint: "" };
  if (converted === target) return { ok: true, converted, phoneticHint: "" };
  // Friendly phonetic tolerance for common particle typing habits:
  // は (wa/ha), には (niwa/niha), では (dewa/deha), へ (e/he), を (o/wo).
  const rawLower = String(typedRaw || "").trim().toLowerCase();
  const phoneticMap = {
    "は": [["わ", "wa"], "口语读 wa，助词拼写固定为「は」（键盘输 ha）"],
    "には": [["にわ", "niwa"], "「には」里的「は」拼写输 ha"],
    "では": [["でわ", "dewa"], "「では」里的「は」拼写输 ha"],
    "へ": [["え", "e"], "方向助词读 e，拼写固定为「へ」（键盘输 he）"],
    "を": [["お", "o"], "宾语助词读 o，拼写固定为「を」（键盘输 wo）"],
  };
  const entry = phoneticMap[expected];
  if (entry && (converted === entry[0][0] || rawLower === entry[0][1])) {
    return { ok: true, converted: expected, phoneticHint: entry[1] };
  }
  return { ok: false, converted, phoneticHint: "" };
}

function preferredSlot(item, { cards, recentHistory, variant, particleFocus = "all" }) {
  const now = Date.now();
  const allSlots = item.particle_slots.map((slot, index) => {
    const key = cardKey(item.level, "particle", particleTag(item, slot, index));
    const card = cards?.get(key);
    const due = Boolean(card && Date.parse(card.due_at) <= now);
    const recent = particleSlotFreshness(recentHistory, item.id, key, now);
    return { index, slot, card, due, recent };
  });
  const matched = particleFocus === "all"
    ? allSlots
    : allSlots.filter(({ slot }) => matchesParticleSlot(slot, particleFocus));
  const slots = matched.length ? matched : allSlots;
  const first = slots[0];
  if (variant === "single") {
    const mastered = first.card?.repetitions >= 3 && first.card.interval_days >= 7;
    if (first.recent.needsRetry || !(mastered || first.recent.cooled)) return first.index;
    return slots.slice(1).find(({ card, due, recent }) => !card || due || recent.needsRetry)?.index ?? first.index;
  }
  slots.sort((a, b) => Number(b.due) - Number(a.due)
    || Number(Boolean(a.card)) - Number(Boolean(b.card))
    || (a.card?.repetitions ?? 0) - (b.card?.repetitions ?? 0)
    || a.index - b.index);
  return slots[0].index;
}

export function mountParticles(root, item, ui) {
  const { el, button, japanese, shuffle, changed, variant, onHintReset, particleFocus = "all", particleInputMode = "choice" } = ui;
  const preferred = item.particle_slots.length > 1 ? preferredSlot(item, ui) : 0;
  const slots = variant === "single" ? [item.particle_slots[preferred]] : item.particle_slots;
  const tagFor = (slot) => particleTag(item, slot, item.particle_slots.indexOf(slot));
  const options = slots.map((slot) => shuffle([slot.answer, ...slot.distractors]));
  const answers = slots.map(() => "");
  const rawInputs = slots.map(() => "");
  let slotStates = [];
  let active = variant === "multi" && particleFocus !== "all" ? Math.max(0, slots.indexOf(item.particle_slots[preferred])) : 0;
  let typingMode = particleInputMode === "typing";
  let composing = false;
  let locked = false;
  const sentence = el("div", "sentence jp-text");
  sentence.lang = "ja";
  const choices = el("div", "option-sets");
  root.append(sentence);
  if (slots.length > 1) {
    root.append(el("p", "instruction", "点空位可切换，依次填出每个助词。"));
  }
  root.append(choices);

  function nextEmptySlot(afterIndex) {
    const forward = answers.findIndex((ans, idx) => idx > afterIndex && !ans);
    if (forward !== -1) return forward;
    return answers.findIndex((ans, idx) => idx !== afterIndex && !ans);
  }

  function renderTypingBox() {
    const wrap = el("div", "particle-typing-box");
    const head = el("div", "particle-typing-head");
    const filledCount = answers.filter(Boolean).length;
    const label = el(
      "label",
      "answer-label",
      slots.length > 1
        ? `第 ${active + 1} / ${slots.length} 空（已填 ${filledCount}/${slots.length}）：输入假名或罗马字`
        : "输入助词假名或罗马字",
    );
    label.htmlFor = "particle-answer";
    const fallback = button("想不起来 · 改为点选", "btn btn-subtle");
    fallback.dataset.action = "particle-fallback-choice";
    fallback.disabled = locked;
    fallback.addEventListener("click", () => {
      typingMode = false;
      render();
      choices.querySelector("button")?.focus({ preventScroll: true });
    });
    head.append(label, fallback);

    const input = el("input", "answer-input");
    input.id = "particle-answer";
    input.lang = "ja";
    input.autocapitalize = "off";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.placeholder = "例如 ha / ga / ni / de / wo / nitsuite";
    input.value = rawInputs[active];
    input.disabled = locked;

    const preview = el("p", "kana-preview jp-text");
    preview.lang = "ja";
    const updatePreview = () => {
      const value = input.value.trim();
      const kana = value ? romajiToHiragana(value, { finalize: false }) : "";
      preview.textContent = kana ? `假名预览：${kana}` : "输入罗马字自动转假名（は 可输 ha 或 wa，を 可输 wo）";
    };
    updatePreview();

    const syncSlotLabel = () => {
      const btn = sentence.querySelector(`[data-particle-slot="${active}"]`);
      if (btn) {
        const display = answers[active] || "＿";
        btn.textContent = display;
        btn.setAttribute("aria-label", `第 ${active + 1} 空，${answers[active] || "未填写"}`);
      }
    };

    input.addEventListener("compositionstart", () => { composing = true; });
    input.addEventListener("compositionend", () => {
      composing = false;
      rawInputs[active] = input.value;
      answers[active] = normalizeParticleInput(input.value);
      updatePreview();
      syncSlotLabel();
      changed();
    });
    input.addEventListener("input", () => {
      rawInputs[active] = input.value;
      answers[active] = normalizeParticleInput(input.value);
      updatePreview();
      syncSlotLabel();
      changed();
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !composing && !event.isComposing && !locked) {
        const next = nextEmptySlot(active);
        if (next !== -1) {
          event.preventDefault();
          active = next;
          onHintReset?.();
          render();
          choices.querySelector("#particle-answer")?.focus({ preventScroll: true });
        }
      }
    });

    wrap.append(head, input, preview);
    choices.replaceChildren(wrap);
  }

  function render() {
    const focused = document.activeElement;
    const focusSlot = sentence.contains(focused) ? focused.dataset.particleSlot : undefined;
    const focusOption = choices.contains(focused) ? focused.dataset.particle : undefined;
    const focusInput = focused?.id === "particle-answer";
    sentence.replaceChildren();
    for (const [blockIndex, block] of item.blocks.entries()) {
      const slotIndex = slots.findIndex((slot) => slot.block_index === blockIndex);
      if (slotIndex === -1) {
        sentence.append(japanese(block, "sentence-chunk"));
        continue;
      }
      const { answer } = slots[slotIndex];
      const stem = {
        text: block.text.slice(0, -answer.length),
        ruby: block.ruby?.slice(0, -answer.length),
        hard: block.hard,
        parts: block.parts?.at(-1)?.text === answer ? block.parts.slice(0, -1) : undefined,
      };
      if (stem.text) sentence.append(japanese(stem, "sentence-chunk"));
      const slot = button(answers[slotIndex] || "＿", "btn choice particle-slot jp-text");
      slot.lang = "ja";
      slot.dataset.particleSlot = slotIndex;
      slot.setAttribute("aria-label", `第 ${slotIndex + 1} 空，${answers[slotIndex] || "未选择"}`);
      slot.setAttribute("aria-pressed", String(active === slotIndex));
      if (locked && slotStates[slotIndex]) slot.dataset.state = slotStates[slotIndex];
      slot.disabled = locked;
      slot.addEventListener("click", () => {
        if (active !== slotIndex) {
          active = slotIndex;
          onHintReset?.();
        }
        render();
        if (typingMode && !locked) choices.querySelector("#particle-answer")?.focus({ preventScroll: true });
      });
      sentence.append(slot);
    }

    if (typingMode && !locked) {
      renderTypingBox();
      if (focusInput || (window.matchMedia?.("(pointer: fine)")?.matches && !document.querySelector("dialog[open]"))) {
        choices.querySelector("#particle-answer")?.focus({ preventScroll: true });
      }
      changed();
      return;
    }

    const optionRow = el("div", "choice-row");
    optionRow.setAttribute("role", "group");
    optionRow.setAttribute("aria-label", "助词选项");
    for (const [optIndex, value] of options[active].entries()) {
      const option = button(value, "btn choice jp-text");
      option.lang = "ja";
      option.dataset.particle = value;
      option.setAttribute("aria-pressed", String(answers[active] === value));
      if (!locked) {
        option.dataset.shortcut = String(optIndex + 1);
      } else if (value === slots[active].answer) {
        option.dataset.state = answers[active] === value ? "correct" : "expected";
      } else if (value === answers[active]) {
        option.dataset.state = "wrong";
      }
      option.disabled = locked;
      option.addEventListener("click", () => pick(value, true));
      optionRow.append(option);
    }
    const filledCount = answers.filter(Boolean).length;
    const labelText = slots.length > 1
      ? `第 ${active + 1} / ${slots.length} 空 · 已填 ${filledCount}/${slots.length}`
      : "选择助词";
    choices.replaceChildren(el("p", "option-label", labelText), optionRow);
    if (!locked && focusSlot !== undefined) {
      sentence.querySelector(`[data-particle-slot="${focusSlot}"]`)?.focus({ preventScroll: true });
    }
    if (!locked && focusOption !== undefined) {
      ([...optionRow.children].find((option) => option.dataset.particle === focusOption) || optionRow.firstElementChild)
        ?.focus({ preventScroll: true });
    }
    changed();
  }

  function pick(value, focusNext = false) {
    answers[active] = value;
    rawInputs[active] = value;
    const next = nextEmptySlot(active);
    if (next !== -1) {
      active = next;
      onHintReset?.();
    }
    render();
    if (focusNext && next !== -1) choices.querySelector("button")?.focus({ preventScroll: true });
  }

  render();
  return {
    ready: () => answers.every(Boolean),
    hint(step) {
      if (locked) return null;
      const slot = slots[active];
      const tag = tagFor(slot);
      const suffix = tag.split("_").at(-1);
      const role = PARTICLE_CONTEXT[suffix];
      const prefix = slots.length > 1 ? `第 ${active + 1} 空` : "这个空位";
      if (step === 0) {
        const text = role
          ? `${prefix}要表达「${role}」，结合前后词义选择最贴切的助词。`
          : `${prefix}重在连接前后语义（因果 / 转折 / 条件 / 目的 / 范围），先读整句逻辑再选。`;
        return { text, more: Boolean(slot.distractors.some((d) => slot.wrong_feedback?.[d])) };
      }
      const distractor = slot.distractors.find((d) => slot.wrong_feedback?.[d]);
      if (!distractor) return null;
      return {
        text: `先排除「${distractor}」：${slot.wrong_feedback[distractor]}`,
        more: false,
      };
    },
    keyboard(event) {
      if (typingMode || locked || event.altKey || event.ctrlKey || event.metaKey || !/^[1-4]$/.test(event.key)) return;
      const option = options[active][Number(event.key) - 1];
      if (!option) return;
      event.preventDefault();
      pick(option);
    },
    check() {
      locked = true;
      const phoneticNotes = [];
      const evals = slots.map((slot, index) => {
        if (typingMode) {
          const matched = particleAnswerMatches(rawInputs[index] || answers[index], slot.answer);
          answers[index] = matched.converted || answers[index];
          if (matched.phoneticHint) phoneticNotes.push(matched.phoneticHint);
          return matched.ok;
        }
        return answers[index] === slot.answer;
      });
      slotStates = evals.map((ok) => (ok ? "correct" : "wrong"));
      const firstWrong = slotStates.indexOf("wrong");
      if (firstWrong !== -1) active = firstWrong;
      const mistakes = slots.flatMap((slot, index) => {
        if (evals[index]) return [];
        const actual = answers[index] || rawInputs[index];
        return [{
          title: `第 ${index + 1} 空：选了「${actual}」→ 正确应为「${slot.answer}」`,
          reason: slot.wrong_feedback[actual] || `这里需要表达该语境对应的助词「${slot.answer}」。`,
          tag: tagFor(slot),
        }];
      });
      const details = el("div");
      let banner = null;
      if (mistakes.length) {
        banner = el("div", "particle-derivation-callout");
        for (const { title, reason } of mistakes) {
          const itemBox = el("div", "particle-derivation-item");
          itemBox.append(el("p", "particle-mistake-head", title));
          if (reason) itemBox.append(el("p", "particle-derivation-reason", reason));
          banner.append(itemBox);
          details.append(el("p", "particle-mistake-head", title));
          if (reason) details.append(el("p", "", reason));
        }
      }
      render();
      return {
        correct: mistakes.length === 0,
        chosen: answers.join(" / "),
        expected: slots.map((slot) => slot.answer).join(" / "),
        answer: item.blocks,
        banner,
        hint: mistakes.length ? "" : (phoneticNotes[0] || ""),
        tag: mistakes[0]?.tag ?? tagFor(item.particle_slots[preferred]),
        detailTitle: "为什么选这个助词",
        details: mistakes.length ? details : null,
      };
    },
  };
}
