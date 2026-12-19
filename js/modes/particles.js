import { cardKey, matchesParticleSlot, PARTICLE_CONTEXT, particleSlotFreshness, particleTag } from "../srs.js";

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
  const { el, button, japanese, shuffle, changed, variant, onHintReset, particleFocus = "all" } = ui;
  const preferred = item.particle_slots.length > 1 ? preferredSlot(item, ui) : 0;
  const slots = variant === "single" ? [item.particle_slots[preferred]] : item.particle_slots;
  const tagFor = (slot) => particleTag(item, slot, item.particle_slots.indexOf(slot));
  const options = slots.map((slot) => shuffle([slot.answer, ...slot.distractors]));
  const answers = slots.map(() => "");
  let slotStates = [];
  let active = variant === "multi" && particleFocus !== "all" ? Math.max(0, slots.indexOf(item.particle_slots[preferred])) : 0;
  let locked = false;
  const sentence = el("div", "sentence jp-text");
  sentence.lang = "ja";
  const choices = el("div", "option-sets");
  root.append(sentence);
  if (slots.length > 1) {
    root.append(el("p", "instruction", "点空位可切换，依次选出每个助词。"));
  }
  root.append(choices);

  function render() {
    const focused = document.activeElement;
    const focusSlot = sentence.contains(focused) ? focused.dataset.particleSlot : undefined;
    const focusOption = choices.contains(focused) ? focused.dataset.particle : undefined;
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
      });
      sentence.append(slot);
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
    choices.replaceChildren(el("p", "option-label", slots.length > 1 ? `第 ${active + 1} 空` : "选择助词"), optionRow);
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
    const next = answers.findIndex((answer, index) => index > active && !answer);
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
      if (locked || event.altKey || event.ctrlKey || event.metaKey || !/^[1-4]$/.test(event.key)) return;
      const option = options[active][Number(event.key) - 1];
      if (!option) return;
      event.preventDefault();
      pick(option);
    },
    check() {
      locked = true;
      slotStates = slots.map((slot, index) => (answers[index] === slot.answer ? "correct" : "wrong"));
      const firstWrong = slotStates.indexOf("wrong");
      if (firstWrong !== -1) active = firstWrong;
      const mistakes = slots.flatMap((slot, index) => {
        const actual = answers[index];
        if (actual === slot.answer) return [];
        return [{
          title: `第 ${index + 1} 空选了「${actual}」，这里用「${slot.answer}」。`,
          reason: slot.wrong_feedback[actual],
          tag: tagFor(slot),
        }];
      });
      const details = el("div");
      for (const { title, reason } of mistakes) {
        details.append(el("p", "", title));
        if (reason) details.append(el("p", "", reason));
      }
      render();
      return {
        correct: mistakes.length === 0,
        chosen: answers.join(" / "),
        expected: slots.map((slot) => slot.answer).join(" / "),
        answer: item.blocks,
        hint: mistakes[0]?.reason || mistakes[0]?.title,
        tag: mistakes[0]?.tag ?? tagFor(item.particle_slots[preferred]),
        detailTitle: "为什么选这个助词",
        details: mistakes.length ? details : null,
      };
    },
  };
}
