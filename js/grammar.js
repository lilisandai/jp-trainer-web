import { makeCatalog, particleTag } from "./srs.js";

const PAGE_SIZE = 8;
const normalize = (text) => text.normalize("NFKC").toLowerCase();
const mastered = (card) => card.repetitions >= 3 && card.interval_days >= 7;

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

export function relatedGrammar(links, item, category) {
  if (category === "dialogue") {
    return links.map(({ card }) => card)
      .filter((card) => card.level === item.level
        && card.dialogue_tags?.some((tag) => item.grammar_tags.includes(tag)))
      .slice(0, 2);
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
    .slice(0, 2)
    .map(({ card }) => card);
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

export function grammarQueue(catalog, progress) {
  const candidates = [...catalog.values()].flat();
  const usedItems = new Set();
  const usedScenes = new Set();
  const usedKeys = new Set();
  const queue = [];
  const modes = ["particles", "assembly", "conjugation"].filter((mode) => candidates.some((entry) => entry.mode === mode));
  while (queue.length < 6) {
    const previous = queue.at(-1);
    const wanted = modes[queue.length % modes.length];
    const score = (entry) => 8 * Number(entry.mode === wanted)
      + 16 * Number(previous?.item.register !== entry.item.register)
      + 4 * Number(!usedScenes.has(entry.item.scenario))
      + 2 * Number(!usedKeys.has(entry.key))
      + Number(progress.get(entry.key)?.last_item_id !== entry.item.id);
    const next = candidates.reduce((best, entry) => {
      if (usedItems.has(entry.item.id)) return best;
      return !best || score(entry) > score(best) ? entry : best;
    }, null);
    if (!next) break;
    queue.push(next);
    usedItems.add(next.item.id);
    usedScenes.add(next.item.scenario);
    usedKeys.add(next.key);
  }
  return queue;
}

export function setupGrammar({ el, button, japanese, speakButton, links, getProgress, canStart, startPractice }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("grammar-dialog");
  const browser = $("grammar-browser");
  const detail = $("grammar-detail");
  const back = $("grammar-back");
  const list = $("grammar-list");
  const search = $("grammar-search");
  const level = $("grammar-level");
  const category = $("grammar-category");
  const status = $("grammar-status");
  const prev = $("grammar-prev");
  const next = $("grammar-next");
  const error = $("grammar-progress-error");
  let progress = null;
  let link;
  let page = 0;
  let request = 0;
  let source;

  function badge(mastery) {
    const value = progress ? grammarStatus(mastery, progress) : "—";
    const node = el("span", "grammar-mastery", value);
    node.dataset.status = value;
    return node;
  }

  function renderList() {
    const tokens = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    const matches = links().filter(({ card, mastery, terms }) =>
      (!level.value || card.level === level.value) && (!category.value || card.category === category.value)
      && (!status.value || (progress && grammarStatus(mastery, progress) === status.value))
      && tokens.every((token) => terms.includes(token)));
    const pages = Math.ceil(matches.length / PAGE_SIZE);
    page = Math.max(0, Math.min(page, pages - 1));
    $("grammar-results").textContent = matches.length ? `符合条件 ${matches.length} 张` : "当前筛选没有匹配的语法卡。";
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
      label.append(el("strong", "", `${card.level} · ${card.title}`), el("small", "", card.summary));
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
    detail.hidden = false;
    detail.dataset.grammarId = card.id;
    const meta = el("p", "grammar-meta", `${card.level} · ${card.category_label}`);
    meta.append(" · ", badge(mastery));
    const title = el("h3", "", card.title);
    title.tabIndex = -1;
    const table = el("table", "grammar-contrast");
    table.createCaption().textContent = "易混对比";
    const tbody = table.createTBody();
    for (const { other, diff } of card.contrast) {
      const label = el("th", "", other);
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
    practice.addEventListener("click", () => {
      if (!startPractice(entry, progress)) return;
      dialog.close();
      $("leave-review").focus({ preventScroll: true });
    });
    detail.replaceChildren(meta, title, el("p", "", card.summary),
      el("p", "grammar-connection", `接续 · ${card.connection}`),
      ...card.nuance.map((text) => el("p", "", text)), table, ...examples);
    if (sharedTranslation) detail.append(el("p", "", sharedTranslation));
    detail.append(practice);
    title.focus({ preventScroll: true });
    dialog.scrollTop = 0;
  }

  function showBrowser() {
    link = undefined;
    back.hidden = true;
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
      const practice = detail.querySelector(".grammar-start");
      if (practice) practice.disabled = !canStart() || !link.catalog.size;
    },
  };
}
