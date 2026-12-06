import { backupFromArchive, compareReviews, normalizeArchive, PRACTICE_RESUME, practiceTrackKey, TABLES } from "./sync-merge.js";

const STATE = "state";
const ALL = [...TABLES, STATE];
const KEYS = ["card_key", "submission_id", "id", "key"];
const nowISO = () => new Date().toISOString();
const timestamp = (value) => Date.parse(value) || 0;
const request = (operation) => new Promise((resolve, reject) => {
  operation.onsuccess = () => resolve(operation.result);
  operation.onerror = () => reject(operation.error);
});
const conflict = (card = null) => Object.assign(new Error("本机进度已更新"), { status: 409, data: { card } });

function localDate(date) {
  return new Date(date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function statsFrom(cards, reviews, customCount) {
  const todayDate = new Date();
  const today = localDate(todayDate);
  const now = todayDate.getTime();
  const stats = {
    total_cards: cards.length, due_cards: 0, mastered_cards: 0, total_reviews: reviews.length,
    correct_reviews: 0, custom_items_count: customCount, by_level: {},
    weak_by_category: {}, today,
  };
  for (const card of cards) {
    const level = stats.by_level[card.level] ??= { level: card.level, total: 0, due: 0, mastered: 0 };
    level.total += 1;
    if (timestamp(card.due_at) <= now) {
      level.due += 1;
      stats.due_cards += 1;
    }
    if (card.repetitions >= 3 && card.interval_days >= 7) {
      level.mastered += 1;
      stats.mastered_cards += 1;
    }
  }
  const days = new Map();
  const tags = new Map();
  for (const review of reviews) {
    stats.correct_reviews += Number(Boolean(review.is_correct));
    if (timestamp(review.reviewed_at)) {
      const day = localDate(new Date(review.reviewed_at));
      days.set(day, (days.get(day) || 0) + 1);
    }
    if (!review.tag) continue;
    const key = JSON.stringify([review.category, review.tag]);
    if (!tags.has(key)) tags.set(key, { category: review.category, tag: review.tag, attempts: 0, misses: 0 });
    const tag = tags.get(key);
    tag.attempts += 1;
    tag.misses += Number(!review.is_correct);
  }
  const weak = [...tags.values()].filter(({ misses }) => misses)
    .sort((a, b) => b.misses - a.misses || b.attempts - a.attempts || a.tag.localeCompare(b.tag)
      || a.category.localeCompare(b.category));
  stats.weak_tags = weak.slice(0, 10);
  for (const category of ["particle", "conjugation"]) {
    stats.weak_by_category[category] = weak.filter((row) => row.category === category);
  }
  stats.accuracy = reviews.length ? Math.round(10000 * stats.correct_reviews / reviews.length) / 10000 : 0;
  stats.active_days = [...days.keys()].sort().reverse().slice(0, 60).map((day) => ({ day, cnt: days.get(day) }));
  stats.streak_days = 0;
  if (!days.has(today)) todayDate.setDate(todayDate.getDate() - 1);
  while (days.has(localDate(todayDate))) {
    stats.streak_days += 1;
    todayDate.setDate(todayDate.getDate() - 1);
  }
  return stats;
}

export class IndexedDbStorageClient {
  constructor(base = new URL("./", location.href)) {
    this.base = base;
    this.database = null;
  }

  open() {
    if (!this.database) {
      const opening = indexedDB.open("jp-trainer:" + this.base.pathname, 1);
      opening.onupgradeneeded = () => {
        const db = opening.result;
        TABLES.forEach((name, index) => db.createObjectStore(name, { keyPath: KEYS[index] }));
        db.createObjectStore(STATE);
      };
      this.database = request(opening).then((db) => {
        db.onversionchange = () => {
          db.close();
          this.database = null;
        };
        return db;
      }).catch((error) => {
        this.database = null;
        throw error;
      });
    }
    return this.database;
  }

  async transaction(names, mode, action) {
    const db = await this.open();
    const tx = mode === "readwrite"
      ? db.transaction(names, mode, { durability: "strict" }) : db.transaction(names, mode);
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error("本机保存事务已取消"));
    });
    // The request can fail before the transaction aborts.
    void done.catch(() => {});
    const store = (name) => tx.objectStore(name);
    try {
      const value = await action(store);
      await done;
      return value;
    } catch (error) {
      try { tx.abort(); } catch {}
      await done.catch(() => {});
      throw error;
    }
  }

  async state(store) {
    return await request(store(STATE).get("sync")) ?? { revision: 0, baseline_cards: [] };
  }

  write(names, action) {
    return this.transaction([...names, STATE], "readwrite", async (store) => {
      const state = await this.state(store);
      state.revision += 1;
      const value = await action(store, state);
      await request(store(STATE).put(state, "sync"));
      return value;
    });
  }

  async health() {
    return { ok: true, storage: "indexeddb", can_shutdown: false, lan_urls: [] };
  }

  async getDataPack(filename, { signal } = {}) {
    const response = await fetch(new URL("data/" + encodeURIComponent(filename), this.base), { signal });
    if (!response.ok) throw new Error("题库载入失败");
    return response.json();
  }

  async getSrsCards({ level = "", category = "", dueOnly = false } = {}) {
    const cards = await this.transaction(["srs_cards"], "readonly", (store) => request(store("srs_cards").getAll()));
    return cards.filter((card) => (!level || level === card.level)
      && (!category || category === card.category) && (!dueOnly || timestamp(card.due_at) <= Date.now()))
      .sort((a, b) => timestamp(a.due_at) - timestamp(b.due_at) || a.card_key.localeCompare(b.card_key));
  }

  recordSrsReview(review, schedule, expectedUpdatedAt, submissionId, practice) {
    return this.write(["srs_cards", "review_logs", "meta"], async (store, state) => {
      const cards = store("srs_cards");
      const logs = store("review_logs");
      const [current, prior] = await Promise.all([
        request(cards.get(review.card_key)), request(logs.get(submissionId)),
      ]);
      if (prior) return { card: current, review: prior, duplicate: true };
      if ((current?.updated_at ?? null) !== expectedUpdatedAt) throw conflict(current);
      const saved = { ...review, submission_id: submissionId, device_seq: state.revision };
      const card = { ...schedule, updated_at: String(state.revision), last_item_id: saved.item_id };
      await request(cards.put(card));
      await request(logs.add(saved));
      const result = { card, review: saved, duplicate: false };
      if (practice) {
        const { levels, register, order, pool_order = [], track_suffix } = practice;
        const value = { levels, register, order, pool_order, item_id: saved.item_id, category: saved.category };
        const key = practiceTrackKey({ ...value, track_suffix });
        if (!key || (track_suffix != null && track_suffix !== "rapid")) throw new Error("invalid practice position");
        const updated_at = nowISO();
        await request(store("meta").put({ key: PRACTICE_RESUME, value, updated_at }));
        result.practice_resume = { key, value, updated_at };
        await request(store("meta").put(result.practice_resume));
      }
      return result;
    });
  }

  async getReviewLogs(limit = 200) {
    return this.transaction(["review_logs"], "readonly", async (store) =>
      (await request(store("review_logs").getAll())).sort(compareReviews).reverse().slice(0, limit));
  }

  async getStats() {
    const { archive } = await this.exportSync();
    return statsFrom(archive.srs_cards, archive.review_logs, archive.custom_items.length);
  }

  getReviewCount() {
    return this.transaction(["review_logs"], "readonly", (store) => request(store("review_logs").count()));
  }

  async listCustomItems(level = "") {
    return this.transaction(["custom_items"], "readonly", async (store) =>
      (await request(store("custom_items").getAll())).filter((item) => !level || item.level === level)
        .sort((a, b) => timestamp(b.updated_at) - timestamp(a.updated_at)));
  }

  saveCustomItem(item) {
    return this.write(["custom_items"], async (store) => {
      const current = await request(store("custom_items").get(item.id));
      const updated = { ...item, created_at: current?.created_at || nowISO(), updated_at: nowISO() };
      await request(store("custom_items").put(updated));
      return updated;
    });
  }

  deleteCustomItem(id) {
    return this.write(["custom_items"], async (store, state) => {
      if (!await request(store("custom_items").getKey(id))) return;
      await request(store("custom_items").delete(id));
      (state.deleted_custom_items ??= []).push({ id, deleted_at: nowISO() });
    });
  }

  getMeta(key) {
    return this.transaction(["meta"], "readonly", async (store) =>
      (await request(store("meta").get(key)))?.value ?? null);
  }

  setMeta(key, value) {
    return this.write(["meta"], (store) => request(store("meta").put({ key, value, updated_at: nowISO() })));
  }

  exportSync() {
    return this.transaction(ALL, "readonly", async (store) => {
      const [state, ...tables] = await Promise.all([
        this.state(store), ...TABLES.map((name) => request(store(name).getAll())),
      ]);
      const { revision, ...fields } = state;
      const archive = { ...fields, schema_version: 1,
        ...Object.fromEntries(TABLES.map((name, i) => [name, tables[i]])) };
      archive.review_logs.sort(compareReviews);
      return { revision, archive };
    });
  }

  async exportBackup() {
    return backupFromArchive((await this.exportSync()).archive);
  }

  async importBackup(data) {
    return { imported: await this.replace(normalizeArchive(data)) };
  }

  applySync(archive, revision) {
    return this.replace(archive, revision);
  }

  replace(data, revision) {
    return this.transaction(ALL, "readwrite", async (store) => {
      const current = await this.state(store);
      if (revision !== undefined && revision !== current.revision) throw conflict();
      const { schema_version, ...fields } = data;
      const next = { ...fields, revision: current.revision + 1 };
      const imported = {};
      const latest = new Map([...next.review_logs].sort(compareReviews).map((row) => [row.card_key, row.item_id]));
      for (const name of TABLES) {
        const rows = next[name];
        delete next[name];
        await request(store(name).clear());
        await Promise.all(rows.map((row) => request(store(name).put(name === "srs_cards"
          ? { ...row, last_item_id: latest.get(row.card_key), updated_at: String(next.revision) } : row))));
        imported[name] = rows.length;
      }
      await request(store(STATE).put(next, "sync"));
      return imported;
    });
  }
}
