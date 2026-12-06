import { IndexedDbStorageClient } from "./idb-storage.js";
import { eventTime } from "./sync-merge.js";

export class HttpStorageClient {
  constructor(baseUrl = "") {
    this.baseUrl = baseUrl;
  }

  async _request(path, options = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...(options.headers || {}),
      },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { status: res.status, data });
    }
    return data;
  }

  async health() {
    return this._request("/api/health");
  }

  async getDataPack(filename, { signal } = {}) {
    return this._request(`/api/data/${encodeURIComponent(filename)}`, { signal });
  }

  async getSrsCards({ level = "", category = "", dueOnly = false, signal } = {}) {
    const params = new URLSearchParams();
    if (level) params.set("level", level);
    if (category) params.set("category", category);
    if (dueOnly) params.set("due_only", "1");
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await this._request(`/api/srs${qs}`, { signal });
    return res.cards || [];
  }

  async saveSrsCard(card) {
    const res = await this._request("/api/srs", {
      method: "POST",
      body: JSON.stringify(card),
    });
    return res.card;
  }

  async addReviewLog(log) {
    const res = await this._request("/api/reviews", {
      method: "POST",
      body: JSON.stringify(log),
    });
    return res.review;
  }

  async recordSrsReview(review, schedule, expectedUpdatedAt, submissionId, practice) {
    return this._request("/api/srs/reviews", {
      method: "POST",
      body: JSON.stringify({
        review, schedule, expected_updated_at: expectedUpdatedAt, submission_id: submissionId, practice,
      }),
    });
  }

  async getReviewLogs(limit = 200, { signal } = {}) {
    const res = await this._request(`/api/reviews?limit=${encodeURIComponent(limit)}`, { signal });
    return res.reviews || [];
  }

  async getStats() {
    const res = await this._request("/api/stats");
    return res.stats;
  }

  async getReviewCount() {
    return (await this.getStats()).total_reviews;
  }

  async listCustomItems(level = "", { signal } = {}) {
    const qs = level ? `?level=${encodeURIComponent(level)}` : "";
    const res = await this._request(`/api/custom${qs}`, { signal });
    return res.items || [];
  }

  async saveCustomItem(item) {
    const res = await this._request("/api/custom", {
      method: "POST",
      body: JSON.stringify(item),
    });
    return res.item;
  }

  async deleteCustomItem(id) {
    return this._request(`/api/custom/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  async getMeta(key, { signal } = {}) {
    const res = await this._request(`/api/meta/${encodeURIComponent(key)}`, { signal });
    return res.value;
  }

  async setMeta(key, value) {
    return this._request(`/api/meta/${encodeURIComponent(key)}`, {
      method: "PUT",
      body: JSON.stringify({ value }),
    });
  }

  async exportBackup() {
    return this._request("/api/backup/export");
  }

  async importBackup(data, mode = "replace") {
    return this._request("/api/backup/import", {
      method: "POST",
      body: JSON.stringify({ mode, data }),
    });
  }

  async shutdown() {
    return this._request("/api/shutdown", {
      method: "POST",
      body: JSON.stringify({}),
    });
  }

  exportSync() {
    return this._request("/api/sync", { cache: "no-store" });
  }

  applySync(archive, revision) {
    return this._request("/api/sync", {
      method: "PUT", body: JSON.stringify({ archive, revision }),
    });
  }
}

const http = new HttpStorageClient();
let detection;
let clockOffset = performance.timeOrigin;

export const storageChanges = new EventTarget();

export function timeoutSignal(ms) {
  if (AbortSignal.timeout) return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(new DOMException("请求超时", "TimeoutError")), ms);
  return controller.signal;
}

export function reviewTime() {
  return eventTime(new Date().toISOString(), clockOffset + performance.now());
}

export function detectStorage() {
  detection ??= (async () => {
    const base = new URL("./", location.href);
    const key = "jp-trainer:backend:" + base.pathname;
    try {
      const response = await fetch(new URL("api/health", base), {
        cache: "no-store", signal: timeoutSignal(2000),
      });
      const serverTime = Date.parse(response.headers.get("Date"));
      const cacheAge = Number(response.headers.get("Age")) || 0;
      if (Number.isFinite(serverTime)) clockOffset = serverTime + cacheAge * 1000 - performance.now();
      if (response.ok && response.headers.get("Content-Type")?.includes("application/json")) {
        const info = await response.json();
        if (info.ok && info.app === "句块工房 · 日语情景实战") {
          try { sessionStorage.setItem(key, "sqlite"); } catch {}
          return http;
        }
      }
      try { sessionStorage.removeItem(key); } catch {}
    } catch {
      // A known Python session must not silently start writing to a second database.
      try { if (sessionStorage.getItem(key) === "sqlite") return http; } catch {}
    }
    return new IndexedDbStorageClient(base);
  })();
  return detection;
}

const writes = new Set(["saveSrsCard", "addReviewLog", "recordSrsReview", "saveCustomItem",
  "deleteCustomItem", "setMeta", "importBackup"]);

export const storage = {};
for (const name of Object.getOwnPropertyNames(HttpStorageClient.prototype)) {
  if (name === "constructor" || name.startsWith("_")) continue;
  storage[name] = async (...args) => {
    const client = await detectStorage();
    const result = await client[name](...args);
    if (writes.has(name)) storageChanges.dispatchEvent(new Event("change"));
    return result;
  };
}
