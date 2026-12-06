export function mountDialogue(root, item, ui) {
  const { el, button, japanese, shuffle, changed, speakButton, promptGrammar } = ui;
  const choices = item.rounds.map((round) => shuffle([round.answer, ...round.distractors]));
  const answers = [];
  let turn = 0;
  let selected;
  let checked = false;
  let advanceBtn = null;

  function render() {
    const round = item.rounds[turn];
    const area = el("div", "dialogue-turn");
    area.append(el("p", "option-label", `第 ${turn + 1} / ${item.rounds.length} 轮`));
    const promptRow = el("div", "speech-row");
    const question = el("p", "dialogue jp-text");
    question.append(japanese({ text: round.prompt.jp, ruby: round.prompt.ruby, parts: round.prompt.parts }));
    promptRow.append(question);
    if (speakButton) promptRow.append(speakButton(() => round.prompt.jp, "朗读对方说的话"));
    const target = el("h2", "dialogue-target", round.target_zh);
    area.append(promptRow, el("p", "dialogue-meaning", round.prompt.zh));
    if (promptGrammar) {
      const hints = el("div", "prompt-grammar-hints");
      promptGrammar(hints, round.prompt.jp, round.answer.text);
      area.append(hints);
    }
    area.append(target);
    const options = el("div", "dialogue-options");
    options.setAttribute("role", "group");
    options.setAttribute("aria-label", "接话选项");
    for (const choice of choices[turn]) {
      const option = button("", "btn choice");
      option.dataset.dialogueChoice = choice.text;
      option.disabled = checked;
      option.setAttribute("aria-pressed", String(choice === selected));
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
        } else {
          if (!selected) return;
          answers.push(selected);
          checked = true;
        }
        render();
        const focus = checked ? root.querySelector("#dialogue-advance") : root.querySelector(".dialogue-target");
        if (focus) {
          focus.tabIndex = checked ? 0 : -1;
          focus.focus({ preventScroll: true });
        }
      });
      if (checked) {
        const feedback = el("div", "dialogue-response");
        feedback.setAttribute("role", "status");
        feedback.dataset.correct = String(selected === round.answer);
        if (selected === round.answer) {
          feedback.textContent = "接对了。";
        } else {
          feedback.append(japanese(round.answer), el("p", "", selected.feedback));
        }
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
  return {
    ready: () => turn === item.rounds.length - 1 && Boolean(selected) && !checked,
    hidesCheckButton: () => turn < item.rounds.length - 1,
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
      for (const option of root.querySelectorAll("[data-dialogue-choice]")) option.disabled = true;
      const wrong = answers.find((choice, index) => choice !== item.rounds[index].answer);
      return {
        correct: !wrong,
        hint: wrong?.feedback,
        chosen: answers.map((choice) => choice.text).join(" / "),
        expected: item.rounds.map((round) => round.answer.text).join(" / "),
        answer: item.rounds.flatMap((round, index) => [
          ...(index ? [{ text: " ／ " }] : []),
          round.answer,
        ]),
      };
    },
  };
}
