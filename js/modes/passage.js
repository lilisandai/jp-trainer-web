/** Contextual Micro-Passage Cloze mode ("短文完形"). */

export function mountPassage(root, item, ui) {
  const { el, button, japanese, shuffle, changed, onHintReset, speakButton } = ui;
  const blanks = item.blanks || [];
  const options = blanks.map((slot) => shuffle([slot.answer, ...slot.distractors]));
  const answers = blanks.map(() => "");
  let slotStates = [];
  let active = 0;
  let locked = false;

  const header = el("div", "passage-head");
  header.append(
    el("span", "passage-genre", item.genre || "真实短文"),
    el("strong", "passage-title", item.title || item.scenario),
  );
  const summary = el("p", "passage-summary", item.summary_zh || "");
  const body = el("div", "passage-body jp-text");
  body.lang = "ja";
  const choices = el("div", "option-sets");
  const translationBox = el("div", "passage-translation");
  translationBox.hidden = true;

  root.append(header, summary, body, el("p", "instruction", "点击短文中的空位可切换，结合上下文依次填入最自然的表达。"), choices, translationBox);

  function render() {
    const focused = document.activeElement;
    const focusSlot = body.contains(focused) ? focused.dataset.passageSlot : undefined;
    const focusOpt = choices.contains(focused) ? focused.dataset.passageOption : undefined;
    body.replaceChildren();
    for (const seg of item.segments || []) {
      if (seg.text !== undefined) {
        if (seg.parts?.length && japanese) body.append(japanese({ text: seg.text, parts: seg.parts }));
        else body.append(document.createTextNode(seg.text));
        continue;
      }
      const slotIdx = seg.blank;
      const blankDef = blanks[slotIdx];
      const chosenVal = answers[slotIdx];
      const slotBtn = button("", "btn choice particle-slot passage-slot jp-text");
      slotBtn.lang = "ja";
      slotBtn.dataset.passageSlot = String(slotIdx);
      if (chosenVal && blankDef?.option_parts?.[chosenVal] && japanese) {
        slotBtn.append(japanese({ text: chosenVal, parts: blankDef.option_parts[chosenVal] }));
      } else {
        slotBtn.textContent = chosenVal || `（${slotIdx + 1}）`;
      }
      slotBtn.setAttribute("aria-label", `第 ${slotIdx + 1} 空，${chosenVal || "未选择"}`);
      slotBtn.setAttribute("aria-pressed", String(active === slotIdx));
      if (locked && slotStates[slotIdx]) slotBtn.dataset.state = slotStates[slotIdx];
      slotBtn.disabled = locked;
      slotBtn.addEventListener("click", () => {
        if (active !== slotIdx) {
          active = slotIdx;
          onHintReset?.();
        }
        render();
      });
      body.append(slotBtn);
    }

    const optionRow = el("div", "choice-row");
    optionRow.setAttribute("role", "group");
    optionRow.setAttribute("aria-label", `第 ${active + 1} 空选项`);
    const activeBlank = blanks[active];
    for (const [idx, value] of (options[active] || []).entries()) {
      const opt = button("", "btn choice jp-text");
      opt.lang = "ja";
      opt.dataset.passageOption = value;
      if (activeBlank?.option_parts?.[value] && japanese) {
        opt.append(japanese({ text: value, parts: activeBlank.option_parts[value] }));
      } else {
        opt.textContent = value;
      }
      opt.setAttribute("aria-pressed", String(answers[active] === value));
      if (!locked) {
        opt.dataset.shortcut = String(idx + 1);
      } else if (value === blanks[active].answer) {
        opt.dataset.state = answers[active] === value ? "correct" : "expected";
      } else if (value === answers[active]) {
        opt.dataset.state = "wrong";
      }
      opt.disabled = locked;
      opt.addEventListener("click", () => pick(value, true));
      optionRow.append(opt);
    }
    const filledCount = answers.filter(Boolean).length;
    const labelText = locked
      ? `第 ${active + 1} / ${blanks.length} 空${blanks[active]?.focus ? ` · ${blanks[active].focus}` : ""}`
      : `第 ${active + 1} / ${blanks.length} 空 · 已填 ${filledCount}/${blanks.length}`;
    choices.replaceChildren(el("p", "option-label", labelText), optionRow);

    if (locked && item.full_zh) {
      translationBox.hidden = false;
      const row = el("div", "speech-row");
      row.append(el("span", "passage-trans-label", "整篇参考译文"));
      if (speakButton) {
        row.append(
          speakButton(() => item.full_jp, "常速朗读整篇短文", 1),
          speakButton(() => item.full_jp, "慢速朗读整篇短文", 0.74),
        );
      }
      translationBox.replaceChildren(row, el("p", "passage-trans-text", item.full_zh));
    }

    if (!locked && focusSlot !== undefined) {
      body.querySelector(`[data-passage-slot="${focusSlot}"]`)?.focus({ preventScroll: true });
    }
    if (!locked && focusOpt !== undefined) {
      ([...optionRow.children].find((b) => b.dataset.passageOption === focusOpt) || optionRow.firstElementChild)
        ?.focus({ preventScroll: true });
    }
    changed();
  }

  function pick(value, focusNext = false) {
    answers[active] = value;
    let next = answers.findIndex((ans, idx) => idx > active && !ans);
    if (next === -1) next = answers.findIndex((ans) => !ans);
    if (next !== -1 && next !== active) {
      active = next;
      onHintReset?.();
    }
    render();
    if (focusNext && next !== -1) choices.querySelector("button")?.focus({ preventScroll: true });
  }

  render();
  return {
    ready: () => answers.every(Boolean),
    speechText: () => item.full_jp || "",
    hint(step) {
      if (locked) return null;
      const slot = blanks[active];
      if (!slot) return null;
      if (step === 0) {
        return {
          text: `第 ${active + 1} 空：${slot.hint}`,
          more: Boolean(slot.distractors.some((d) => slot.wrong_feedback?.[d])),
        };
      }
      const distractor = slot.distractors.find((d) => slot.wrong_feedback?.[d]);
      if (!distractor) return null;
      return {
        text: `可先排除「${distractor}」：${slot.wrong_feedback[distractor]}`,
        more: false,
      };
    },
    keyboard(event) {
      if (locked || event.altKey || event.ctrlKey || event.metaKey || !/^[1-4]$/.test(event.key)) return;
      const option = options[active]?.[Number(event.key) - 1];
      if (!option) return;
      event.preventDefault();
      pick(option);
    },
    check() {
      locked = true;
      slotStates = blanks.map((slot, idx) => (answers[idx] === slot.answer ? "correct" : "wrong"));
      const firstWrong = slotStates.indexOf("wrong");
      if (firstWrong !== -1) active = firstWrong;
      const mistakes = blanks.flatMap((slot, idx) => {
        const actual = answers[idx];
        if (actual === slot.answer) return [];
        return [{
          idx: idx + 1,
          focus: slot.focus || "上下文辨析",
          actual,
          expected: slot.answer,
          title: `第 ${idx + 1} 空（${slot.focus}）选了「${actual}」，应为「${slot.answer}」。`,
          reason: slot.wrong_feedback?.[actual] || slot.hint,
        }];
      });
      const details = el("div", "passage-details");
      let banner = null;
      if (mistakes.length) {
        banner = el("div", "passage-derivation-callout");
        for (const m of mistakes) {
          const itemBox = el("div", "particle-derivation-item");
          const head = el("p", "particle-mistake-head");
          head.append(
            el("span", "verb-derivation-class", `第 ${m.idx} 空 · ${m.focus}`),
            " ",
            `选了「${m.actual}」→ 应为「${m.expected}」`,
          );
          itemBox.append(head, el("p", "particle-derivation-reason", m.reason));
          banner.append(itemBox);
          details.append(el("p", "", m.title), el("p", "", m.reason));
        }
      }
      render();
      return {
        correct: mistakes.length === 0,
        chosen: answers.join(" / "),
        expected: blanks.map((s) => s.answer).join(" / "),
        answer: [{ text: item.full_jp }],
        banner,
        hint: mistakes.length ? "" : "",
        tag: `passage_${item.id}`,
        detailTitle: "短文逐空解析",
        details: mistakes.length ? details : null,
      };
    },
  };
}
