/**
 * JLPT Star-Order ("★ 星号语序排列 / 文の組み立て") exercise mode.
 * Deterministically derives unambiguous 4-slot star puzzles from sentences with >= 4 blocks
 * and valid_orders, verifying that the ★ position has a single unambiguous block across all valid orders.
 */

export function buildStarPuzzle(item) {
  const blocks = item?.blocks || [];
  const orders = item?.valid_orders || [];
  if (blocks.length < 4 || !orders.length) return null;
  const primary = orders[0];
  // Choose a 4-block contiguous window starting at offset (prefer middle/end window)
  const windowStart = blocks.length > 4 ? blocks.length - 4 : 0;
  const windowEnd = windowStart + 4;
  // Require that every valid_order agrees on prefix/suffix outside the 4-block window
  const prefix = primary.slice(0, windowStart);
  const suffix = primary.slice(windowEnd);
  for (const ord of orders) {
    if (ord.length !== primary.length) return null;
    for (let i = 0; i < windowStart; i += 1) if (ord[i] !== prefix[i]) return null;
    for (let i = windowEnd; i < ord.length; i += 1) if (ord[i] !== suffix[i - windowEnd]) return null;
  }
  // Pick a star position within [0..3] (prefer pos 2, then pos 1, then 3, then 0)
  // whose block index is identical across ALL valid_orders (100% unambiguous!)
  for (const relPos of [2, 1, 3, 0]) {
    const absPos = windowStart + relPos;
    const targetBlockIdx = primary[absPos];
    if (orders.every((ord) => ord[absPos] === targetBlockIdx)) {
      return {
        windowStart,
        windowEnd,
        starRelPos: relPos,
        starBlockIdx: targetBlockIdx,
        windowIndices: primary.slice(windowStart, windowEnd),
        prefixIndices: prefix,
        suffixIndices: suffix,
      };
    }
  }
  return null;
}

export function mountJlptStar(root, item, ui) {
  const { el, button, japanese, shuffle, changed } = ui;
  const puzzle = item.starPuzzle || buildStarPuzzle(item);
  if (!puzzle) {
    root.append(el("p", "", "此句暂不适用星号排序。"));
    return { ready: () => false, keyboard: () => {}, check: () => ({ correct: false, answer: item.blocks, chosen: "" }) };
  }
  const { blocks } = item;
  const optionIndices = shuffle([...puzzle.windowIndices]);
  let selectedBlock = null;
  let locked = false;

  const badge = el("p", "star-instruction", "将下方 4 个语块按自然日语语序排入空格，选出填在 ★ 位置的那一块：");
  const sentence = el("div", "sentence jp-text star-sentence");
  sentence.lang = "ja";

  function renderSlots() {
    sentence.replaceChildren();
    for (const idx of puzzle.prefixIndices) sentence.append(japanese(blocks[idx], "sentence-chunk"));
    for (let pos = 0; pos < 4; pos += 1) {
      const isStar = pos === puzzle.starRelPos;
      const slot = el("span", isStar ? "star-slot star-slot-target" : "star-slot");
      if (locked) {
        const realIdx = puzzle.windowIndices[pos];
        slot.append(japanese(blocks[realIdx]));
        if (isStar) slot.dataset.state = selectedBlock === puzzle.starBlockIdx ? "correct" : "expected";
      } else if (isStar && selectedBlock !== null) {
        slot.append("★ ", japanese(blocks[selectedBlock]));
      } else {
        slot.textContent = isStar ? "★" : "＿＿";
      }
      sentence.append(slot);
    }
    for (const idx of puzzle.suffixIndices) sentence.append(japanese(blocks[idx], "sentence-chunk"));
  }

  const choiceRow = el("div", "star-choices");
  choiceRow.setAttribute("role", "group");
  choiceRow.setAttribute("aria-label", "星号位置选项");
  const buttons = [];

  function select(idx) {
    selectedBlock = optionIndices[idx];
    for (const { control, blockIdx } of buttons) {
      control.setAttribute("aria-pressed", String(blockIdx === selectedBlock));
    }
    renderSlots();
    changed();
  }

  for (const [idx, blockIdx] of optionIndices.entries()) {
    const btn = button("", "btn choice jp-text");
    btn.lang = "ja";
    btn.dataset.starChoice = String(blockIdx);
    btn.dataset.shortcut = String(idx + 1);
    btn.setAttribute("aria-pressed", "false");
    btn.append(japanese(blocks[blockIdx]));
    btn.addEventListener("click", () => select(idx));
    buttons.push({ control: btn, blockIdx });
    choiceRow.append(btn);
  }

  root.append(badge, sentence, choiceRow);
  renderSlots();

  return {
    ready: () => selectedBlock !== null,
    hint(step) {
      if (locked) return null;
      if (step === 0) {
        const lastIdx = puzzle.windowIndices[3];
        return {
          text: `先确定这 4 块里最后收尾的是「${blocks[lastIdx].text}」，再倒推前面修饰与承接关系。`,
          more: true,
        };
      }
      const firstIdx = puzzle.windowIndices[0];
      return {
        text: `第 1 格应放「${blocks[firstIdx].text}」，由此就能推出第 ${puzzle.starRelPos + 1} 格（★）的内容。`,
        more: false,
      };
    },
    keyboard(event) {
      if (locked || event.altKey || event.ctrlKey || event.metaKey || !/^[1-4]$/.test(event.key)) return;
      const idx = Number(event.key) - 1;
      if (!buttons[idx]) return;
      event.preventDefault();
      select(idx);
    },
    check() {
      locked = true;
      const correct = selectedBlock === puzzle.starBlockIdx;
      for (const { control, blockIdx } of buttons) {
        control.disabled = true;
        delete control.dataset.shortcut;
        if (blockIdx === puzzle.starBlockIdx) control.dataset.state = correct ? "correct" : "expected";
        else if (blockIdx === selectedBlock) control.dataset.state = "wrong";
      }
      renderSlots();
      const orderedBlocks = item.valid_orders[0].map((idx) => blocks[idx]);
      const orderStr = puzzle.windowIndices.map((idx, pos) =>
        `${pos === puzzle.starRelPos ? "★" : pos + 1}.${blocks[idx].text}`).join(" → ");
      const details = el("div");
      details.append(
        el("p", "", `正确排列：${orderStr}`),
        el("p", "", `第 ${puzzle.starRelPos + 1} 格（★）固定为「${blocks[puzzle.starBlockIdx].text}」。`),
      );
      return {
        correct,
        chosen: blocks[selectedBlock]?.text || "",
        expected: blocks[puzzle.starBlockIdx]?.text || "",
        answer: orderedBlocks,
        hint: `正确顺序：${orderStr}`,
        tag: item.grammar_tags.find((t) => t.startsWith("syntax_")) || "syntax_block_order",
        detailTitle: "星号排序拆解",
        details,
      };
    },
  };
}
