import { itemFreshness, makeCatalog, particleTag } from "./srs.js";

const PAGE_SIZE = 8;
const normalize = (text) => text.normalize("NFKC").toLowerCase();
const mastered = (card) => card.repetitions >= 3 && card.interval_days >= 7;
const surfaceMatchers = new WeakMap();
const grammarPriority = ["需加强", "已到期", "未练", "练习中", "已掌握"];

function itemTags(item) {
  return new Set([
    ...(item.grammar_tags || []),
    ...(item.particle_slots || []).map((slot, index) => particleTag(item, slot, index)),
    ...(item.verb_slot ? [`verb_${item.verb_slot.target_form}`] : []),
  ]);
}

export function linkGrammar(cards, items, lexemes) {
  const indexed = items.map((item) => ({ item, tags: itemTags(item) }));
  return cards.map((card) => {
    const tags = new Set(card.match_tags);
    const ids = new Set(card.item_ids);
    const matched = indexed.filter(({ item, tags: actual }) =>
      item.level === card.level && (ids.has(item.id) || card.match_tags.some((tag) => actual.has(tag))));
    const catalog = makeCatalog(matched.map(({ item }) => item), [], new Set([card.level]), "all", { lexemes });
    const linked = new Map();
    for (const [key, variants] of catalog) {
      if (variants[0].legacy) continue;
      const relevant = variants.filter((entry) => tags.has(entry.tag)
        || (entry.category === "conjugation" && tags.has(`verb_${entry.item.verb_slot.target_form}`)));
      if (relevant.length || variants[0].category === "block") linked.set(key, relevant.length ? relevant : variants);
    }
    const mastery = new Map([...linked].map(([key, [entry]]) => [
      key, entry.category === "conjugation" ? key.split("__")[0] : key,
    ]));
    const terms = normalize([card.title, card.summary, card.connection,
      ...card.contrast.flatMap(({ other, diff }) => [other, diff])].join(" "));
    return { card, ids, tags, catalog: linked, mastery, terms };
  });
}

export function relatedGrammar(links, item, category, { limit = 2 } = {}) {
  if (category === "dialogue") {
    return links.map(({ card }) => card)
      .filter((card) => card.level === item.level
        && card.dialogue_tags?.some((tag) => item.grammar_tags.includes(tag)))
      .slice(0, limit);
  }
  const actual = itemTags(item);
  const slotTags = (item.particle_slots || []).map((slot, index) => particleTag(item, slot, index));
  const form = item.verb_slot && `verb_${item.verb_slot.target_form}`;
  return links.filter(({ card }) => card.level === item.level)
    .map(({ card, tags, ids }) => {
      const matches = [...tags].filter((tag) => actual.has(tag));
      const syntax = matches.some((tag) => tag.startsWith("syntax_"));
      const active = (category === "particle" && slotTags.some((tag) => tags.has(tag)))
        || (category === "conjugation" && tags.has(form));
      return { card, score: 50 * Number(ids.has(item.id)) + 22 * Number(syntax)
        + 12 * Number(active) + Math.min(matches.length, 3) };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ card }) => card);
}

export function detectSurfaceGrammar(links, text, { excludeIds = [], limit = 4 } = {}) {
  const sentence = text?.normalize("NFKC").trim();
  if (!sentence || limit <= 0) return [];
  const excluded = new Set(excludeIds);
  const matches = new Map();
  for (const { card } of links) {
    if (excluded.has(card.id) || !card.surface_patterns?.length) continue;
    if (!surfaceMatchers.has(card)) {
      surfaceMatchers.set(card, card.surface_patterns.map((pattern) => new RegExp(pattern, "gu")));
    }
    for (const pattern of surfaceMatchers.get(card)) {
      for (const match of sentence.matchAll(pattern)) {
        if (!match[0]) continue;
        const length = match[0].length;
        const previous = matches.get(card.id);
        if (!previous || length > previous.length || (length === previous.length && match.index < previous.index)) {
          matches.set(card.id, { card, length, index: match.index });
        }
      }
    }
  }
  return [...matches.values()].sort((a, b) => b.length - a.length || a.index - b.index)
    .slice(0, limit).map(({ card }) => card);
}

function contrastKeys(title) {
  return normalize(title).replace(/[〜～\s]/gu, "").replace(/\([^()]*\)/gu, "").split(/[/・]/u);
}

const contrastAliases = new Map([
  ["てもいいですか", "てもいい"],
  ["たばかりだ", "ばかり"],
  ["たところ", "ところだ"],
  ["ことになっている", "ことになる"],
  ["とたんに", "たとたんに"],
]);

function contrastLink(links, current, { card_id, other, diff }) {
  if (card_id) return links.find(({ card }) => card.id === card_id && card.id !== current.id) ?? null;
  const exact = normalize(other).replace(/[〜～\s]/gu, "");
  const word = contrastKeys(other)[0];
  const key = contrastAliases.get(word) || word;
  const matches = links.filter(({ card }) => card.id !== current.id && contrastKeys(card.title).includes(key));
  const precise = matches.filter(({ card }) => normalize(card.title).replace(/[〜～\s]/gu, "") === exact);
  const qualified = matches.filter(({ card }) => {
    const meaning = normalize(card.title).match(/\(([^()]+)\)/u)?.[1];
    return meaning && normalize(diff).includes(meaning);
  });
  const candidates = precise.length ? precise : qualified.length === 1 ? qualified : matches;
  if (!candidates.length) return null;
  const nearby = candidates.filter(({ card }) => card.level === current.level);
  if (nearby.length) return nearby.length === 1 ? nearby[0] : null;
  // An unqualified particle can refer to several genuinely different cards.
  const titles = new Set(candidates.map(({ card }) => card.title));
  return titles.size === 1 ? candidates[0] : null;
}

export function grammarStatus(mastery, progress, now = Date.now()) {
  const cards = [...mastery].map(([key, fallback]) => progress.get(key) || progress.get(fallback));
  const practiced = cards.filter(Boolean);
  if (!practiced.length) return "未练";
  if (practiced.some((card) => (card.lapses > 0 && card.repetitions < 2)
    || (!mastered(card) && Date.parse(card.due_at) <= now))) return "需加强";
  if (practiced.length === cards.length && practiced.every(mastered)) return "已掌握";
  return "练习中";
}

function grammarFreshness(history, { item, category }, now) {
  const scoped = itemFreshness(history, item.id, category, { now });
  if (scoped.needsRetry || scoped.cooled) return scoped;
  // A different exercise format can still repeat a recently solved sentence.
  const sentence = itemFreshness(history, item.id, null, { now });
  return sentence.cooled ? sentence : scoped;
}

export function randomGrammarQueue(links, progress, {
  count = 10, register = "all", recentItemIds = new Set(), history = null, now = Date.now(), modeFilter = "",
} = {}) {
  const buckets = links.map(({ card, mastery, catalog }) => {
    const status = grammarStatus(mastery, progress, now);
    const due = status === "已掌握" && [...mastery].some(([key, fallback]) => {
      const review = progress.get(key) || progress.get(fallback);
      return review && Date.parse(review.due_at) <= now;
    });
    const allEntries = [...catalog.values()].flat();
    const scopedEntries = modeFilter ? allEntries.filter((entry) => entry.mode === modeFilter) : allEntries;
    return {
      id: card.id,
      priority: grammarPriority.indexOf(due ? "已到期" : status),
      entries: scopedEntries.map((entry) => ({
        entry, ...grammarFreshness(history, entry, now),
      })),
      used: 0,
      tie: Math.random(),
    };
  });
  const usedItems = new Set();
  const queue = [];
  const modeOrder = ["particles", "particles", "assembly", "particles", "conjugation"];
  while (queue.length < count) {
    const previous = queue.at(-1)?.grammarId;
    const candidates = [];
    for (const bucket of buckets) {
      if (bucket.id === previous) continue;
      const available = bucket.entries.filter(({ entry }) => !usedItems.has(entry.item.id));
      if (!available.length) continue;
      const fresh = available.filter(({ entry }) => !recentItemIds.has(entry.item.id));
      const pool = fresh.length ? fresh : available;
      const tier = pool.reduce((lowest, candidate) => Math.min(lowest, candidate.tier), 3);
      const best = pool.filter((candidate) => candidate.tier === tier);
      const preferred = register === "all" ? best : best.filter(({ entry }) => entry.item.register === register);
      const priority = tier === 0 ? 0 : tier === 3 ? 2 : 1;
      candidates.push({ bucket, pool: preferred.length ? preferred : best, fresh: fresh.length > 0, priority });
    }
    candidates.sort((a, b) => Number(b.fresh) - Number(a.fresh) || a.priority - b.priority || a.bucket.used - b.bucket.used
      || a.bucket.priority - b.bucket.priority || a.bucket.tie - b.bucket.tie);
    const next = candidates[0];
    if (!next) break;
    const { bucket, pool } = next;
    const mode = modeOrder[queue.length % modeOrder.length];
    const preferred = pool.filter(({ entry }) => entry.mode === mode);
    const particles = pool.filter(({ entry }) => entry.mode === "particles");
    const choices = preferred.length ? preferred : particles.length ? particles : pool;
    const oldest = choices[0].tier >= 2
      ? Math.min(...choices.map(({ lastPracticedAt }) => lastPracticedAt)) : null;
    const tied = oldest === null ? choices : choices.filter(({ lastPracticedAt }) => lastPracticedAt === oldest);
    const { entry } = tied[Math.floor(Math.random() * tied.length)];
    queue.push({ ...entry, grammarId: bucket.id });
    usedItems.add(entry.item.id);
    bucket.used += 1;
  }
  return queue;
}

export function grammarQueue(catalog, progress, { history = null, now = Date.now(), random = Math.random, modeFilter = "" } = {}) {
  const all = [...catalog.values()].flat();
  const filtered = modeFilter ? all.filter((entry) => entry.mode === modeFilter) : all;
  const source = filtered.length ? filtered : all;
  const candidates = source.map((entry) => ({
    entry, ...grammarFreshness(history, entry, now), tie: random(),
  }));
  const usedItems = new Set();
  const usedScenes = new Set();
  const usedKeys = new Set();
  const queue = [];
  const modes = ["particles", "assembly", "conjugation"].filter((mode) =>
    candidates.some(({ entry }) => entry.mode === mode));
  while (queue.length < 6) {
    const previous = queue.at(-1);
    const wanted = modes[queue.length % modes.length];
    const score = (entry) => 8 * Number(entry.mode === wanted)
      + 16 * Number(previous?.item.register !== entry.item.register)
      + 4 * Number(!usedScenes.has(entry.item.scenario))
      + 2 * Number(!usedKeys.has(entry.key))
      + Number(progress.get(entry.key)?.last_item_id !== entry.item.id);
    const next = candidates.reduce((best, candidate) => {
      if (usedItems.has(candidate.entry.item.id)) return best;
      if (!best) return candidate;
      const rank = candidate.tier - best.tier
        || score(best.entry) - score(candidate.entry)
        || candidate.lastPracticedAt - best.lastPracticedAt
        || candidate.tie - best.tie;
      return rank < 0 ? candidate : best;
    }, null);
    if (!next) break;
    const { entry } = next;
    queue.push(entry);
    usedItems.add(entry.item.id);
    usedScenes.add(entry.item.scenario);
    usedKeys.add(entry.key);
  }
  return queue;
}

export function setupGrammar({
  el, button, japanese, speakButton, links, getProgress, canStart, startPractice, startRandom,
  getNote, setNote,
}) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("grammar-dialog");
  const browser = $("grammar-browser");
  const detail = $("grammar-detail");
  const back = $("grammar-back");
  const previous = $("grammar-previous-card");
  const noteToggle = $("grammar-note-toggle");
  const randomFiltered = $("grammar-random-filtered");
  const list = $("grammar-list");
  const search = $("grammar-search");
  const level = $("grammar-level");
  const category = $("grammar-category");
  const status = $("grammar-status");
  const practiceMode = $("grammar-practice-mode");
  const prev = $("grammar-prev");
  const next = $("grammar-next");
  const error = $("grammar-progress-error");
  let progress = null;
  let link;
  let page = 0;
  let request = 0;
  let source;
  let filtered = [];
  const history = [];

  async function launchRandom(entries, count, label) {
    if (!await startRandom(entries, count, label, undefined, false, practiceMode?.value || "")) return;
    dialog.close();
    $("leave-review").focus({ preventScroll: true });
  }

  function badge(mastery) {
    const value = progress ? grammarStatus(mastery, progress) : "—";
    const node = el("span", "grammar-mastery", value);
    node.dataset.status = value;
    return node;
  }

  function scheduleNote(mastery) {
    if (!progress) return "";
    const practiced = [...mastery].map(([key, fallback]) => progress.get(key) || progress.get(fallback)).filter(Boolean);
    if (!practiced.length) return "";
    const now = Date.now();
    const earliest = Math.min(...practiced.map((card) => Date.parse(card.due_at) || Infinity));
    if (!Number.isFinite(earliest)) return "";
    if (earliest <= now) return "已到期";
    const days = Math.max(1, Math.ceil((earliest - now) / (24 * 60 * 60 * 1000)));
    return `${days} 天后复习`;
  }

  function scheduleBadge(mastery) {
    const note = scheduleNote(mastery);
    const node = el("span", "grammar-schedule", note ? `· ${note}` : "");
    node.hidden = !note;
    return node;
  }

  function depthBadge(entry) {
    const catNames = [["block", "语序"], ["particle", "助词"], ["conjugation", "活用"]];
    const byCat = new Map();
    for (const [key, entries] of entry.catalog) {
      const cat = entries[0]?.category;
      if (!cat || !catNames.some(([k]) => k === cat)) continue;
      if (!byCat.has(cat)) byCat.set(cat, []);
      byCat.get(cat).push(key);
    }
    const dims = catNames.filter(([cat]) => byCat.has(cat)).map(([cat, label]) => {
      const keys = byCat.get(cat);
      const cardsForCat = progress ? keys.map((k) => progress.get(k)).filter(Boolean) : [];
      const masteredCat = cardsForCat.some((c) => c.repetitions >= 3 && c.interval_days >= 7);
      const practicedCat = cardsForCat.length > 0;
      return { label, state: masteredCat ? "已掌握" : practicedCat ? "练习中" : "未练", masteredCat };
    });
    const node = el("span", "grammar-depth");
    if (!dims.length) {
      node.hidden = true;
      return node;
    }
    const doneCount = dims.filter((d) => d.masteredCat).length;
    node.textContent = doneCount === dims.length
      ? (dims.length >= 3 ? "· 三维通关✓" : "· 全维通关✓")
      : `· 深度 ${doneCount}/${dims.length}`;
    node.dataset.complete = String(doneCount === dims.length);
    node.title = dims.map((d) => `${d.label}：${d.state}`).join(" · ");
    return node;
  }

  function renderList() {
    const tokens = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    const matches = links().filter(({ card, mastery, terms }) =>
      (!level.value || card.level === level.value) && (!category.value || card.category === category.value)
      && (!status.value || (status.value === "有笔记"
        ? Boolean(getNote?.(card.id))
        : (progress && grammarStatus(mastery, progress) === status.value)))
      && tokens.every((token) => terms.includes(token)));
    filtered = matches.filter(({ catalog }) => catalog.size);
    randomFiltered.disabled = !canStart() || !filtered.length;
    const pages = Math.ceil(matches.length / PAGE_SIZE);
    page = Math.max(0, Math.min(page, pages - 1));
    let summary = matches.length ? `符合条件 ${matches.length} 张` : "当前筛选没有匹配的语法卡。";
    if (matches.length && progress) {
      const counts = { 已掌握: 0, 需加强: 0, 练习中: 0 };
      for (const { mastery } of matches) {
        const s = grammarStatus(mastery, progress);
        if (Object.hasOwn(counts, s)) counts[s] += 1;
      }
      const bits = Object.entries(counts).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`);
      if (bits.length) summary += ` · ${bits.join(" / ")}`;
    }
    $("grammar-results").textContent = summary;
    $("grammar-pages").hidden = pages < 2;
    $("grammar-page").textContent = `第 ${page + 1} / ${pages} 页`;
    prev.disabled = page === 0;
    next.disabled = page >= pages - 1;
    list.replaceChildren(...matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((entry) => {
      const { card, mastery } = entry;
      const row = el("li");
      const open = button("");
      open.dataset.grammarId = card.id;
      const label = el("span");
      const titleEl = el("strong", "", `${card.level} · ${card.title}`);
      if (getNote?.(card.id)) titleEl.append(" ", el("span", "grammar-note-tag", "笔记"));
      label.append(titleEl, el("small", "", card.summary));
      open.append(label, badge(mastery));
      open.addEventListener("click", () => showDetail(entry));
      row.append(open);
      return row;
    }));
  }

  function showDetail(entry) {
    link = entry;
    const { card, mastery } = entry;
    browser.hidden = true;
    back.hidden = false;
    previous.hidden = !history.length;
    detail.hidden = false;
    detail.dataset.grammarId = card.id;
    const linkedCount = new Set([...entry.catalog.values()].flat().map(({ item }) => item.id)).size;
    const meta = el("p", "grammar-meta", `${card.level} · ${card.category_label}`);
    meta.append(" · ", badge(mastery), " ", scheduleBadge(mastery));
    if (linkedCount) meta.append(" ", el("span", "grammar-count", `· ${linkedCount} 句`));
    meta.append(" ", depthBadge(entry));
    const savedNote = getNote?.(card.id) || "";
    let noteEditor;
    if (noteToggle) {
      noteToggle.hidden = !setNote;
      noteToggle.textContent = savedNote ? "✎ 笔记" : "笔记";
      noteToggle.setAttribute("aria-expanded", "false");
      noteToggle.onclick = () => {
        if (!noteEditor) return;
        const opening = noteEditor.hidden;
        noteEditor.hidden = !opening;
        noteToggle.setAttribute("aria-expanded", String(opening));
        if (opening) noteEditor.querySelector("input")?.focus({ preventScroll: true });
      };
    }
    const title = el("h3", "", card.title);
    title.tabIndex = -1;
    const table = el("table", "grammar-contrast");
    table.createCaption().textContent = "易混对比";
    const tbody = table.createTBody();
    const comparisons = new Map();
    for (const row of card.contrast) {
      const { other, diff } = row;
      const label = el("th");
      const target = contrastLink(links(), card, row);
      if (target) {
        comparisons.set(target.card.id, target);
        const open = button(other, "btn grammar-contrast-link");
        open.dataset.grammarId = target.card.id;
        open.addEventListener("click", () => {
          history.push(entry);
          showDetail(target);
        });
        label.append(open);
      } else {
        label.textContent = other;
      }
      label.scope = "row";
      tbody.insertRow().append(label, el("td", "", diff));
    }
    const sharedTranslation = card.examples.every((example) => example.zh === card.examples[0].zh)
      ? card.examples[0].zh : "";
    const examples = card.examples.map((example) => {
      const block = el("div", "grammar-example");
      const label = example.register === "formal" ? "正式" : "日常";
      const register = el("span", "register-label", label);
      register.dataset.register = example.register;
      const row = el("div", "grammar-toolbar grammar-example-head");
      row.append(register, speakButton(() => example.text, `常速朗读${label}例句`, 1),
        speakButton(() => example.text, `慢速朗读${label}例句`, 0.72));
      block.append(row, japanese(example));
      if (!sharedTranslation) block.append(el("p", "", example.zh));
      return block;
    });
    const practice = button("立刻练这条语法", "btn btn-primary grammar-start");
    practice.disabled = !canStart() || !entry.catalog.size;
    practice.addEventListener("click", async () => {
      if (!await startPractice(entry, progress, practiceMode?.value || "")) return;
      dialog.close();
      $("leave-review").focus({ preventScroll: true });
    });
    detail.replaceChildren(meta, title, el("p", "", card.summary),
      el("p", "grammar-connection", `接续 · ${card.connection}`),
      ...card.nuance.map((text) => el("p", "", text)), table, ...examples);
    if (sharedTranslation) detail.append(el("p", "", sharedTranslation));
    if (savedNote) {
      const noteBox = el("p", "grammar-user-note");
      noteBox.append(el("strong", "", "我的笔记："), savedNote);
      detail.append(noteBox);
    }
    if (setNote) {
      noteEditor = el("form", "grammar-note-editor");
      noteEditor.hidden = true;
      const input = el("input");
      input.type = "text";
      input.maxLength = 120;
      input.value = savedNote;
      input.placeholder = "记一句避坑口诀，例如：までに=截止底线";
      input.setAttribute("aria-label", "个人语法避坑笔记");
      const saveBtn = button("保存", "btn btn-primary");
      saveBtn.type = "submit";
      const clearBtn = button("清空", "btn");
      clearBtn.addEventListener("click", () => {
        setNote(card.id, "");
        showDetail(entry);
      });
      noteEditor.addEventListener("submit", (event) => {
        event.preventDefault();
        setNote(card.id, input.value.trim());
        showDetail(entry);
      });
      noteEditor.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          noteEditor.hidden = true;
          noteToggle?.setAttribute("aria-expanded", "false");
          noteToggle?.focus({ preventScroll: true });
        }
      });
      noteEditor.append(input, saveBtn, clearBtn);
      detail.append(noteEditor);
    }
    const actions = el("div", "grammar-toolbar grammar-detail-actions");
    actions.append(practice);
    if (comparisons.size) {
      const random = button("随机练这组易混", "btn grammar-random-contrast");
      random.disabled = !canStart();
      random.addEventListener("click", () => void launchRandom([entry, ...comparisons.values()], 6, "易混专项"));
      actions.append(random);
    }
    detail.append(actions);
    title.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  function showBrowser() {
    history.length = 0;
    link = undefined;
    back.hidden = true;
    previous.hidden = true;
    if (noteToggle) noteToggle.hidden = true;
    detail.hidden = true;
    detail.replaceChildren();
    browser.hidden = false;
    renderList();
    dialog.scrollTop = 0;
  }

  async function refresh() {
    if (!dialog.open) return;
    const id = ++request;
    try {
      const nextProgress = await getProgress();
      if (id !== request || !dialog.open) return;
      progress = nextProgress;
      error.hidden = true;
      if (link) {
        detail.querySelector(".grammar-mastery").replaceWith(badge(link.mastery));
        detail.querySelector(".grammar-schedule")?.replaceWith(scheduleBadge(link.mastery));
        detail.querySelector(".grammar-depth")?.replaceWith(depthBadge(link));
      } else {
        const focused = document.activeElement?.dataset.grammarId;
        renderList();
        if (focused) (list.querySelector(`[data-grammar-id="${focused}"]`) || search).focus();
      }
    } catch {
      if (id === request) error.hidden = false;
    }
  }

  function open(id, opener) {
    source = opener;
    history.length = 0;
    const entry = links().find(({ card }) => card.id === id);
    error.hidden = true;
    dialog.showModal();
    if (entry) showDetail(entry);
    else showBrowser();
    void refresh();
  }

  dialog.addEventListener("close", () => {
    ++request;
    if (!$("leave-review").hidden && document.activeElement === $("leave-review")) return;
    if (source?.isConnected) source.focus({ preventScroll: true });
  });
  $("grammar-open").addEventListener("click", (event) => open(undefined, event.currentTarget));
  back.addEventListener("click", () => {
    const id = link.card.id;
    showBrowser();
    (list.querySelector(`[data-grammar-id="${id}"]`) || search).focus();
  });
  previous.addEventListener("click", () => {
    const last = history.pop();
    if (last) showDetail(last);
  });
  randomFiltered.addEventListener("click", () => void launchRandom(filtered, 10, "随机语法"));
  for (const control of [search, level, category, status]) {
    control.addEventListener(control === search ? "input" : "change", () => {
      page = 0;
      renderList();
    });
  }
  prev.addEventListener("click", () => { page -= 1; renderList(); });
  next.addEventListener("click", () => { page += 1; renderList(); });
  return {
    open, refresh,
    updateNavigation() {
      randomFiltered.disabled = !canStart() || !filtered.length;
      const practice = detail.querySelector(".grammar-start");
      if (practice) practice.disabled = !canStart() || !link.catalog.size;
      const random = detail.querySelector(".grammar-random-contrast");
      if (random) random.disabled = !canStart();
    },
  };
}
