export function mountDialogue(root, item, ui) {
  const { el, button, japanese, shuffle, changed, speakButton, autoSpeak, promptGrammar, onHintReset, blindListen = false, autoListen } = ui;
  const choices = item.rounds.map((round) => shuffle([round.answer, ...round.distractors]));
  const answers = [];
  let turn = 0;
  let selected;
  let checked = false;
  let revealed = !blindListen;
  let advanceBtn = null;

  function render() {
    const round = item.rounds[turn];
    const area = el("div", "dialogue-turn");
    area.append(el("p", "option-label", `第 ${turn + 1} / ${item.rounds.length} 轮`));
    if (turn > 0) {
      const history = el("div", "dialogue-history");
      history.setAttribute("aria-label", "前文对话");
      for (let i = 0; i < turn; i += 1) {
        const prev = item.rounds[i];
        const lineA = el("p", "dialogue-history-line");
        lineA.append(el("span", "dialogue-speaker", "对方："), japanese({ text: prev.prompt.jp, ruby: prev.prompt.ruby, parts: prev.prompt.parts }));
        const lineB = el("p", "dialogue-history-line dialogue-history-reply");
        lineB.append(el("span", "dialogue-speaker", "你："), japanese(prev.answer));
        history.append(lineA, lineB);
      }
      area.append(history);
    }
    const promptRow = el("div", "speech-row");
    const hidePrompt = blindListen && !revealed && !checked;
    if (hidePrompt) {
      const cover = button("先听对方说的话 · 点此查看原文", "btn blind-cover");
      cover.dataset.action = "reveal-dialogue-prompt";
      cover.addEventListener("click", () => {
        revealed = true;
        render();
      });
      promptRow.append(cover);
    } else {
      const question = el("p", "dialogue jp-text");
      question.append(japanese({ text: round.prompt.jp, ruby: round.prompt.ruby, parts: round.prompt.parts }));
      promptRow.append(question);
    }
    if (speakButton) {
      promptRow.append(
        speakButton(() => round.prompt.jp, "朗读对方说的话", 1),
        speakButton(() => round.prompt.jp, "慢速朗读对方说的话", 0.72),
      );
    }
    const target = el("h2", "dialogue-target", round.target_zh);
    area.append(promptRow);
    if (!hidePrompt) {
      area.append(el("p", "dialogue-meaning", round.prompt.zh));
      if (promptGrammar) {
        const hints = el("div", "prompt-grammar-hints");
        promptGrammar(hints, round.prompt.jp, round.answer.text);
        area.append(hints);
      }
    }
    area.append(target);
    const options = el("div", "dialogue-options");
    options.setAttribute("role", "group");
    options.setAttribute("aria-label", "接话选项");
    for (const [choiceIndex, choice] of choices[turn].entries()) {
      const option = button("", "btn choice");
      option.dataset.dialogueChoice = choice.text;
      option.disabled = checked;
      option.setAttribute("aria-pressed", String(choice === selected));
      if (!checked) {
        option.dataset.shortcut = String(choiceIndex + 1);
      } else if (choice === round.answer) {
        option.dataset.state = selected === choice ? "correct" : "expected";
      } else if (choice === selected) {
        option.dataset.state = "wrong";
      }
      option.append(japanese(choice));
      option.addEventListener("click", () => {
        selected = choice;
        updateOptions();
      });
      options.append(option);
    }
    area.append(options);
    const finalTurn = turn === item.rounds.length - 1;
    advanceBtn = null;
    if (!finalTurn) {
      advanceBtn = button(checked ? "继续下一句" : "确认这句", "btn btn-primary dialogue-advance");
      advanceBtn.id = "dialogue-advance";
      advanceBtn.addEventListener("click", () => {
        if (checked) {
          turn += 1;
          selected = undefined;
          checked = false;
          revealed = !blindListen;
          if (blindListen) autoListen?.(item.rounds[turn].prompt.jp);
        } else {
          if (!selected) return;
          answers.push(selected);
          checked = true;
          revealed = true;
          if (selected === round.answer) autoSpeak?.(round.answer.text);
        }
        render();
        onHintReset?.();
        const focus = checked ? root.querySelector("#dialogue-advance") : root.querySelector(".dialogue-target");
        if (focus) {
          focus.tabIndex = checked ? 0 : -1;
          focus.focus({ preventScroll: true });
        }
      });
      if (checked) {
        const feedback = el("div", "dialogue-response");
        feedback.setAttribute("role", "status");
        const correct = selected === round.answer;
        feedback.dataset.correct = String(correct);
        const row = el("div", "speech-row");
        const reply = el("div");
        if (correct) reply.append(el("span", "", "接对了："));
        reply.append(japanese(round.answer));
        row.append(reply);
        if (speakButton) {
          row.append(
            speakButton(() => round.answer.text, correct ? "朗读这句接话" : "朗读标准接话", 1),
            speakButton(() => round.answer.text, correct ? "慢速朗读这句接话" : "慢速朗读标准接话", 0.72),
          );
        }
        feedback.append(row);
        if (!correct) feedback.append(el("p", "", selected.feedback));
        area.append(feedback);
      }
      area.append(advanceBtn);
    }
    root.replaceChildren(area);
    updateOptions();

    function updateOptions() {
      for (const [i, option] of [...options.children].entries()) {
        option.setAttribute("aria-pressed", String(choices[turn][i] === selected));
      }
      if (advanceBtn) advanceBtn.disabled = !selected;
      changed();
    }
  }

  render();
  if (blindListen) autoListen?.(item.rounds[0].prompt.jp);
  return {
    ready: () => turn === item.rounds.length - 1 && Boolean(selected) && !checked,
    hidesCheckButton: () => turn < item.rounds.length - 1,
    canHint: () => !checked,
    revealPrompt() {
      if (revealed) return false;
      revealed = true;
      render();
      return true;
    },
    hint(step) {
      if (checked) return null;
      const round = item.rounds[turn];
      if (step === 0) {
        const regCue = item.register === "formal"
          ? "当前是「正式 / 敬体」场合，优先看带礼貌结尾（ます／です）且贴合目标意图的接话。"
          : "当前是「日常 / 朋友简体」场合，优先看自然简体且符合双方关系的接话。";
        return { text: regCue, more: Boolean(round.distractors.some((d) => d.feedback)) };
      }
      const wrong = round.distractors.find((d) => d.feedback);
      if (!wrong) return null;
      return { text: `先排除「${wrong.text}」：${wrong.feedback}`, more: false };
    },
    keyboard(event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (!checked && /^[1-4]$/.test(event.key)) {
        const option = root.querySelectorAll("[data-dialogue-choice]")[Number(event.key) - 1];
        if (!option) return;
        event.preventDefault();
        option.click();
      } else if (event.key === "Enter" && advanceBtn && !advanceBtn.disabled) {
        event.preventDefault();
        advanceBtn.click();
      }
    },
    speechText: () => item.rounds[turn].prompt.jp,
    check() {
      answers.push(selected);
      checked = true;
      if (!revealed) {
        revealed = true;
        render();
      }
      const finalRound = item.rounds[turn];
      for (const [i, option] of [...root.querySelectorAll("[data-dialogue-choice]")].entries()) {
        option.disabled = true;
        delete option.dataset.shortcut;
        const choice = choices[turn][i];
        if (choice === finalRound.answer) option.dataset.state = selected === choice ? "correct" : "expected";
        else if (choice === selected) option.dataset.state = "wrong";
      }
      const mistakes = answers.flatMap((choice, index) => choice === item.rounds[index].answer ? [] : [{
        round: index + 1,
        chosen: choice.text,
        expected: item.rounds[index].answer.text,
        feedback: choice.feedback,
      }]);
      const details = el("div");
      let banner = null;
      let hint = "";
      const regLabel = item.register === "formal" ? "正式敬体" : "日常简体";
      if (mistakes.length) {
        const first = mistakes[0];
        hint = mistakes.length > 1
          ? `第 ${first.round} 轮：共 ${mistakes.length} 轮答错，上方已列出逐轮辨析。`
          : `第 ${first.round} 轮：上方已列出语体与语法辨析。`;
        banner = el("div", "dialogue-derivation-callout");
        for (const { round, chosen, expected, feedback } of mistakes) {
          const itemBox = el("div", "particle-derivation-item");
          const head = el("p", "particle-mistake-head");
          head.append(
            el("span", "verb-derivation-class", `第 ${round} 轮 · ${regLabel}`),
            " ",
            `选了「${chosen}」→ 应接「${expected}」`,
          );
          itemBox.append(head, el("p", "particle-derivation-reason", feedback));
          banner.append(itemBox);
          details.append(el("p", "", `第 ${round} 轮：你选了「${chosen}」→ 应接「${expected}」`),
            el("p", "", feedback));
        }
      }
      return {
        correct: mistakes.length === 0,
        banner,
        hint,
        detailTitle: "各轮错因",
        details: mistakes.length ? details : null,
        chosen: answers.map((choice) => choice.text).join(" / "),
        expected: item.rounds.map((round) => round.answer.text).join(" / "),
        answer: item.rounds.flatMap((round, index) => [
          ...(index ? [{ text: " ／ " }] : []),
          round.answer,
        ]),
        dialogueLines: item.rounds.flatMap((round) => [round.prompt.jp, round.answer.text]),
      };
    },
  };
}
