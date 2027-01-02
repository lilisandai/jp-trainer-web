import { conjugate, isPseudoIchidan, mistakeDistractors, verbTeGroup } from "../conjugator.js";
import { renderPitchBadge } from "../pitch.js";
import { romajiToHiragana } from "../romaji.js";
import { classificationTag, conjugationTag, FORM_HINTS, FORM_LABELS, verbClass, VERB_CLASS_LABELS } from "../srs.js";

const GODAN_FORM_CUES = {
  masu: "把词尾假名移到「い段」再接「ます」",
  masu_negative: "把词尾移到「い段」再接「ません」",
  masu_past: "把词尾移到「い段」再接「ました」",
  masu_past_negative: "把词尾移到「い段」再接「ませんでした」",
  masu_stem: "把词尾移到「い段」即为ます词干",
  nai: "把词尾移到「あ段」再接「ない」（注意词尾「う」改「わ」）",
  nakatta: "先变ない形，再把「い」改成「かった」",
  potential: "把词尾移到「え段」再接「る」",
  passive: "把词尾移到「あ段」再接「れる」（词尾「う」改「わ」）",
  causative: "把词尾移到「あ段」再接「せる」（词尾「う」改「わ」）",
  causative_passive: "把词尾移到「あ段」再接「せられる」",
  conditional_ba: "把词尾移到「え段」再接「ば」",
  volitional: "把词尾移到「お段」再接「う」",
  imperative: "直接把词尾移到「え段」",
  prohibitive: "保留词典原形，直接加「な」",
  te_oku: "先变て形，再接「おく」",
  te_shimau: "先变て形，再接「しまう」",
  te_miru: "先变て形，再接「みる」",
  hajimeru: "先变ます词干（い段），再接「始める」",
  tsuzukeru: "先变ます词干（い段），再接「続ける」",
  owaru: "先变ます词干（い段），再接「終わる」",
  honorific: "お／ご ＋ ます词干 ＋ になる",
  humble: "お／ご ＋ ます词干 ＋ する",
};

function conjugationRuleHint(word, form) {
  if (word.pos === "i_adj") return `「${word.dict_form}」是い形容词：去掉词尾「い」变形（特例「いい」用词干「よ」）。`;
  if (word.pos === "na_adj") return `「${word.dict_form}」是な形容词：直接用词干接对应结尾（修饰名词加「な」，副词加「に」）。`;
  if (word.pos === "kuru") return `「${word.dict_form}」是三类不规则动词：ます／て／た用「き」，ない／被动／可能用「こ」，ば形用「く」。`;
  if (word.pos === "suru") return `「${word.dict_form}」是三类（する）动词：ます／て／た／ない用「し」，被动／使役用「さ」，可能形直接是「できる」。`;
  if (word.pos === "ichidan") {
    if (form === "prohibitive") return `「${word.dict_form}」是二类（一段）动词，禁止形保留原形直接加「な」。`;
    return `「${word.dict_form}」是二类（一段）动词：去掉词尾「る」直接接对应后缀。`;
  }
  const ending = word.reading.at(-1);
  const pseudo = isPseudoIchidan(word) ? "（注意：它是伪二类陷阱！）" : "";
  if (form === "te" || form === "ta") {
    const group = verbTeGroup(word);
    const teCue = word.irregular_tag === "iku_te" || word.dict_form.endsWith("行く")
      ? "特例：不走い音变，直接促音变「って／った」"
      : ending === "す" ? "词尾「す」变为「して／した」"
      : group === "voiced" ? (ending === "ぐ" ? "词尾「ぐ」い音变且读浊音「いで／いだ」" : "「む・ぶ・ぬ」拨音变且读浊音「んで／んだ」")
      : group === "sokuon" ? "「う・つ・る」促音变清音「って／った」"
      : "词尾「く」い音变清音「いて／いた」";
    return `「${word.dict_form}」是一类（五段）动词${pseudo}，${teCue}。`;
  }
  return `「${word.dict_form}」是一类（五段）动词${pseudo}：${GODAN_FORM_CUES[form] || "按五段音变规则接续"}。`;
}

const VERB_TABLE_FORMS = ["masu", "nai", "te", "ta", "potential", "passive", "causative", "volitional", "conditional_ba"];
const ADJ_TABLE_FORMS = ["desu", "nai", "te", "ta", "nakatta", "conditional_ba", "adverbial"];

export function buildConjugationTable(word, el, japanese) {
  const isAdj = word.pos === "i_adj" || word.pos === "na_adj";
  const formList = isAdj ? ADJ_TABLE_FORMS : VERB_TABLE_FORMS;
  const table = el("table", "verb-table");
  const classLabel = isAdj
    ? (word.pos === "i_adj" ? "い形容词" : "な形容词")
    : (isPseudoIchidan(word) ? `${VERB_CLASS_LABELS[verbClass(word)]} · 伪二类` : VERB_CLASS_LABELS[verbClass(word)]);
  const caption = table.createCaption();
  caption.append(`${word.dict_form}（${word.meaning}）· ${classLabel}`);
  const pitchBadge = renderPitchBadge(word, el);
  if (pitchBadge) caption.append(" ", pitchBadge);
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
    const tdHint = el("td", "verb-table-hint");
    tdHint.append(el("span", "", FORM_HINTS[form] || ""));
    if (result.steps?.length) {
      const stepBox = el("details", "verb-step-details");
      stepBox.append(el("summary", "verb-step-summary", "看推演"));
      const ol = el("ol", "verb-step-list");
      // Highlight stem vs changed ending using common prefix with dict_form
      let prefixLen = 0;
      const base = word.dict_form || "";
      while (prefixLen < base.length && prefixLen < result.text.length && base[prefixLen] === result.text[prefixLen]) {
        prefixLen += 1;
      }
      if (prefixLen > 0 && prefixLen < result.text.length) {
        const diffLi = el("li", "verb-step-diff");
        diffLi.append(
          el("span", "verb-stem", result.text.slice(0, prefixLen)),
          el("strong", "verb-ending", result.text.slice(prefixLen)),
          el("small", "", `（词干「${result.text.slice(0, prefixLen)}」+ 变化尾「${result.text.slice(prefixLen)}」）`),
        );
        ol.append(diffLi);
      }
      for (const step of result.steps) ol.append(el("li", "", step));
      stepBox.append(ol);
      tdHint.append(stepBox);
    }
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

function mountContraction(root, item, ui) {
  const { el, button, shuffle, changed, inputMode, speakButton } = ui;
  const buttons = [];
  let choice = null;
  let composing = false;
  let locked = false;
  let input;

  const sourceBox = el("div", "contraction-source");
  const sourceRow = el("div", "speech-row");
  const sourceText = el("p", "jp-text contraction-full", item.full_jp);
  sourceText.lang = "ja";
  sourceRow.append(el("span", "contraction-badge", "教材原型"), sourceText);
  if (speakButton) sourceRow.append(speakButton(() => item.full_jp, "朗读教材原型句", 1));
  sourceBox.append(sourceRow);
  root.append(sourceBox);

  const sentence = el("div", "sentence jp-text");
  sentence.lang = "ja";
  sentence.append(item.blank_before, el("span", "verb-blank", "＿＿"), item.blank_after);
  root.append(sentence);

  const ctx = el("div", "verb-context");
  const hint = el("span", "verb-hint");
  hint.append("把 ", el("strong", "jp-text", item.source_phrase), " 缩成自然日常口语");
  ctx.append(hint);
  root.append(ctx);

  function select(index) {
    choice = buttons[index].value;
    for (const { control, value } of buttons) {
      control.setAttribute("aria-pressed", String(value === choice));
    }
    changed();
  }

  if (inputMode === "typing") {
    const label = el("label", "answer-label", "输入口语缩约形（罗马字或假名）");
    label.htmlFor = "verb-answer";
    input = el("input", "answer-input");
    input.id = label.htmlFor;
    input.lang = "ja";
    input.autocapitalize = "off";
    input.autocomplete = "off";
    input.setAttribute("autocorrect", "off");
    input.spellcheck = false;
    input.placeholder = "例 matteru / wasurechatta";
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
    choiceGrid.setAttribute("aria-label", "口语缩约选项");
    const choices = shuffle([item.answer, ...item.distractors]);
    for (const [index, text] of choices.entries()) {
      const control = button(text, "btn choice jp-text");
      control.lang = "ja";
      control.dataset.verbChoice = text;
      control.dataset.shortcut = String(index + 1);
      control.setAttribute("aria-pressed", "false");
      control.addEventListener("click", () => select(index));
      buttons.push({ control, value: text });
      choiceGrid.append(control);
    }
    root.append(choiceGrid);
  }

  return {
    ready: () => input ? !composing && Boolean(input.value.trim()) : choice !== null,
    hint(step) {
      if (locked || step > 0) return null;
      return { text: `缩约规律：${item.rule_formula}`, more: false };
    },
    keyboard(event) {
      if (locked || input || event.altKey || event.ctrlKey || event.metaKey || !/^[1-4]$/.test(event.key)) return;
      const index = Number(event.key) - 1;
      if (!buttons[index]) return;
      event.preventDefault();
      select(index);
    },
    check() {
      locked = true;
      if (input) input.disabled = true;
      for (const { control } of buttons) control.disabled = true;
      const chosen = input ? normalizeKana(romajiToHiragana(input.value.trim())) : choice;
      const correct = chosen === item.answer || chosen === normalizeKana(item.answer_reading);
      if (input) {
        input.dataset.state = correct ? "correct" : "wrong";
      } else {
        for (const { control, value } of buttons) {
          delete control.dataset.shortcut;
          if (value === item.answer) control.dataset.state = correct ? "correct" : "expected";
          else if (value === choice) control.dataset.state = "wrong";
        }
      }
      const details = el("div", "verb-details");
      details.append(
        el("p", "", `缩约规律：${item.rule_formula}`),
        el("p", "", `原型句：${item.full_jp}`),
        el("p", "", `口语自然句：${item.target_jp}`),
        el("p", "", item.rule_tip),
      );
      return {
        correct,
        chosen,
        expected: item.answer,
        answer: [{ text: item.target_jp }],
        hint: `${item.rule_formula}。${item.rule_tip}`,
        tag: item.rule_tag,
        detailTitle: "口语缩约拆解",
        details,
      };
    },
  };
}

export function mountConjugation(root, item, ui) {
  if (ui.variant === "contraction" || item.contraction) {
    return mountContraction(root, item, ui);
  }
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
    hint(step) {
      if (locked) return null;
      if (classify) {
        if (step > 0) return null;
        return {
          text: word.reading.endsWith("る")
            ? "看「る」前一个假名的元音：不是 i/e 段肯定是一类；若是 i/e 段，再排除 12 个伪二类（帰る・入る・走る・知る・切る等）与三类（する・来る）。"
            : "先看是不是三类（する・来る）；其余不以「る」结尾的动词一律属于一类（五段）。",
          more: false,
        };
      }
      if (step === 0) {
        const hasStemStep = target.steps.length >= 2;
        return { text: conjugationRuleHint(word, slot.target_form), more: hasStemStep };
      }
      if (target.steps.length >= 2) {
        return { text: `第一步词干变化：${target.steps[0]}`, more: false };
      }
      return null;
    },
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
      let banner = null;
      const isAdj = word.pos === "i_adj" || word.pos === "na_adj";
      const pseudo = !isAdj && isPseudoIchidan(word);
      const classLabel = isAdj
        ? (word.pos === "i_adj" ? "い形容词" : "な形容词")
        : VERB_CLASS_LABELS[verbClass(word)];
      if (!correct) {
        banner = el("div", "verb-derivation-callout");
        const head = el("div", "verb-derivation-head");
        head.append(el("span", "verb-derivation-class", classLabel));
        if (pseudo) head.append(el("span", "verb-derivation-pseudo", "伪二类陷阱"));
        const base = word.dict_form || "";
        let prefixLen = 0;
        while (prefixLen < base.length && prefixLen < target.text.length && base[prefixLen] === target.text[prefixLen]) {
          prefixLen += 1;
        }
        const formula = el("span", "verb-derivation-formula jp-text");
        formula.lang = "ja";
        formula.append(`${base} → `);
        if (prefixLen > 0 && prefixLen < target.text.length) {
          formula.append(
            el("span", "verb-stem", target.text.slice(0, prefixLen)),
            el("strong", "verb-ending", target.text.slice(prefixLen)),
          );
        } else {
          formula.append(el("strong", "verb-ending", target.text));
        }
        head.append(formula);
        banner.append(head, el("p", "verb-derivation-rule", conjugationRuleHint(word, slot.target_form)));
      } else if (pseudo) {
        banner = el("div", "verb-derivation-callout");
        banner.dataset.state = "ok";
        banner.append(el(
          "p",
          "verb-derivation-rule",
          `已避开伪二类陷阱：「${word.dict_form}」虽以「${word.reading.slice(-2)}」结尾，但属一类五段动词，按五段音变变形。`,
        ));
      }
      return {
        correct,
        chosen,
        expected: target.text,
        answer: variant === "sentence" ? item.blocks : [{ text: target.text, ruby: target.reading }],
        banner,
        hint: input && !correct && chosen ? `你输入的是「${chosen}」。${baseHint}` : baseHint,
        tag: conjugationTag(slot.target_form, word),
        detailTitle: "怎么变成这个词形",
        details,
      };
    },
  };
}
