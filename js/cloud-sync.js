import { canonical, emptyBackup, mergeArchives, normalizeArchive, PRACTICE_RESUME } from "./sync-merge.js";
import { timeoutSignal } from "./storage.js";

const API = "https://api.github.com";
const FILE = "progress.json";
const ACKNOWLEDGED = "acknowledged";
const DEBOUNCE_MS = 1500;
const POLL_MS = 300000;
const MAX_NETWORK_RETRY_MS = 60000;
const RETRIES = 3;

function encodeBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  }
  return btoa(binary);
}

function decodeBase64(value) {
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(value), (c) => c.charCodeAt(0)));
}

export function cloudSettings(input) {
  const repo = String(input.repo || "").trim().replace(/^https:\/\/github\.com\//i, "").replace(/\/$/, "");
  const token = String(input.token || "").trim();
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !token || /\s/.test(token)) {
    throw new Error("请填写 owner/仓库 和 GitHub Token。");
  }
  return { repo: repo.toLowerCase(), token };
}

export class GitHubProgress {
  constructor(settings, fetcher = globalThis.fetch.bind(globalThis)) {
    this.settings = cloudSettings(settings);
    this.root = "/repos/" + this.settings.repo.split("/").map(encodeURIComponent).join("/");
    this.fetcher = fetcher;
    this.branch = null;
  }

  async request(path, { accept = "application/vnd.github+json", ...options } = {}) {
    const response = await this.fetcher(API + path, {
      ...options,
      cache: "no-store",
      redirect: "error",
      signal: timeoutSignal(12000),
      headers: {
        Accept: accept,
        Authorization: "Bearer " + this.settings.token,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    if (response.ok) return response;
    const body = await response.json().catch(() => ({}));
    const reset = response.headers.get("X-RateLimit-Reset");
    const retry = response.headers.get("Retry-After");
    const limited = response.status === 429 || (response.status === 403
      && (retry || response.headers.get("X-RateLimit-Remaining") === "0" || /rate limit/i.test(body.message || "")));
    let retryMs = retry ? Number(retry) * 1000 : 0;
    if (retry && !Number.isFinite(retryMs)) retryMs = Date.parse(retry) - Date.now();
    if (limited && !retry && reset) retryMs = Number(reset) * 1000 - Date.now();
    let message = "GitHub 同步暂不可用";
    if (response.status === 401) message = "Token 已失效，请在云端同步中更新。";
    else if (!limited && (response.status === 403 || response.status === 404)) {
      message = "无法访问私有进度库，请核对仓库和 Token 权限。";
    } else if (limited) message = "GitHub 正在限流，稍后会自动重试。";
    else if (response.status === 422) message = "GitHub 未接受这次写入，请确认仓库已初始化且允许更新。";
    throw Object.assign(new Error(message), {
      status: response.status, limited, retryMs: limited ? Math.max(60000, retryMs || 0) : 0,
      missingSha: response.status === 422 && /sha.*(wasn.?t supplied|is required)/i.test(body.message || ""),
    });
  }

  async getBranch() {
    if (this.branch) return this.branch;
    const repo = await (await this.request(this.root)).json();
    if (repo.private !== true || !repo.default_branch) throw new Error("请选择已初始化的私有进度仓库。");
    this.branch = repo.default_branch;
    return this.branch;
  }

  async read(ref, { allowMissing = false } = {}) {
    const branch = await this.getBranch();
    const path = this.root + "/contents/" + FILE + "?ref=" + encodeURIComponent(ref || branch);
    let file;
    try {
      file = await (await this.request(path, { accept: "application/vnd.github.object+json" })).json();
    } catch (error) {
      if (error.status === 404 && allowMissing) return { sha: null, archive: null };
      throw error;
    }
    if (file.type !== "file" || !/^[a-f\d]{40}$/i.test(file.sha)) throw new Error("GitHub 存档文件格式异常。");
    let text;
    if (file.encoding === "base64" && file.content) {
      text = decodeBase64(file.content);
    } else {
      const blob = await this.request(this.root + "/git/blobs/" + file.sha, {
        accept: "application/vnd.github.raw+json",
      });
      text = await blob.text();
    }
    return { sha: file.sha, archive: normalizeArchive(JSON.parse(text)) };
  }

  async write(archive, sha, message = "同步学习进度") {
    const branch = await this.getBranch();
    const body = {
      message, branch, content: encodeBase64(canonical(archive)),
      ...(sha ? { sha } : {}),
    };
    await this.request(this.root + "/contents/" + FILE, { method: "PUT", body: JSON.stringify(body) });
  }

  async history() {
    const branch = await this.getBranch();
    const query = new URLSearchParams({ path: FILE, sha: branch, per_page: "10" });
    return (await this.request(this.root + "/commits?" + query)).json();
  }
}

function pending(archive) {
  const ids = new Set(archive[ACKNOWLEDGED]?.ids);
  return normalizeArchive(archive).review_logs.filter((entry) => !ids.has(entry.submission_id)).length;
}

function cloudConflict() {
  return Object.assign(new Error("有另一台设备正在同步，请稍后再试。"), { status: 409 });
}

export class CloudSync extends EventTarget {
  constructor(storage, clientFactory = (settings) => new GitHubProgress(settings)) {
    super();
    this.storage = storage;
    this.clientFactory = clientFactory;
    this.active = null;
    this.timer = null;
    this.retryTimer = null;
    this.retryAfter = 0;
    this.failures = 0;
    this.state = { pending: 0, phase: "idle" };
  }

  configure(settings) {
    if (this.active) throw new Error("请等当前同步结束。");
    this.github = settings ? this.clientFactory(settings) : null;
    clearTimeout(this.retryTimer);
    this.retryAfter = 0;
    this.failures = 0;
    this.report({ phase: this.github ? "pending" : "idle", message: "", pending: 0 });
  }

  report(patch) {
    this.state = { ...this.state, ...patch };
    this.dispatchEvent(new CustomEvent("status", { detail: this.state }));
  }

  async refreshPending() {
    const { archive } = await this.storage.exportSync();
    this.report({ pending: pending(archive), last: archive[ACKNOWLEDGED]?.at, recovery: Boolean(archive.recovery) });
    return archive;
  }

  changed() {
    if (!this.github) return;
    this.report({ phase: "pending" });
    if (!this.timer) {
      this.timer = setTimeout(() => {
        this.timer = null;
        void this.sync({ recount: true });
      }, DEBOUNCE_MS);
    }
  }

  start(changes) {
    changes.addEventListener("change", () => this.changed());
    window.addEventListener("online", () => void this.sync());
    window.addEventListener("focus", () => void this.sync());
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void this.sync();
    });
    setInterval(() => { if (!document.hidden) void this.sync(); }, POLL_MS);
    void this.sync();
  }

  exclusive(action) {
    if (this.active) return this.active;
    const run = () => action();
    this.active = Promise.resolve().then(() => navigator.locks
      ? navigator.locks.request("jp-trainer:cloud:" + this.github.settings.repo, run) : run())
      .finally(() => { this.active = null; });
    return this.active;
  }

  async sync({ manual = false, recount = false } = {}) {
    if (!this.github) return;
    if (this.active) {
      if (recount) this.changed();
      return this.active;
    }
    if (Date.now() < this.retryAfter) {
      if (recount || manual) await this.refreshPending().catch(() => {});
      return;
    }
    clearTimeout(this.retryTimer);
    return this.exclusive(async () => {
      try {
        await this.refreshPending();
        this.report({ phase: "syncing", message: "" });
        await this.exchange();
        this.retryAfter = 0;
        this.failures = 0;
      } catch (error) {
        this.failures += 1;
        const pause = error.code === "generation" || error.status === 401 || (error.status === 403 && !error.limited)
          ? POLL_MS : Math.min(MAX_NETWORK_RETRY_MS, (2 ** Math.min(this.failures, 6)) * 1000);
        const delay = error.retryMs || pause;
        this.retryAfter = Date.now() + delay;
        this.retryTimer = setTimeout(() => {
          if (!document.hidden) void this.sync();
        }, delay);
        await this.refreshPending().catch(() => {});
        this.report({
          phase: error.code === "generation" ? "generation" : "pending",
          message: error instanceof TypeError || error.name === "TimeoutError"
            ? "暂时连不上 GitHub，会自动补传。" : error.message,
        });
      }
    });
  }

  async exchange() {
    for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
      let local = await this.storage.exportSync();
      const remote = await this.github.read(undefined, { allowMissing: true });
      if (!remote.archive && local.archive[ACKNOWLEDGED]?.target === this.github.settings.repo) {
        throw new Error("找不到原云存档。请先在 GitHub 查找或还原 progress.json。");
      }
      if (remote.archive?.generation === null && local.archive[ACKNOWLEDGED]?.target === this.github.settings.repo) {
        throw new Error("云存档格式已被替换。可在存档时光机中预览后恢复。");
      }
      const generation = remote.archive?.generation ?? local.archive.generation ?? 1;
      const normalized = normalizeArchive(local.archive);
      if (normalized.generation === null) {
        try {
          await this.storage.applySync({ ...normalized, generation,
            recovery: local.archive.recovery }, local.revision);
          local = await this.storage.exportSync();
        } catch (error) {
          if (error.status === 409 && attempt < RETRIES) continue;
          throw error;
        }
      }
      const archive = mergeArchives(local.archive, remote.archive ?? emptyBackup(), { reuseRemoteSchedule: true });
      if (!remote.archive || canonical(archive) !== canonical(remote.archive)) {
        try {
          await this.github.write(archive, remote.sha);
        } catch (error) {
          if ((error.status === 409 || (!remote.sha && error.missingSha)) && attempt < RETRIES) continue;
          throw error;
        }
      }
      await this.accept(archive);
      return;
    }
    throw cloudConflict();
  }

  async accept(remote, { replace = false } = {}) {
    const ids = remote.review_logs.map((row) => row.submission_id);
    const at = new Date().toISOString();
    for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
      const { archive: current, revision } = await this.storage.exportSync();
      const result = replace ? remote : mergeArchives(current, remote, { reuseRemoteSchedule: true });
      const before = normalizeArchive(current);
      const target = this.github.settings.repo;
      const ack = current[ACKNOWLEDGED];
      if (replace || canonical(result) !== canonical(before)
          || canonical(ack?.ids) !== canonical(ids) || ack?.target !== target) {
        const recovery = replace ? normalizeArchive(current) : current.recovery;
        try {
          await this.storage.applySync({ ...result, [ACKNOWLEDGED]: { ids, at, target }, recovery }, revision);
        } catch (error) {
          if (error.status === 409 && attempt < RETRIES) continue;
          throw error;
        }
        const previous = new Map(before.meta.map(({ key, value }) => [key, value]));
        const practiceResumes = replace ? [] : result.meta.filter(({ key, value }) =>
          (key === PRACTICE_RESUME || key.startsWith(`${PRACTICE_RESUME}:`))
          && canonical(value) !== canonical(previous.get(key)));
        this.dispatchEvent(new CustomEvent("applied", { detail: { practiceResumes } }));
      }
      const outstanding = canonical(result) !== canonical(remote);
      this.report({ phase: outstanding ? "pending" : "synced", recovery: replace || Boolean(current.recovery), pending: pending({
        ...result, [ACKNOWLEDGED]: { ids },
      }), last: at, message: "" });
      if (outstanding) this.changed();
      return;
    }
    throw cloudConflict();
  }

  async preview(ref) {
    const [selected, head] = await Promise.all([
      this.github.read(ref), this.github.read(),
    ]);
    return { selected: selected.archive, head };
  }

  restore(preview) {
    if (this.active) return Promise.reject(new Error("请等当前同步结束再恢复。"));
    return this.exclusive(async () => {
      const latest = await this.github.read();
      if (latest.sha !== preview.head.sha) throw new Error("云存档已经更新，请重新预览后再恢复。");
      const archive = { ...preview.selected, generation: (latest.archive.generation || 1) + 1 };
      await this.github.write(archive, latest.sha, "从历史版本恢复学习进度");
      await this.accept(archive, { replace: true });
      this.retryAfter = 0;
    });
  }

  adopt(preview) {
    if (this.active) return Promise.reject(new Error("请等当前同步结束再切换。"));
    return this.exclusive(async () => {
      const latest = await this.github.read();
      if (latest.sha !== preview.head.sha) throw new Error("云存档已经更新，请重新预览后再切换。");
      await this.accept(latest.archive, { replace: true });
      this.retryAfter = 0;
    });
  }
}
