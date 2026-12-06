import { conjugate } from "../conjugator.js";
import { romajiToHiragana } from "../romaji.js";
import { conjugationTag } from "../srs.js";

function normalizeKana(value) {
  return value.normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))
    .replace(/\s+/gu, "")
    .replace(/[。．.！!？?、,]+$/gu, "");
}

export function mountConjugation(root, item, ui) {
  const { el, button, japanese, shuffle, changed, variant, inputMode, lexemes } = ui;
  const slot = item.verb_slot;
  const word = lexemes.get(slot.base_id);
  const options = { honorificPrefix: slot.honorific_prefix };
  const target = conjugate(word, slot.target_form, options);
  const buttons = [];
  let choice = null;
  let composing = false;
  let locked = false;
  let input;

  const context = el("div", "verb-context");
  context.append(
    japanese({ text: word.dict_form, ruby: word.reading }, "verb-word"),
    el("span", "verb-hint", `${word.meaning} · ${slot.display_hint}`),
  );
  if (variant === "rapid" && ui.speakButton) {
    context.insertBefore(ui.speakButton(() => word.dict_form, "朗读原形"), context.lastChild);
  }

  if (variant === "sentence") {
    const sentence = el("div", "sentence jp-text");
    sentence.lang = "ja";
    for (const [index, block] of item.blocks.entries()) {
      if (index === slot.block_index) {
        sentence.append(el("span", "verb-blank", "＿＿"), slot.suffix || "");
      } else {
        sentence.append(japanese(block));
      }
    }
    root.append(sentence);
  }
  root.append(context);

  function select(index) {
    choice = buttons[index].value;
    for (const { control, value } of buttons) {
      control.setAttribute("aria-pressed", String(value === choice));
    }
    changed();
  }

  if (inputMode === "typing") {
    const label = el("label", "answer-label", "输入罗马字或假名");
    label.htmlFor = "verb-answer";
    input = el("input", "answer-input");
    input.id = label.htmlFor;
    input.lang = "ja";
    input.autocapitalize = "off";
    input.autocomplete = "off";
    input.setAttribute("autocorrect", "off");
    input.spellcheck = false;
    input.placeholder = "例 tabeta";
    input.setAttribute("aria-describedby", "kana-preview");
    const preview = el("p", "input-preview");
    preview.id = "kana-preview";
    function update() {
      const value = input.value.trim();
      preview.textContent = value && !composing ? `假名预览 ${romajiToHiragana(value, { finalize: false })}` : "";
      changed();
    }
    input.addEventListener("input", update);
    input.addEventListener("compositionstart", () => { composing = true; update(); });
    input.addEventListener("compositionend", () => { composing = false; update(); });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (composing || event.isComposing || event.altKey || event.ctrlKey || event.metaKey
          || document.querySelector("dialog[open]"))) event.preventDefault();
    });
    root.append(label, input, preview);
  } else {
    const choiceGrid = el("div", "verb-choices");
    choiceGrid.setAttribute("role", "group");
    choiceGrid.setAttribute("aria-label", "活用选项");
    const forms = [target, ...slot.distractor_forms.map((form) => conjugate(word, form, options))];
    for (const [index, value] of shuffle(forms).entries()) {
      const control = button("", "btn choice");
      control.dataset.verbChoice = value.text;
      control.setAttribute("aria-pressed", "false");
      control.append(japanese({ text: value.text, ruby: value.reading }));
      control.addEventListener("click", () => select(index));
      buttons.push({ control, value });
      choiceGrid.append(control);
    }
    root.append(choiceGrid);
  }

  return {
    ready: () => input ? !composing && Boolean(input.value.trim()) : choice !== null,
    keyboard(event) {
      if (locked || input || event.altKey || event.ctrlKey || event.metaKey || !/^[1-4]$/.test(event.key)) return;
      const index = Number(event.key) - 1;
      if (!buttons[index]) return;
      event.preventDefault();
      select(index);
    },
    check() {
      locked = true;
      const chosen = input ? normalizeKana(romajiToHiragana(input.value.trim())) : choice.text;
      const correct = chosen === target.text || chosen === normalizeKana(target.reading);
      if (input) input.disabled = true;
      for (const { control } of buttons) control.disabled = true;
      const details = el("ol");
      for (const step of target.steps) details.append(el("li", "", step));
      return {
        correct,
        chosen,
        expected: target.text,
        answer: variant === "sentence" ? item.blocks : [{ text: target.text, ruby: target.reading }],
        hint: target.steps.join("。") + "。",
        tag: conjugationTag(slot.target_form, word),
        detailTitle: "怎么变成这个词形",
        details: correct ? null : details,
      };
    },
  };
}
