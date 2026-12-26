/**
 * Offline Tap-to-Lookup Japanese mini-dictionary + cloud-synced Personal Vocab Notebook.
 * Supports trailing okurigana disambiguation, adjacent compound ruby merging, pitch accent,
 * conjugation table jump, and live corpus example sentences with audio.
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

function normalizeOkuri(raw = "") {
  const m = String(raw || "").match(/^[ぁ-んー]+/);
  return m ? m[0] : "";
}

export function lookupVocabEntry(index, surface, reading = "", contextText = "", okurigana = "") {
  const clean = String(surface || "").trim();
  if (!clean || !index) return null;
  const okuri = normalizeOkuri(okurigana);

  // 1. Disambiguate conjugated stems using trailing okurigana + reading (e.g., 開(あ)+けました -> 開ける)
  if (okuri) {
    const stemMatches = index.list.filter((item) => item.w.startsWith(clean) && item.w.length > clean.length);
    if (stemMatches.length) {
      // Exact full word prefix inside surface + okuri (e.g. 見直 + した -> 見直す, 手伝 + った -> 手伝う)
      const fullHit = stemMatches.find((item) => `${clean}${okuri}`.startsWith(item.w));
      if (fullHit) return fullHit;
      // Match reading + first okurigana kana (e.g., あ + け -> あける; はい + り -> はいる)
      if (reading) {
        const prefix = `${reading}${okuri[0]}`;
        const exactOkuri = stemMatches.find((item) => item.r?.startsWith(prefix));
        if (exactOkuri) return exactOkuri;
      }
      // Match stem + first okurigana character directly
      const surfaceOkuri = stemMatches.find((item) => item.w.startsWith(`${clean}${okuri[0]}`));
      if (surfaceOkuri) return surfaceOkuri;
      // Match reading prefix on verb/adj stems
      if (reading) {
        const byReading = stemMatches
          .filter((item) => item.r?.startsWith(reading))
          .sort((a, b) => a.w.length - b.w.length);
        if (byReading.length) return byReading[0];
      }
    }
  }

  // 2. Exact match on surface
  if (index.bySurface.has(clean)) {
    const exact = index.bySurface.get(clean);
    if (!reading || !exact.r || exact.r.startsWith(reading[0])) return exact;
  }

  // 3. Longest compound match inside contextText (e.g., 検品 + 体制 -> 検品体制, 写 + 真 -> 写真)
  if (contextText) {
    let best = null;
    for (const item of index.list) {
      if (item.w.length > clean.length && item.w.includes(clean) && contextText.includes(item.w)) {
        if (!best || item.w.length > best.w.length) best = item;
      }
    }
    if (best) return best;
  }

  // 4. Exact match fallback even if reading differed slightly (rendaku / counter)
  if (index.bySurface.has(clean)) return index.bySurface.get(clean);

  // 5. Verb/adjective stem prefix match (e.g., 食べ -> 食べる, 買 -> 買う, 安 -> 安い)
  if (clean.length >= 1) {
    const candidates = index.list.filter((item) => item.w.startsWith(clean) && item.w.length <= clean.length + 3);
    if (candidates.length) {
      if (reading) {
        const byReading = candidates.filter((c) => c.r?.startsWith(reading));
        if (byReading.length) return byReading.sort((a, b) => a.w.length - b.w.length)[0];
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

function findCorpusExamples(entry, sentences = [], limit = 2) {
  if (!entry?.w || !sentences?.length) return [];
  const token = entry.w.replace(/[るうくぐすつぬぶむい]$/, "");
  const needle = token.length >= 2 ? token : entry.w;
  const picks = [];
  const seenIds = new Set();
  const seenZh = new Set();
  for (const item of sentences) {
    if (!item?.target_jp || !item.target_jp.includes(needle)) continue;
    if (seenIds.has(item.id) || (item.pair_id && seenIds.has(item.pair_id)) || seenZh.has(item.target_zh)) continue;
    seenIds.add(item.id);
    if (item.pair_id) seenIds.add(item.pair_id);
    if (item.target_zh) seenZh.add(item.target_zh);
    picks.push(item);
    if (picks.length >= limit) break;
  }
  return picks;
}

export function setupVocabLookup({
  el, button, speech, getIndex, getLexemes, getSentences, getNotebook, toggleNotebookWord, openWordTable,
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

    // Live corpus examples (up to 2 real sentences with audio)
    const examples = findCorpusExamples(entry, getSentences?.(), 2);
    if (examples.length) {
      const exBox = el("div", "vocab-examples");
      exBox.append(el("p", "vocab-examples-title", "句库真实例句"));
      for (const ex of examples) {
        const row = el("div", "vocab-example-item");
        const top = el("div", "vocab-example-top");
        const jp = el("span", "jp-text vocab-example-jp", ex.target_jp);
        jp.lang = "ja";
        const play = button("听", "btn vocab-example-play");
        play.addEventListener("click", () => {
          if (!speech.speak(ex.target_jp, 1, { sourceButton: play })) speech.refresh();
        });
        top.append(jp, play);
        row.append(top, el("small", "vocab-example-zh", ex.target_zh));
        exBox.append(row);
      }
      bodyEl.append(exBox);
    }

    if (!dialog.open) dialog.showModal();
  }

  function rubyText(node) {
    let text = "";
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) text += child.textContent;
    }
    return text.trim();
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

    const surface = rubyText(ruby);
    const reading = ruby.querySelector("rt")?.textContent?.trim() || "";
    if (!surface) return;

    // Check if adjacent ruby forms a known 2-part compound (e.g. <ruby>写</ruby><ruby>真</ruby>)
    const prevRuby = ruby.previousSibling?.nodeName === "RUBY" ? ruby.previousSibling : null;
    const nextRuby = ruby.nextSibling?.nodeName === "RUBY" ? ruby.nextSibling : null;
    const okuri = ruby.nextSibling?.nodeType === Node.TEXT_NODE ? ruby.nextSibling.textContent || "" : "";

    let entry = null;
    if (nextRuby) {
      const joined = surface + rubyText(nextRuby);
      if (idx.bySurface.has(joined)) entry = idx.bySurface.get(joined);
    }
    if (!entry && prevRuby) {
      const joined = rubyText(prevRuby) + surface;
      if (idx.bySurface.has(joined)) entry = idx.bySurface.get(joined);
    }
    if (!entry) {
      entry = lookupVocabEntry(idx, surface, reading, container.textContent || "", okuri);
    }
    if (entry) {
      event.preventDefault();
      event.stopPropagation();
      openEntry(entry);
    }
  }

  document.addEventListener("click", handleRubyClick);

  return {
    openWord(surface, reading = "", context = "", okurigana = "") {
      const entry = lookupVocabEntry(getIndex?.(), surface, reading, context, okurigana);
      if (entry) openEntry(entry);
    },
    openEntry,
  };
}
