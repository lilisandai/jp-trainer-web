/** Offline Audio Shadowing Player ("磨耳朵跟读") using Web Speech API. */

export function setupShadowing({ el, japanese, speech, getPlaylist }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("shadowing-dialog");
  const sourceEl = $("shadow-source");
  const speedEl = $("shadow-speed");
  const pauseEl = $("shadow-pause");
  const blindEl = $("shadow-blind");
  const metaEl = $("shadow-meta");
  const phaseEl = $("shadow-phase");
  const sentenceEl = $("shadow-sentence");
  const meaningEl = $("shadow-meaning");
  const pairEl = $("shadow-pair");
  const revealBtn = $("shadow-reveal");
  const prevBtn = $("shadow-prev");
  const playBtn = $("shadow-play");
  const nextBtn = $("shadow-next");
  const loopBtn = $("shadow-loop");

  let tracks = [];
  let cursor = 0;
  let playing = false;
  let loopOne = false;
  let revealed = false;
  let runId = 0;
  let timer = null;

  function clearTimer() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function sleep(ms, id) {
    return new Promise((resolve) => {
      clearTimer();
      timer = setTimeout(() => {
        timer = null;
        resolve(id === runId && playing);
      }, ms);
    });
  }

  function stopPlayback(statusText = "已暂停") {
    runId += 1;
    playing = false;
    clearTimer();
    speech.stop?.();
    playBtn.textContent = "开始跟读";
    playBtn.setAttribute("aria-pressed", "false");
    phaseEl.textContent = tracks.length ? statusText : "当前来源暂无可听句子";
  }

  function renderCurrent() {
    const hasTracks = tracks.length > 0;
    prevBtn.disabled = !hasTracks;
    playBtn.disabled = !hasTracks;
    nextBtn.disabled = !hasTracks;
    if (!hasTracks) {
      metaEl.textContent = "0 / 0";
      sentenceEl.replaceChildren();
      meaningEl.textContent = "当前筛选下还没有句子，可切换其他音源（如 N5 / N4 / N3 精选）。";
      pairEl.hidden = true;
      revealBtn.hidden = true;
      phaseEl.textContent = "暂无曲目";
      return;
    }
    cursor = ((cursor % tracks.length) + tracks.length) % tracks.length;
    const track = tracks[cursor];
    const reg = track.register === "formal" ? "正式" : "日常";
    metaEl.textContent = `${cursor + 1} / ${tracks.length} · ${track.level} · ${track.scenario} · ${reg}`;

    const hideText = Boolean(blindEl.checked && !revealed);
    revealBtn.hidden = !hideText;
    sentenceEl.replaceChildren();
    if (hideText) {
      sentenceEl.append(el("span", "shadow-masked", "盲听跟读中 · 先听声音复述，再看原文"));
      meaningEl.textContent = "";
      pairEl.hidden = true;
    } else {
      for (const block of track.blocks || [{ text: track.target_jp }]) {
        sentenceEl.append(japanese(block));
      }
      meaningEl.textContent = track.target_zh || "";
      if (track.pairText) {
        pairEl.textContent = `${track.register === "formal" ? "日常体" : "正式体"}：${track.pairText}`;
        pairEl.hidden = false;
      } else {
        pairEl.hidden = true;
      }
    }
  }

  async function playLoop(id) {
    while (id === runId && playing && tracks.length) {
      const track = tracks[cursor];
      revealed = false;
      renderCurrent();

      const speedMode = speedEl.value;
      const pauseMs = Number(pauseEl.value) || 3000;
      const text = track.target_jp;

      if (speedMode === "slow") {
        phaseEl.textContent = "慢速朗读中…";
        await speech.speakAsync(text, 0.74);
        if (id !== runId || !playing) break;
      } else {
        phaseEl.textContent = "常速朗读中…";
        await speech.speakAsync(text, 1);
        if (id !== runId || !playing) break;
      }

      phaseEl.textContent = `请开口跟读（停顿 ${pauseMs / 1000} 秒）…`;
      if (!await sleep(pauseMs, id)) break;

      if (blindEl.checked && !revealed) {
        revealed = true;
        renderCurrent();
      }

      if (speedMode === "normal_slow") {
        phaseEl.textContent = "慢速复读核对…";
        await speech.speakAsync(text, 0.74);
        if (id !== runId || !playing) break;
        if (!await sleep(Math.min(pauseMs, 1800), id)) break;
      }

      if (!loopOne) {
        cursor = (cursor + 1) % tracks.length;
      }
    }
  }

  function startPlayback() {
    if (!tracks.length) return;
    const id = ++runId;
    playing = true;
    playBtn.textContent = "暂停";
    playBtn.setAttribute("aria-pressed", "true");
    void playLoop(id);
  }

  async function loadSource() {
    stopPlayback("正在加载曲目…");
    tracks = await getPlaylist(sourceEl.value);
    cursor = 0;
    revealed = false;
    renderCurrent();
    if (tracks.length) phaseEl.textContent = "已就绪";
  }

  sourceEl.addEventListener("change", () => void loadSource());
  blindEl.addEventListener("change", () => {
    revealed = false;
    renderCurrent();
  });
  revealBtn.addEventListener("click", () => {
    revealed = true;
    renderCurrent();
  });
  playBtn.addEventListener("click", () => {
    if (playing) stopPlayback("已暂停");
    else startPlayback();
  });
  prevBtn.addEventListener("click", () => {
    if (!tracks.length) return;
    const wasPlaying = playing;
    stopPlayback("已切到上一句");
    cursor = (cursor - 1 + tracks.length) % tracks.length;
    revealed = false;
    renderCurrent();
    if (wasPlaying) startPlayback();
  });
  nextBtn.addEventListener("click", () => {
    if (!tracks.length) return;
    const wasPlaying = playing;
    stopPlayback("已切到下一句");
    cursor = (cursor + 1) % tracks.length;
    revealed = false;
    renderCurrent();
    if (wasPlaying) startPlayback();
  });
  loopBtn.addEventListener("click", () => {
    loopOne = !loopOne;
    loopBtn.setAttribute("aria-pressed", String(loopOne));
    loopBtn.textContent = loopOne ? "单句循环：开" : "单句循环：关";
  });

  dialog.addEventListener("close", () => {
    stopPlayback("已暂停");
  });

  return {
    open(defaultSource) {
      if (defaultSource && [...sourceEl.options].some((o) => o.value === defaultSource)) {
        sourceEl.value = defaultSource;
      }
      dialog.showModal();
      void loadSource();
    },
    stop: () => stopPlayback("已暂停"),
  };
}
