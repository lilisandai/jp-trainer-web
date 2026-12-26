/**
 * Offline Tap-to-Lookup Japanese mini-dictionary + cloud-synced Personal Vocab Notebook.
 */

import { renderPitchBadge } from "./pitch.js";

export function buildVocabIndex(records = []) {
  const bySurface = new Map();
  const list = [];
  for (const item of records) {
    if (!item?.w) continue;
    bySurface.set(item.w, item);
    list.push(item);
  }
  return { bySurface, list };
}

export function lookupVocabEntry(index, surface, reading = "", contextText = "") {
  const clean = String(surface || "").trim();
  if (!clean || !index) return null;
  if (index.bySurface.has(clean)) return index.bySurface.get(clean);
  // Try matching longest compound around the clicked ruby inside contextText (e.g., 検品 + 体制 -> 検品体制)
  if (contextText) {
    for (const item of index.list) {
      if (item.w.length > clean.length && item.w.includes(clean) && contextText.includes(item.w)) {
        return item;
      }
    }
  }
  // Try verb/adjective stem prefix match (e.g., 食べ -> 食べる, 買 -> 買う, 安 -> 安い)
  if (clean.length >= 1) {
    const candidates = index.list.filter((item) => item.w.startsWith(clean) && item.w.length <= clean.length + 3);
    if (candidates.length) {
      if (reading) {
        const byReading = candidates.find((c) => c.r?.startsWith(reading));
        if (byReading) return byReading;
      }
      return candidates.sort((a, b) => a.w.length - b.w.length)[0];
    }
  }
  return {
    w: clean,
    r: reading || "",
    m: "句中情景词（可点下方朗读或加入生词本强化记忆）",
    p: "句中词块",
    lv: "",
    fallback: true,
  };
}

export function setupVocabLookup({
  el, button, speech, getIndex, getLexemes, getNotebook, toggleNotebookWord, openWordTable,
}) {
  const dialog = document.getElementById("vocab-dialog");
  const titleEl = document.getElementById("vocab-word-title");
  const bodyEl = document.getElementById("vocab-word-body");

  function openEntry(entry) {
    if (!dialog || !entry) return;
    titleEl.textContent = entry.w;
    bodyEl.replaceChildren();

    const metaRow = el("div", "vocab-meta-row");
    if (entry.lv) metaRow.append(el("span", "vocab-pill", entry.lv));
    if (entry.p) metaRow.append(el("span", "vocab-pill vocab-pill-muted", entry.p));
    if (entry.r) metaRow.append(el("span", "jp-text vocab-reading", entry.r));

    const lexeme = entry.lid ? getLexemes?.()?.get(entry.lid) : null;
    const pitch = lexeme ? renderPitchBadge(lexeme, el) : null;

    const meaning = el("p", "vocab-meaning", entry.m);
    const actions = el("div", "vocab-actions");

    const speakBtn = button("朗读", "btn");
    speakBtn.addEventListener("click", () => {
      if (!speech.speak(entry.w, 1, { sourceButton: speakBtn })) {
        speech.refresh();
      }
    });
    const slowBtn = button("慢读", "btn");
    slowBtn.addEventListener("click", () => {
      if (!speech.speak(entry.w, 0.72, { sourceButton: slowBtn })) {
        speech.refresh();
      }
    });

    const saveBtn = button("", "btn btn-primary");
    saveBtn.dataset.action = "toggle-vocab-save";
    const paintSave = () => {
      const saved = getNotebook().some((item) => item.w === entry.w);
      saveBtn.setAttribute("aria-pressed", String(saved));
      saveBtn.textContent = saved ? "★ 已在生词本" : "☆ 加入生词本";
    };
    paintSave();
    saveBtn.addEventListener("click", () => {
      toggleNotebookWord({
        w: entry.w,
        r: entry.r || "",
        m: entry.m || "",
        lv: entry.lv || "",
        lid: entry.lid || "",
      });
      paintSave();
    });

    actions.append(speakBtn, slowBtn, saveBtn);
    if (lexeme && openWordTable) {
      const tableBtn = button("查看常用变形表", "btn");
      tableBtn.dataset.action = "vocab-open-table";
      tableBtn.addEventListener("click", () => {
        dialog.close();
        openWordTable(lexeme);
      });
      actions.append(tableBtn);
    }

    bodyEl.append(metaRow);
    if (pitch) {
      const pRow = el("div", "vocab-pitch-row");
      pRow.append(el("span", "vocab-pitch-label", "东京音调："), pitch);
      bodyEl.append(pRow);
    }
    bodyEl.append(meaning, actions);
    if (!dialog.open) dialog.showModal();
  }

  function handleRubyClick(event) {
    if (event.defaultPrevented) return;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const ruby = target.closest("ruby");
    if (!ruby) return;
    // Never hijack interactive buttons, controls, or pre-answer prompts
    if (ruby.closest("button, a, input, select, summary")) return;
    const container = ruby.closest("#feedback, .passage-body, .dialogue-history, .pair-compare");
    if (!container) return;
    const idx = getIndex?.();
    if (!idx) return;
    let surface = "";
    for (const node of ruby.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) surface += node.textContent;
    }
    surface = surface.trim();
    const reading = ruby.querySelector("rt")?.textContent?.trim() || "";
    if (!surface) return;
    const entry = lookupVocabEntry(idx, surface, reading, container.textContent || "");
    if (entry) {
      event.preventDefault();
      event.stopPropagation();
      openEntry(entry);
    }
  }

  document.addEventListener("click", handleRubyClick);

  return {
    openWord(surface, reading = "", context = "") {
      const entry = lookupVocabEntry(getIndex?.(), surface, reading, context);
      if (entry) openEntry(entry);
    },
    openEntry,
  };
}
