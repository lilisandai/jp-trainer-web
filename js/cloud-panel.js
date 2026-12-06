import { CloudSync, cloudSettings } from "./cloud-sync.js";
import { renderQrSvg } from "./qrcode.js";
import { detectStorage, storage, storageChanges } from "./storage.js";
import { IndexedDbStorageClient } from "./idb-storage.js";

const ROOT = new URL("./", location.href);
const KEY = "jp-trainer:cloud:" + ROOT.pathname;
const $ = (id) => document.getElementById(id);
const dateText = (value) => value ? new Date(value).toLocaleString() : "";

function siteURL(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) {
    throw new Error("请输入手机可访问的 HTTPS 练习首页。");
  }
  if (!url.pathname.endsWith("/") && !url.pathname.endsWith(".html")) url.pathname += "/";
  return url;
}

function settingsFromLink(url) {
  const fragment = new URLSearchParams(url.hash.slice(1));
  if (new URL("./", url).href !== ROOT.href || !fragment.has("pair")) {
    throw new Error("请粘贴这个练习站点的配对链接。");
  }
  return { ...cloudSettings(JSON.parse(fragment.get("pair"))), site: ROOT.href };
}

function loadSettings() {
  const page = new URL(location.href);
  if (new URLSearchParams(page.hash.slice(1)).has("pair")) {
    // URL fragments are local to the browser. Consume the pairing payload once.
    history.replaceState(history.state, "", location.pathname + location.search);
    const paired = settingsFromLink(page);
    localStorage.setItem(KEY, JSON.stringify(paired));
    return paired;
  }
  const value = localStorage.getItem(KEY);
  if (!value) return null;
  const saved = JSON.parse(value);
  return { ...cloudSettings(saved), site: saved.site };
}

function downloadArchive(archive) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(archive)], { type: "application/json" }));
  link.download = "句块工房回滚前备份.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

async function setupOffline() {
  const backend = await detectStorage();
  const workers = navigator.serviceWorker;
  if (!(backend instanceof IndexedDbStorageClient) || !workers) return;
  const check = $("sw-check");
  const status = $("sw-check-status");
  const update = $("sw-update");
  const offlineFailure = "离线缓存暂未就绪，联网后可点检查更新重试";
  const watched = new WeakSet();
  let registration;
  let checking = false;
  let pendingReload = false;
  check.hidden = false;

  function showUpdate(ready) {
    update.hidden = !ready;
    check.hidden = ready;
    if (ready) status.textContent = "";
  }

  function reloadRequested() {
    if (!pendingReload) return;
    pendingReload = false;
    location.reload();
  }

  function watchInstall() {
    const worker = registration.installing || registration.active;
    if (!worker || watched.has(worker)) return;
    watched.add(worker);
    function showWhenReady() {
      if (!pendingReload && worker.state === "installed" && workers.controller) showUpdate(true);
      if (worker.state === "activated") {
        $("offline-ready").hidden = false;
        if (status.textContent === offlineFailure || status.textContent === "正在准备离线缓存…") {
          status.textContent = "";
        }
      }
      if (worker.state === "redundant") {
        if (!workers.controller) status.textContent = offlineFailure;
        else if (status.textContent === "正在下载新版…") status.textContent = "新版下载失败，请联网后重试。";
      }
    }
    worker.addEventListener("statechange", showWhenReady);
    showWhenReady();
  }

  workers.addEventListener("controllerchange", () => {
    if (pendingReload) reloadRequested();
    else showUpdate(Boolean(registration?.waiting));
  });

  async function checkForUpdate(manual = false) {
    if (checking) return;
    checking = true;
    check.disabled = true;
    if (manual) status.textContent = "正在检查更新…";
    try {
      if (registration?.active) {
        await registration.update();
      } else {
        const next = await workers.register(new URL("sw.js", ROOT), { updateViaCache: "none" });
        registration?.removeEventListener("updatefound", watchInstall);
        registration = next;
        registration.addEventListener("updatefound", watchInstall);
      }
      watchInstall();
      if (registration.waiting && workers.controller) showUpdate(true);
      else if (manual && workers.controller) {
        status.textContent = registration.installing ? "正在下载新版…" : "当前已是最新版。";
      } else if (manual) {
        status.textContent = registration.installing || registration.active
          ? "正在准备离线缓存…" : offlineFailure;
      } else if (!registration.installing && !registration.active) {
        status.textContent = offlineFailure;
      }
    } catch {
      if (!workers.controller) status.textContent = offlineFailure;
      else if (manual) status.textContent = "检查更新失败，请联网后重试。";
    } finally {
      check.disabled = false;
      checking = false;
    }
  }
  window.addEventListener("online", () => void checkForUpdate());
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) void checkForUpdate();
  });
  check.addEventListener("click", () => void checkForUpdate(true));
  update.addEventListener("click", () => {
    if (pendingReload) return;
    pendingReload = true;
    update.disabled = true;
    update.textContent = "正在更新…";
    if (registration.waiting) registration.waiting.postMessage({ type: "SKIP_WAITING" });
    else reloadRequested();
  });

  void checkForUpdate();
  window.addEventListener("pointerdown", () => {
    void navigator.storage?.persist?.().catch(() => {});
  }, { once: true });
}

export function setupCloudPanel({ onApplied, onRestore } = {}) {
  const sync = new CloudSync(storage);
  const status = $("cloud-sync-status");
  const indicator = $("cloud-indicator");
  const confirm = $("cloud-confirm");
  const pairDialog = $("cloud-pair-dialog");
  const pairCode = $("cloud-pair-code");
  const ios = typeof navigator.standalone === "boolean" || /iPad|iPhone/.test(navigator.userAgent);
  $("cloud-copy-pair").hidden = !ios || navigator.standalone === true;
  $("cloud-paste-config").hidden = !ios;
  let settings;
  let selection;
  let busy = false;

  const resetPreview = () => {
    selection = undefined;
    confirm.hidden = true;
  };

  function fillSettings() {
    $("cloud-repo").value = settings?.repo ?? "";
    $("cloud-token").value = settings?.token ?? "";
    $("cloud-site").value = settings?.site ?? (ROOT.protocol === "https:" ? ROOT.href : "");
  }

  function saveSettings(next) {
    if (sync.active) throw new Error("请等当前同步结束。");
    localStorage.setItem(KEY, JSON.stringify(next));
    settings = next;
    fillSettings();
    resetPreview();
    $("cloud-history-list").replaceChildren();
    sync.configure(settings);
  }

  function linkForPairing() {
    const owner = settings.repo.split("/")[0];
    const site = $("cloud-site").value.trim() || settings.site || "https://" + owner + ".github.io/jp-trainer-web/";
    const target = siteURL(site);
    target.hash = new URLSearchParams({ pair: JSON.stringify(cloudSettings(settings)) });
    return target.href;
  }

  function syncState({ detail }) {
    indicator.hidden = !settings;
    $("cloud-actions").hidden = !settings;
    $("cloud-adopt").hidden = detail.phase !== "generation";
    $("cloud-recovery").hidden = !detail.recovery;
    const label = detail.pending ? "本机已存 · " + detail.pending + " 笔待同步"
      : detail.phase === "synced" ? "已同步" : detail.phase === "syncing" ? "同步中…" : "本机已存";
    indicator.textContent = detail.phase === "generation" ? "待切换云存档" : label;
    indicator.title = detail.message || "立即同步";
    status.textContent = detail.message || (detail.last ? label + " · " + dateText(detail.last) : label);
  }

  async function operate(action) {
    if (busy) return;
    busy = true;
    try { await action(); } catch (error) { status.textContent = error.message || "暂时无法访问云存档。"; }
    finally { busy = false; }
  }

  sync.addEventListener("status", syncState);
  sync.addEventListener("applied", ({ detail }) => onApplied?.(detail));
  $("cloud-config").addEventListener("submit", (event) => {
    event.preventDefault();
    void operate(async () => {
      const input = new FormData(event.currentTarget);
      const site = input.get("site").trim();
      const next = { ...cloudSettings(Object.fromEntries(input)), site: site ? siteURL(site).href : "" };
      saveSettings(next);
      await sync.sync({ manual: true });
    });
  });

  $("cloud-clear").addEventListener("click", () => {
    void operate(async () => {
      sync.configure(null);
      localStorage.removeItem(KEY);
      settings = null;
      fillSettings();
      resetPreview();
      $("cloud-history-list").replaceChildren();
      syncState({ detail: sync.state });
      status.textContent = "已解除配对，本机数据仍保留。";
    });
  });

  $("cloud-pair").addEventListener("click", () => {
    pairDialog.showModal();
    try {
      const theme = getComputedStyle(document.documentElement);
      pairCode.innerHTML = renderQrSvg(linkForPairing(), {
        darkColor: theme.getPropertyValue("--ink").trim(),
        lightColor: theme.getPropertyValue("--bg-card").trim(),
      });
      $("cloud-pair-status").textContent = "用手机相机扫码，在 Chrome 中打开。";
    } catch (error) {
      $("cloud-pair-status").textContent = error.message || "二维码生成失败，请核对同步设置。";
    }
  });
  pairDialog.addEventListener("close", () => pairCode.replaceChildren());
  $("cloud-copy-pair").addEventListener("click", () => void operate(async () => {
    await navigator.clipboard.writeText(linkForPairing());
    status.textContent = "已复制。在主屏幕版的「云端同步」粘贴即可配对。";
  }));
  $("cloud-paste-config").addEventListener("submit", (event) => {
    event.preventDefault();
    void operate(async () => {
      const input = $("cloud-paste-value");
      saveSettings(settingsFromLink(new URL(input.value.trim())));
      input.value = "";
      await sync.sync({ manual: true });
    });
  });
  $("study-dialog").addEventListener("close", () => {
    resetPreview();
    if (pairDialog.open) pairDialog.close();
  });
  for (const id of ["cloud-now", "cloud-indicator"]) {
    $(id).addEventListener("click", () => void sync.sync({ manual: true }));
  }

  async function showPreview(ref, adopt = false) {
    resetPreview();
    const preview = await sync.preview(ref);
    const local = await sync.refreshPending();
    selection = { preview, adopt };
    const { selected } = preview;
    $("cloud-preview").textContent = "作答 " + selected.review_logs.length + " 笔 · 自建句 "
      + selected.custom_items.length + " 条 · 本机待传 " + sync.state.pending + " 笔。"
      + (local.review_logs.length ? " 当前本机数据会另存为恢复前备份。" : "");
    $("cloud-restore").textContent = adopt ? "确认切换存档" : "确认恢复此版本";
    confirm.hidden = false;
  }

  $("cloud-history").addEventListener("click", () => void operate(async () => {
    resetPreview();
    const list = $("cloud-history-list");
    list.replaceChildren();
    const entries = await sync.github.history();
    for (const entry of entries.slice(0, 10)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn";
      button.textContent = dateText(entry.commit.committer?.date) + " · " + entry.commit.message.split("\n")[0];
      button.addEventListener("click", () => void operate(() => showPreview(entry.sha)));
      list.append(button);
    }
    if (!entries.length) list.textContent = "还没有云端存档提交。";
  }));
  $("cloud-adopt").addEventListener("click", () => void operate(() => showPreview(undefined, true)));
  $("cloud-cancel").addEventListener("click", resetPreview);
  $("cloud-restore").addEventListener("click", () => void operate(async () => {
    if (!selection) return;
    const { preview, adopt } = selection;
    if (adopt) await sync.adopt(preview);
    else await sync.restore(preview);
    resetPreview();
    status.textContent = "已切换到所选存档。";
    $("cloud-history-list").replaceChildren();
    onRestore?.(preview.selected.review_logs.length);
  }));
  $("cloud-recovery").addEventListener("click", () => void operate(async () => {
    const { archive } = await storage.exportSync();
    if (archive.recovery) downloadArchive(archive.recovery);
  }));

  function initializePairing() {
    try {
      settings = loadSettings();
      fillSettings();
      if (settings) sync.configure(settings);
    } catch (error) {
      status.textContent = error.message || "配对链接无效。";
    }
  }
  initializePairing();
  window.addEventListener("hashchange", () => {
    if (!new URLSearchParams(location.hash.slice(1)).has("pair")) return;
    void operate(async () => {
      await sync.active;
      initializePairing();
      await sync.sync({ manual: true });
    });
  });
  sync.start(storageChanges);

  void setupOffline().catch(() => {
    $("sw-check-status").textContent = "离线缓存暂未就绪，联网后可点检查更新重试";
  });
}
