import { conjugate, isPseudoIchidan, mistakeDistractors } from "../conjugator.js";
import { romajiToHiragana } from "../romaji.js";
import { classificationTag, conjugationTag, FORM_HINTS, FORM_LABELS, verbClass, VERB_CLASS_LABELS } from "../srs.js";

const VERB_TABLE_FORMS = ["masu", "nai", "te", "ta", "potential", "passive", "causative", "volitional", "conditional_ba"];
const ADJ_TABLE_FORMS = ["desu", "nai", "te", "ta", "nakatta", "conditional_ba", "adverbial"];

function buildConjugationTable(word, el, japanese) {
  const isAdj = word.pos === "i_adj" || word.pos === "na_adj";
  const formList = isAdj ? ADJ_TABLE_FORMS : VERB_TABLE_FORMS;
  const table = el("table", "verb-table");
  const classLabel = isAdj
    ? (word.pos === "i_adj" ? "い形容词" : "な形容词")
    : (isPseudoIchidan(word) ? `${VERB_CLASS_LABELS[verbClass(word)]} · 伪二类` : VERB_CLASS_LABELS[verbClass(word)]);
  table.createCaption().textContent = `${word.dict_form}（${word.meaning}）· ${classLabel}`;
  const tbody = table.createTBody();
  for (const form of formList) {
    let result;
    try {
      result = conjugate(word, form);
    } catch {
      continue;
    }
    const row = tbody.insertRow();
    const th = el("th", "", FORM_LABELS[form] || form);
    th.scope = "row";
    const tdForm = el("td");
    tdForm.append(japanese({ text: result.text, ruby: result.reading }));
    const tdHint = el("td", "verb-table-hint", FORM_HINTS[form] || "");
    row.append(th, tdForm, tdHint);
  }
  return table;
}

function normalizeKana(value) {
  return value.normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))
    .replace(/\s+/gu, "")
    .replace(/[。．.！!？?、,]+$/gu, "");
}

function classificationHint(word) {
  if (isPseudoIchidan(word)) {
    return `「${word.dict_form}（${word.reading}）」虽是 i/e 段 + る，却是常见的伪二类，按一类（五段）变形。`;
  }
  if (word.pos === "godan") return `词尾是「${word.reading.at(-1)}」，属于一类（五段）动词。`;
  if (word.pos === "ichidan") {
    return `词尾是「${word.reading.at(-2)} + る」（i/e 段 + る），属于二类（一段）动词，去「る」直接变形。`;
  }
  return `「${word.dict_form}」属于三类（不规则）动词。`;
}

export function mountConjugation(root, item, ui) {
  const { el, button, japanese, shuffle, changed, variant, inputMode, lexemes } = ui;
  const slot = item.verb_slot;
  const word = lexemes.get(slot.base_id);
  const classify = variant === "classify";
  const options = { honorificPrefix: slot.honorific_prefix, distractorForms: slot.distractor_forms };
  const target = classify ? null : conjugate(word, slot.target_form, options);
  const buttons = [];
  let choice = null;
  let composing = false;
  let locked = false;
  let input;

  const context = el("div", "verb-context");
  const hint = el("span", "verb-hint");
  hint.append(el("strong", "verb-meaning", word.meaning));
  if (!classify) hint.append(" ", el("span", "verb-form-pill", slot.display_hint));
  context.append(
    japanese({ text: word.dict_form, ruby: word.reading }, "verb-word"),
    hint,
  );
  if (variant !== "sentence" && ui.speakButton) {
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
  if (variant === "rapid" && FORM_HINTS[slot.target_form]) {
    root.append(el("p", "verb-purpose", `用途：${FORM_HINTS[slot.target_form]}`));
  }

  function select(index) {
    choice = buttons[index].value;
    for (const { control, value } of buttons) {
      control.setAttribute("aria-pressed", String(value === choice));
    }
    changed();
  }

  if (!classify && inputMode === "typing") {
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
    const choiceGrid = el("div", classify ? "verb-choices verb-class-choices" : "verb-choices");
    choiceGrid.setAttribute("role", "group");
    choiceGrid.setAttribute("aria-label", classify ? "动词分类选项" : "活用选项");
    const choices = classify ? Object.entries(VERB_CLASS_LABELS).map(([key, text]) => ({ key, text }))
      : shuffle([target, ...(variant === "rapid" ? mistakeDistractors(word, slot.target_form, options)
        : slot.distractor_forms.map((form) => conjugate(word, form, options)))]);
    for (const [index, value] of choices.entries()) {
      const control = button("", "btn choice");
      control.setAttribute("aria-pressed", "false");
      if (classify) {
        control.dataset.verbClass = value.key;
        control.textContent = `${index + 1}  ${value.text}`;
      } else {
        control.dataset.verbChoice = value.text;
        control.dataset.shortcut = String(index + 1);
        control.append(japanese({ text: value.text, ruby: value.reading }));
      }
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
      if (classify) buttons[index].control.focus({ preventScroll: true });
    },
    check() {
      locked = true;
      if (input) input.disabled = true;
      for (const { control } of buttons) control.disabled = true;
      if (classify) {
        const category = verbClass(word);
        const correct = choice.key === category;
        for (const { control, value } of buttons) {
          if (value.key === category) control.dataset.state = correct ? "correct" : "expected";
          else if (value.key === choice.key) control.dataset.state = "wrong";
        }
        const example = (form) => {
          const { text, reading } = conjugate(word, form);
          return { text, ruby: reading };
        };
        return {
          correct, chosen: choice.text, expected: VERB_CLASS_LABELS[category],
          answer: [example("masu"), { text: " ／ " }, example("te")],
          hint: classificationHint(word), tag: classificationTag(word),
          detailTitle: "这个词的常用变形",
          details: buildConjugationTable(word, el, japanese),
        };
      }
      const chosen = input ? normalizeKana(romajiToHiragana(input.value.trim())) : choice.text;
      const correct = chosen === target.text || chosen === normalizeKana(target.reading);
      if (input) {
        input.dataset.state = correct ? "correct" : "wrong";
      } else {
        for (const { control, value } of buttons) {
          delete control.dataset.shortcut;
          if (value.text === target.text) control.dataset.state = correct ? "correct" : "expected";
          else if (value === choice) control.dataset.state = "wrong";
        }
      }
      const details = el("div", "verb-details");
      const list = el("ol", "verb-steps");
      for (const step of target.steps) list.append(el("li", "", step));
      details.append(list, buildConjugationTable(word, el, japanese));
      const baseHint = target.steps.join("。") + "。";
      return {
        correct,
        chosen,
        expected: target.text,
        answer: variant === "sentence" ? item.blocks : [{ text: target.text, ruby: target.reading }],
        hint: input && !correct && chosen ? `你输入的是「${chosen}」。${baseHint}` : baseHint,
        tag: conjugationTag(slot.target_form, word),
        detailTitle: "怎么变成这个词形",
        details,
      };
    },
  };
}
