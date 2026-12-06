import { scheduleAnswer } from "./srs.js";

export const TABLES = ["srs_cards", "review_logs", "custom_items", "meta"];
export const SYNC_VERSION = 1;
export const PRACTICE_RESUME = "practice_resume";

export function practiceTrackKey(scope) {
  const { category, levels, register, order, track_suffix, item_id } = scope ?? {};
  if (!Array.isArray(levels) || !levels.length || !category || !register || !order) return null;
  const rapid = category === "conjugation" && typeof item_id === "string" && item_id.startsWith("rapid_");
  const suffix = track_suffix ?? (rapid ? "rapid" : "");
  return [PRACTICE_RESUME, category, [...new Set(levels)].sort().join(","), register, order, suffix]
    .filter(Boolean).join(":");
}
const DAY = 86400000;
const EPOCH = "1970-01-01T00:00:00.000Z";
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const time = (value) => Date.parse(value) || 0;

export function canonical(value) {
  return JSON.stringify(value, (_, entry) => entry && typeof entry === "object" && !Array.isArray(entry)
    ? Object.fromEntries(Object.keys(entry).sort().map((key) => [key, entry[key]])) : entry);
}

export function eventTime(value, now = Date.now()) {
  const parsed = Date.parse(value);
  return new Date(!Number.isFinite(parsed) || parsed > now + DAY ? now : parsed).toISOString();
}

export function compareReviews(a, b) {
  return time(a.reviewed_at) - time(b.reviewed_at)
    || (a.device_seq || 0) - (b.device_seq || 0) || compare(a.submission_id, b.submission_id);
}

function readJSON(row, encoded, decoded) {
  return typeof row[encoded] === "string" ? JSON.parse(row[encoded]) : row[decoded];
}

function normalizeReview(row, submissionId) {
  return {
    card_key: row.card_key,
    item_id: row.item_id || "",
    level: row.level || "",
    category: row.category || "",
    tag: row.tag || "",
    is_correct: Number(Boolean(row.is_correct)),
    chosen: String(row.chosen ?? ""),
    expected: String(row.expected ?? ""),
    duration_ms: Number(row.duration_ms) || 0,
    reviewed_at: new Date(time(row.reviewed_at)).toISOString(),
    submission_id: submissionId,
    device_seq: Number.isSafeInteger(row.device_seq) && row.device_seq > 0 ? row.device_seq : null,
  };
}

function normalizeCard({ updated_at, last_item_id, ...card }) {
  return {
    ...card,
    due_at: new Date(time(card.due_at)).toISOString(),
    last_reviewed_at: card.last_reviewed_at ? new Date(time(card.last_reviewed_at)).toISOString() : null,
  };
}

export function emptyBackup() {
  return { schema_version: 1, srs_cards: [], review_logs: [], custom_items: [], meta: [] };
}

export function normalizeArchive(input) {
  if (input?.schema_version !== 1 || !TABLES.every((key) => Array.isArray(input[key]))) {
    throw new Error("存档格式无效或版本不受支持。");
  }
  if (input.sync_version != null && (input.sync_version !== SYNC_VERSION || input.scheduler_version !== 1)) {
    throw new Error("请更新应用后再同步此存档。");
  }
  if (input.generation != null && (!Number.isSafeInteger(input.generation) || input.generation < 1)) {
    throw new Error("存档代次无效。");
  }
  for (const [key, id] of [["srs_cards", "card_key"], ["review_logs", "card_key"],
    ["custom_items", "id"], ["meta", "key"]]) {
    if (input[key].some((row) => typeof row?.[id] !== "string" || !row[id])) {
      throw new Error("存档有缺少标识的记录。");
    }
  }
  // Keep identical legacy answers distinct using their occurrence in the source backup.
  const occurrences = new Map();
  const review_logs = input.review_logs.map((row) => {
    if (row.submission_id) return normalizeReview(row, row.submission_id);
    const entry = normalizeReview(row, null);
    const signature = JSON.stringify([entry.card_key, entry.item_id, entry.reviewed_at, entry.chosen]);
    const count = (occurrences.get(signature) || 0) + 1;
    occurrences.set(signature, count);
    return { ...entry, submission_id: "legacy:" + signature + ":" + count };
  });
  const srs_cards = input.srs_cards.map(normalizeCard);
  const localSnapshot = Array.isArray(input.baseline_cards);
  return {
    schema_version: 1,
    sync_version: SYNC_VERSION,
    scheduler_version: 1,
    generation: input.generation ?? null,
    srs_cards,
    review_logs,
    custom_items: input.custom_items.map((row) => ({
      id: row.id, level: row.level || "N5", register: row.register || "formal",
      payload: readJSON(row, "payload_json", "payload"),
      created_at: new Date(time(row.created_at)).toISOString(),
      updated_at: new Date(time(row.updated_at)).toISOString(),
    })),
    meta: input.meta.map((row) => ({
      key: row.key, value: readJSON(row, "value_json", "value") ?? null,
      updated_at: new Date(time(row.updated_at)).toISOString(),
    })),
    baseline_cards: (input.baseline_cards ?? srs_cards).map(normalizeCard),
    baseline_review_ids: [...new Set([...(input.baseline_review_ids ?? []), ...review_logs
      .filter((row) => !localSnapshot || row.device_seq === null).map((row) => row.submission_id)])].sort(),
    deleted_custom_items: input.deleted_custom_items ?? [],
  };
}

function union(rows, key, select) {
  const entries = new Map();
  for (const row of rows) {
    const id = row[key];
    entries.set(id, entries.has(id) ? select(entries.get(id), row) : row);
  }
  return [...entries.values()].sort((a, b) => compare(a[key], b[key]));
}

const newest = (field) => (a, b) => (time(a[field]) - time(b[field])
  || compare(canonical(a), canonical(b))) < 0 ? b : a;

export function mergeArchives(left, right, { reuseRemoteSchedule = false } = {}) {
  const a = normalizeArchive(left);
  const b = normalizeArchive(right);
  if (a.generation !== null && b.generation !== null && a.generation !== b.generation) {
    throw Object.assign(new Error("云端已恢复到新存档。请在时光机确认切换，本机作答仍保留。"),
      { code: "generation" });
  }
  const baseline_cards = union([...a.baseline_cards, ...b.baseline_cards], "card_key", (x, y) => {
    if (canonical(x) !== canonical(y)) {
      throw new Error("两个旧存档有不同的复习基线。请先导出两份备份，再选择一份作为迁入基线。");
    }
    return x;
  });
  const baseline_review_ids = [...new Set([...a.baseline_review_ids, ...b.baseline_review_ids])].sort();
  const covered = new Set(baseline_review_ids);
  const review_logs = union([...a.review_logs, ...b.review_logs], "submission_id", (x, y) => {
    // Schema v1 backups may lack a device sequence of an otherwise identical modern answer.
    const { device_seq: xSeq, ...xFields } = x;
    const { device_seq: ySeq, ...yFields } = y;
    if (canonical(xFields) !== canonical(yFields) || (xSeq && ySeq && xSeq !== ySeq)) {
      throw new Error("两条作答使用了同一个编号。现有进度已保留。");
    }
    return xSeq ? x : y;
  }).sort(compareReviews);
  const cards = new Map(baseline_cards.map((card) => [card.card_key, card]));
  const unchanged = new Set();
  if (reuseRemoteSchedule && b.generation !== null) {
    const remoteEvents = new Map(b.review_logs.map((row) => [row.submission_id, row]));
    const remoteCoverage = new Set(b.baseline_review_ids);
    const remoteBaseline = new Set(b.baseline_cards.map((card) => card.card_key));
    const changed = new Set(baseline_cards.filter((card) => !remoteBaseline.has(card.card_key))
      .map((card) => card.card_key));
    for (const review of review_logs) {
      const id = review.submission_id;
      if (remoteEvents.get(id)?.device_seq !== review.device_seq || covered.has(id) !== remoteCoverage.has(id)) {
        changed.add(review.card_key);
      }
    }
    for (const card of b.srs_cards) {
      if (changed.has(card.card_key)) continue;
      unchanged.add(card.card_key);
      cards.set(card.card_key, card);
    }
  }
  for (const review of review_logs) {
    if (covered.has(review.submission_id) || unchanged.has(review.card_key)) continue;
    const card = cards.get(review.card_key);
    // A new event cannot rewind a legacy checkpoint whose original events were not replayed.
    const now = Math.max(time(review.reviewed_at), time(card?.last_reviewed_at));
    cards.set(review.card_key, scheduleAnswer(card, review, now));
  }
  const deleted_custom_items = union([...a.deleted_custom_items, ...b.deleted_custom_items], "id", newest("deleted_at"));
  const deleted = new Set(deleted_custom_items.map(({ id }) => id));
  return {
    ...a,
    generation: a.generation ?? b.generation,
    baseline_cards, baseline_review_ids, review_logs, deleted_custom_items,
    srs_cards: [...cards.values()].sort((x, y) => compare(x.card_key, y.card_key)),
    custom_items: union([...a.custom_items, ...b.custom_items], "id", newest("updated_at"))
      .filter(({ id }) => !deleted.has(id)),
    meta: union([...a.meta, ...b.meta], "key", newest("updated_at")),
  };
}

export function backupFromArchive(archive) {
  return {
    schema_version: 1,
    exported_at: new Date().toISOString(),
    srs_cards: archive.srs_cards.map((card) => ({ ...card, updated_at: card.updated_at || EPOCH })),
    review_logs: archive.review_logs.map((review) => ({ ...review })),
    custom_items: archive.custom_items.map((item) => ({
      ...item, payload_json: JSON.stringify(readJSON(item, "payload_json", "payload")),
    })),
    meta: archive.meta.map((row) => ({ ...row, value_json: JSON.stringify(readJSON(row, "value_json", "value") ?? null) })),
  };
}
