const ROLE_LABELS = {
  subject: "主语", topic: "话题", time: "时间", place: "地点",
  object: "对象", modifier: "修饰", predicate: "谓语",
};
const ROLE_LEGEND_ORDER = ["topic", "subject", "time", "place", "object", "modifier", "predicate"];
const DRAG_THRESHOLD = 6;
const SCROLL_EDGE = 56;

function buildDistractorBlock(item, blocks, shuffle) {
  if (item.custom || !Array.isArray(item.particle_slots) || !item.particle_slots.length) return null;
  const existingTexts = new Set(blocks.map((block) => block.text));
  const candidates = shuffle([...item.particle_slots]);
  for (const slot of candidates) {
    const orig = blocks[slot.block_index];
    if (!orig || !slot.answer || !orig.text.endsWith(slot.answer)) continue;
    const stemText = orig.text.slice(0, -slot.answer.length);
    if (!stemText) continue;
    const wrongChoices = shuffle([...(slot.distractors || [])]);
    for (const wrongP of wrongChoices) {
      if (!wrongP || wrongP === slot.answer) continue;
      const fakeText = stemText + wrongP;
      if (existingTexts.has(fakeText)) continue;
      const stemRuby = typeof orig.ruby === "string" && orig.ruby.endsWith(slot.answer)
        ? orig.ruby.slice(0, -slot.answer.length)
        : undefined;
      const stemParts = Array.isArray(orig.parts) && orig.parts.at(-1)?.text === slot.answer
        ? [...orig.parts.slice(0, -1), { text: wrongP }]
        : undefined;
      return {
        text: fakeText,
        ruby: stemRuby !== undefined ? stemRuby + wrongP : undefined,
        hard: orig.hard,
        role: orig.role,
        modifies: orig.modifies,
        parts: stemParts,
        _distractor: true,
        _expectedBlock: slot.block_index,
        _expectedText: orig.text,
        _expectedParticle: slot.answer,
        _wrongParticle: wrongP,
        _wrongFeedback: slot.wrong_feedback?.[wrongP] || "",
      };
    }
  }
  return null;
}

export function mountAssembly(root, item, ui) {
  const {
    el, button, japanese, shuffle, changed,
    neutralHints = false, onToggleHints,
    blindListen = false, distractorMode = false, onToggleDistractor,
    speakButton, autoListen,
  } = ui;
  const { blocks, valid_orders: orders } = item;
  const distractorBlock = distractorMode ? buildDistractorBlock(item, blocks, shuffle) : null;
  const allTiles = distractorBlock ? [...blocks, distractorBlock] : [...blocks];
  const bankOrder = shuffle(allTiles.map((_, index) => index));
  if (orders.some((order) => order.every((index, position) => index === bankOrder[position]))) {
    bankOrder.push(bankOrder.shift());
  }
  const slots = Array(blocks.length).fill(null);
  const placementOrder = [];
  let checkedStates = null;
  let selected = null;
  let neutral = Boolean(neutralHints);
  let locked = false;
  let drag = null;
  let lastDragEnd = null;

  const line = el("div", "block-line");
  line.setAttribute("role", "group");
  line.setAttribute("aria-label", "句子顺序");
  const bank = el("div", "block-bank");
  bank.setAttribute("role", "group");
  bank.setAttribute("aria-label", "可选语块");
  const title = el("div", "practice-heading");
  const titleActions = el("div", "practice-heading-actions");
  const hints = button("隐藏颜色提示", "btn");
  hints.setAttribute("aria-pressed", String(neutral));
  titleActions.append(hints);
  const distractorBtn = onToggleDistractor && !item.custom && Array.isArray(item.particle_slots) && item.particle_slots.length
    ? button(distractorMode ? "干扰块 开" : "干扰块 关", "btn")
    : null;
  if (distractorBtn) {
    distractorBtn.dataset.action = "toggle-distractor";
    distractorBtn.setAttribute("aria-pressed", String(Boolean(distractorMode)));
    distractorBtn.title = "在词库中混入 1 枚易混助词干扰块，同步强化助词与语序";
    distractorBtn.addEventListener("click", () => {
      if (locked) return;
      onToggleDistractor(!distractorMode);
    });
    titleActions.append(distractorBtn);
  }
  const bankTitle = el("h2", "", "可选语块");
  title.append(bankTitle, titleActions);
  const presentRoles = new Set(blocks.map(({ role }) => role));
  const roleLegend = el("div", "role-legend");
  roleLegend.setAttribute("aria-hidden", "true");
  if (!item.custom) {
    for (const role of ROLE_LEGEND_ORDER) {
      if (!presentRoles.has(role)) continue;
      const chip = el("span", "role-legend-item", ROLE_LABELS[role]);
      chip.dataset.role = role;
      roleLegend.append(chip);
    }
  }
  const instructions = el(
    "p",
    "instruction",
    distractorBlock
      ? "进阶造句：词库多混入 1 枚易混助词干扰块，选对助词并排好语序（剩余 1 块留空即可）。"
      : "点语块即可放入或拔回，也可以直接拖动换位或拖出。",
  );
  const distractorNote = el("p", "assembly-distractor-note");
  distractorNote.hidden = true;
  if (blindListen && item.target_jp && !item.custom) {
    const blindBar = el("div", "assembly-blind-bar");
    blindBar.append(el("span", "assembly-blind-label", "盲听拼块：听目标整句，按语序拼回语块"));
    if (speakButton) {
      blindBar.append(
        speakButton(() => item.target_jp, "常速听目标整句", 1),
        speakButton(() => item.target_jp, "慢速听目标整句", 0.72),
      );
    }
    root.append(blindBar);
    autoListen?.(item.target_jp);
  }
  const tools = el("div", "assembly-tools");
  const undo = button("撤回上一步");
  undo.dataset.action = "undo";
  const clear = button("全部清空重排");
  tools.append(undo, clear);
  root.append(instructions, line, title, roleLegend, distractorNote, bank, tools);

  function render() {
    const active = document.activeElement;
    const slotFocus = line.contains(active) ? active.dataset.slot : undefined;
    const tileFocus = bank.contains(active) ? active.dataset.tile : undefined;
    const remaining = bankOrder.filter((index) => !slots.includes(index));
    line.replaceChildren(...slots.map((index, position) => control(index, position)));
    bank.replaceChildren(...remaining.map((index, bankPos) => control(index, undefined, bankPos)));
    bank.classList.toggle("bank-empty", remaining.length === 0);
    if (remaining.length === 0 && !locked) {
      bank.append(el("span", "bank-placeholder", "点上方已放语块，或拖回这里即可拔出"));
    }
    const allFilled = !slots.includes(null);
    distractorNote.hidden = !(distractorBlock && !locked && allFilled);
    if (!distractorNote.hidden) {
      distractorNote.textContent = "已排满全部空位，下方保留 1 枚未用语块即可直接检查。";
    }
    if (slotFocus !== undefined) line.querySelector(`[data-slot="${slotFocus}"]`)?.focus({ preventScroll: true });
    if (tileFocus !== undefined) bank.querySelector(`[data-tile="${tileFocus}"]`)?.focus({ preventScroll: true });
    const hasPlaced = slots.some((index) => index !== null);
    undo.hidden = locked || !hasPlaced;
    clear.hidden = locked || !hasPlaced;
    tools.hidden = clear.hidden;
    roleLegend.hidden = neutral || !roleLegend.children.length;
    hints.textContent = neutral ? "显示颜色提示" : "隐藏颜色提示";
    hints.setAttribute("aria-pressed", String(neutral));
    if (distractorBtn) distractorBtn.disabled = locked;
    changed();
  }

  function control(index, position, bankPos) {
    const control = button("", "btn block-control");
    control.disabled = locked;
    if (position !== undefined) control.dataset.slot = position;
    if (index === null) {
      control.classList.add("slot-empty");
      control.setAttribute("aria-label", `第 ${position + 1} 格，空位`);
      control.append(el("span", "slot-number", String(position + 1)));
      return control;
    }
    control.dataset.tile = index;
    control.setAttribute("aria-pressed", String(selected === index));
    if (!neutral) control.dataset.role = allTiles[index].role;
    if (position !== undefined) {
      control.classList.add("slot-filled");
      if (checkedStates?.[position]) control.dataset.state = checkedStates[position];
      control.title = "点击拔回词库，或拖动换位";
      control.setAttribute("aria-label", `第 ${position + 1} 格，${allTiles[index].text}，点击拔回`);
    } else if (!locked && bankPos !== undefined && bankPos < 9) {
      control.dataset.shortcut = String(bankPos + 1);
    }
    control.append(japanese(allTiles[index], "block-word"));
    return control;
  }

  function removeFromHistory(tile) {
    const idx = placementOrder.indexOf(tile);
    if (idx !== -1) placementOrder.splice(idx, 1);
  }

  function put(index, position) {
    const from = slots.indexOf(index);
    const displaced = slots[position];
    if (from !== -1) {
      slots[from] = displaced;
    } else if (displaced !== null) {
      removeFromHistory(displaced);
    }
    slots[position] = index;
    removeFromHistory(index);
    placementOrder.push(index);
    selected = null;
    render();
  }

  function sendBack(index) {
    const position = slots.indexOf(index);
    if (position === -1) return;
    slots[position] = null;
    removeFromHistory(index);
    selected = null;
    render();
  }

  function undoLast() {
    while (placementOrder.length) {
      const tile = placementOrder.pop();
      if (slots.includes(tile)) {
        sendBack(tile);
        return;
      }
    }
    for (let pos = slots.length - 1; pos >= 0; pos -= 1) {
      if (slots[pos] !== null) {
        sendBack(slots[pos]);
        return;
      }
    }
  }

  function activate(control) {
    const tile = control.dataset.tile === undefined ? null : Number(control.dataset.tile);
    const inSlot = control.dataset.slot !== undefined;
    if (inSlot) {
      if (tile !== null) {
        // Clicking a placed tile immediately pulls it back out to the bank.
        sendBack(tile);
      } else if (selected !== null) {
        put(selected, Number(control.dataset.slot));
      }
      return;
    }
    if (tile !== null) {
      // Clicking a bank tile immediately fills the first empty slot.
      const nextEmpty = slots.indexOf(null);
      if (nextEmpty !== -1) {
        put(tile, nextEmpty);
      } else {
        selected = selected === tile ? null : tile;
        render();
      }
    }
  }

  root.addEventListener("click", (event) => {
    if (locked) return;
    if (lastDragEnd && event.isTrusted && performance.now() - lastDragEnd.time < 80
      && lastDragEnd.control === event.target.closest(".block-control")) {
      lastDragEnd = null;
      return;
    }
    const control = event.target.closest(".block-control");
    if (control) {
      activate(control);
    } else if (bank.contains(event.target) && selected !== null) {
      sendBack(selected);
    }
  });

  undo.addEventListener("click", undoLast);
  clear.addEventListener("click", () => {
    slots.fill(null);
    placementOrder.length = 0;
    selected = null;
    render();
  });
  hints.addEventListener("click", () => {
    neutral = !neutral;
    onToggleHints?.(neutral);
    render();
  });

  function dropSpot({ clientX, clientY, pointerType }) {
    const hit = document.elementFromPoint(clientX, clientY);
    const slot = hit?.closest("[data-slot]");
    if (slot && line.contains(slot)) return slot;
    if (bank.contains(hit)) return bank;
    if (!root.contains(hit)) return null;

    let nearest = null;
    let distance = pointerType === "touch" ? 18 : 10;
    for (const candidate of line.children) {
      const { left, right, top, bottom } = candidate.getBoundingClientRect();
      const dx = Math.max(left - clientX, clientX - right, 0);
      const dy = Math.max(top - clientY, clientY - bottom, 0);
      const gap = Math.hypot(dx, dy);
      if (gap < distance) {
        nearest = candidate;
        distance = gap;
      }
    }
    return nearest;
  }

  function highlightDrop(pointer) {
    const raw = dropSpot(pointer);
    // When pulling a tile out of a slot, highlight the bank whenever not targeting another slot.
    const target = raw || (drag.fromSlot !== -1 ? bank : null);
    if (target === drag.target) return;
    drag.target?.classList.remove("drop-target");
    drag.target = target;
    target?.classList.add("drop-target");
  }

  function scrollDuringDrag() {
    if (!drag) return;
    drag.scrollFrame = null;
    const pointer = drag.pointer;
    if (!root.isConnected) {
      finishDrag(pointer, true);
      return;
    }
    const before = window.scrollY;
    const distance = Math.max(0, pointer.clientY - (innerHeight - SCROLL_EDGE))
      - Math.max(0, SCROLL_EDGE - pointer.clientY);
    if (distance === 0) return;
    window.scrollBy(0, Math.sign(distance) * Math.min(14, Math.ceil(Math.abs(distance) / 4)));
    if (window.scrollY === before) return;
    highlightDrop(pointer);
    drag.scrollFrame = requestAnimationFrame(scrollDuringDrag);
  }

  root.addEventListener("pointerdown", (event) => {
    const control = event.target.closest(".block-control");
    if (drag || locked || !event.isPrimary || event.button !== 0 || !control) return;
    const tile = control.dataset.tile === undefined ? null : Number(control.dataset.tile);
    if (tile === null && event.pointerType !== "touch") return;
    const fromSlot = control.dataset.slot === undefined ? -1 : Number(control.dataset.slot);
    const events = new AbortController();
    drag = {
      id: event.pointerId, tile, fromSlot, control,
      x: event.clientX, y: event.clientY, ghost: null, target: null, events, scrollFrame: null,
    };
    const options = { signal: events.signal };
    document.addEventListener("pointermove", moveDrag, options);
    document.addEventListener("pointerup", (pointer) => finishDrag(pointer, false), options);
    document.addEventListener("pointercancel", (pointer) => finishDrag(pointer, true), options);
    window.addEventListener("blur", () => finishDrag(event, true), options);
  });

  function moveDrag(event) {
    if (event.pointerId !== drag?.id) return;
    if (!root.isConnected) {
      finishDrag(event, true);
      return;
    }
    if (drag.tile === null) return;
    if (!drag.ghost) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < DRAG_THRESHOLD) return;
      if (drag.control.hasPointerCapture(event.pointerId) || event.isTrusted) {
        root.setPointerCapture(event.pointerId);
      }
      const rect = drag.control.getBoundingClientRect();
      drag.width = rect.width;
      drag.height = rect.height;
      drag.offsetX = drag.x - rect.left;
      drag.offsetY = drag.y - rect.top + (event.pointerType === "touch" ? 12 : 0);
      drag.ghost = drag.control.cloneNode(true);
      drag.ghost.classList.add("drag-ghost");
      drag.ghost.removeAttribute("data-slot");
      drag.ghost.removeAttribute("data-tile");
      drag.ghost.removeAttribute("aria-pressed");
      drag.ghost.setAttribute("aria-hidden", "true");
      // Keep the preview inside the same active furigana setting.
      drag.ghost.tabIndex = -1;
      drag.ghost.style.width = `${drag.width}px`;
      drag.ghost.style.height = `${drag.height}px`;
      drag.ghost.style.paddingInline = getComputedStyle(drag.control).paddingInline;
      drag.control.classList.add("drag-source");
      if (drag.fromSlot !== -1) bank.classList.add("bank-pull-active");
      root.append(drag.ghost);
    }
    const left = Math.max(0, Math.min(event.clientX - drag.offsetX, innerWidth - drag.width));
    const top = Math.max(0, Math.min(event.clientY - drag.offsetY, innerHeight - drag.height));
    drag.ghost.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    drag.pointer = event;
    highlightDrop(event);
    if (drag.scrollFrame === null && (event.clientY < SCROLL_EDGE || event.clientY > innerHeight - SCROLL_EDGE)) {
      drag.scrollFrame = requestAnimationFrame(scrollDuringDrag);
    }
  }

  function suppressTouchClick(pointer) {
    // Rendering can move another button under the touch before Chromium sends its click.
    const events = new AbortController();
    const timeout = setTimeout(() => events.abort(), 700);
    const options = { capture: true, signal: events.signal };
    const stop = () => {
      clearTimeout(timeout);
      events.abort();
    };
    document.addEventListener("pointerdown", stop, options);
    document.addEventListener("click", (event) => {
      // Chromium mobile touch-adjustment can retarget the synthetic click up to ~32px onto a
      // neighboring button after DOM reflow; any real next tap fires pointerdown first (calling stop).
      if (!event.isTrusted || !event.detail
          || Math.hypot(event.clientX - pointer.clientX, event.clientY - pointer.clientY) >= 48) return;
      stop();
      event.preventDefault();
      event.stopImmediatePropagation();
    }, options);
  }

  function finishDrag(event, cancelled) {
    if (event.pointerId !== drag?.id) return;
    const { tile, fromSlot, ghost, target, events, control, x, y, id, scrollFrame } = drag;
    drag = null;
    events.abort();
    if (scrollFrame !== null) cancelAnimationFrame(scrollFrame);
    if (root.hasPointerCapture(id)) root.releasePointerCapture(id);
    bank.classList.remove("bank-pull-active");
    if (!ghost) {
      if (!cancelled && event.pointerType === "touch" && root.contains(control)
          && Math.hypot(event.clientX - x, event.clientY - y) < DRAG_THRESHOLD) {
        suppressTouchClick(event);
        control.focus({ preventScroll: true });
        activate(control);
      }
      return;
    }
    ghost.remove();
    control.classList.remove("drag-source");
    target?.classList.remove("drop-target");
    lastDragEnd = { time: performance.now(), control };
    if (cancelled) return;
    if (event.pointerType === "touch") suppressTouchClick(event);
    const drop = dropSpot(event);
    if (drop && drop !== bank && drop.dataset?.slot !== undefined) {
      put(tile, Number(drop.dataset.slot));
    } else if (drop === bank || fromSlot !== -1) {
      // Dragging a placed tile outside the slot area always pulls it cleanly back out.
      sendBack(tile);
    }
  }

  function keyboard(event) {
    if (locked || event.altKey || event.ctrlKey || event.metaKey) return;
    if (/^[1-9]$/.test(event.key)) {
      const tile = bank.querySelectorAll("[data-tile]")[Number(event.key) - 1];
      const nextEmpty = slots.indexOf(null);
      if (!tile || nextEmpty === -1) return;
      put(Number(tile.dataset.tile), nextEmpty);
    } else if (event.key === "Backspace") {
      undoLast();
    } else {
      return;
    }
    event.preventDefault();
  }

  render();
  return {
    ready: () => !slots.includes(null),
    keyboard,
    hint(step) {
      if (locked) return null;
      const preferred = orders.find((order) => slots.every((tile, pos) => tile === null || order[pos] === tile)) || orders[0];
      if (step === 0) {
        if (item.custom) {
          return { text: "先找句尾核心动作，再按时间、地点、对象依次排到前面。", more: slots.includes(null) };
        }
        const firstRole = ROLE_LABELS[blocks[preferred[0]].role] || "语块";
        const lastRole = ROLE_LABELS[blocks[preferred.at(-1)].role] || "谓语";
        const trapNote = distractorBlock ? "留意词库里有两块词干相同、助词不同，其中 1 块是干扰陷阱；" : "";
        return {
          text: `${trapNote}日语常把核心动作放句尾：可先试着以「${firstRole}」类语块开头，把「${lastRole}」放最后。`,
          more: slots.includes(null),
        };
      }
      const nextEmpty = slots.indexOf(null);
      if (nextEmpty === -1) return null;
      const targetTile = preferred[nextEmpty];
      return {
        text: `第 ${nextEmpty + 1} 格可以放「${blocks[targetTile].text}」（${ROLE_LABELS[blocks[targetTile].role] || "语块"}）。`,
        more: false,
      };
    },
    check() {
      locked = true;
      selected = null;
      const accepted = orders.find((order) => order.every((index, position) => index === slots[position]));
      const correct = Boolean(accepted);
      const bestOrder = accepted || orders.reduce((best, order) => {
        const matches = (candidate) => candidate.filter((idx, pos) => slots[pos] === idx).length;
        return matches(order) > matches(best) ? order : best;
      }, orders[0]);
      checkedStates = slots.map((tile, position) => (tile === bestOrder[position] ? "correct" : "wrong"));
      render();
      const answer = (accepted || orders[0]).map((index) => blocks[index]);
      const chosen = slots.map((index) => allTiles[index].text).join("");
      if (item.custom) {
        return { correct: chosen === item.target_jp, answer, chosen, hint: "对照你录入的原句，再试一次。" };
      }
      const pickedDistractor = slots.map((idx) => allTiles[idx]).find((tile) => tile?._distractor);
      const detailWrap = el("div");
      let banner = null;
      if (pickedDistractor) {
        const text = `干扰块陷阱：「${pickedDistractor.text}」误用助词「${pickedDistractor._wrongParticle}」，本题应选「${pickedDistractor._expectedText}」。${pickedDistractor._wrongFeedback ? ` ${pickedDistractor._wrongFeedback}` : ""}`;
        banner = el("p", "assembly-distractor-callout", text);
        detailWrap.append(el("p", "assembly-distractor-callout", text));
      } else if (distractorBlock && correct) {
        const text = `成功避开干扰块「${distractorBlock.text}」（正答为「${distractorBlock._expectedText}」）。`;
        banner = el("p", "assembly-distractor-callout", text);
        banner.dataset.state = "ok";
        const okDetail = el("p", "assembly-distractor-callout", text);
        okDetail.dataset.state = "ok";
        detailWrap.append(okDetail);
      } else if (!correct) {
        const diagBox = el("div", "assembly-order-callout");
        const reasons = [];
        const predIdx = bestOrder.at(-1);
        const placedPredPos = slots.indexOf(predIdx);
        if (placedPredPos !== -1 && placedPredPos !== slots.length - 1) {
          reasons.push(`谓语归位：核心谓语「${blocks[predIdx].text}」应放在句尾（你放在了第 ${placedPredPos + 1} 格）。`);
        }
        for (let i = 0; i < blocks.length; i += 1) {
          const targetIdx = blocks[i].modifies;
          if (typeof targetIdx !== "number" || targetIdx === predIdx) continue;
          const modPos = slots.indexOf(i);
          const tgtPos = slots.indexOf(targetIdx);
          if (modPos !== -1 && tgtPos !== -1 && modPos > tgtPos) {
            reasons.push(`修饰前置：「${blocks[i].text}」修饰「${blocks[targetIdx].text}」，日语修饰语须放在被修饰语前面。`);
            break;
          }
        }
        const firstDiff = bestOrder.findIndex((idx, pos) => slots[pos] !== idx);
        if (firstDiff !== -1) {
          const gotTile = allTiles[slots[firstDiff]];
          const wantTile = blocks[bestOrder[firstDiff]];
          if (gotTile && wantTile) {
            reasons.push(`第 ${firstDiff + 1} 格：你放了「${gotTile.text}」（${ROLE_LABELS[gotTile.role] || "语块"}），参考语序此处应为「${wantTile.text}」（${ROLE_LABELS[wantTile.role] || "语块"}）。`);
          }
        }
        const roleFlow = bestOrder.map((idx) => ROLE_LABELS[blocks[idx].role] || "语块").join(" → ");
        const head = el("p", "assembly-order-head");
        head.append(el("span", "verb-derivation-class", "语序诊断"), el("strong", "", `参考语分流：${roleFlow}`));
        diagBox.append(head);
        for (const msg of reasons.slice(0, 2)) {
          diagBox.append(el("p", "assembly-order-reason", msg));
        }
        banner = diagBox;
      }
      const list = el("ul", "structure-list");
      for (const block of answer) {
        const row = el("li");
        row.append(japanese(block), el("small", "", ROLE_LABELS[block.role] || "语块"));
        if (block.modifies !== null && blocks[block.modifies]) {
          row.append(el("small", "", "→"), japanese(blocks[block.modifies]));
        }
        list.append(row);
      }
      detailWrap.append(list);
      const trapHint = pickedDistractor
        ? `误选了干扰块「${pickedDistractor.text}」：${pickedDistractor._wrongFeedback || `此处应用「${pickedDistractor._expectedText}」。`}`
        : "先把核心动作放在句尾，再看其他语块在交代什么。";
      return {
        correct,
        answer,
        chosen,
        banner,
        tag: item.grammar_tags.find((tag) => tag.startsWith("syntax_")) || "syntax_block_order",
        hint: (pickedDistractor || (!correct && banner)) ? "" : trapHint,
        detailTitle: pickedDistractor ? "干扰块辨析与句法骨架" : "句法骨架",
        details: detailWrap,
      };
    },
  };
}
