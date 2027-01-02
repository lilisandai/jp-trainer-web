/** Offline Audio Shadowing Player ("磨耳朵跟读") using Web Speech API + Local AB Recording. */

export function setupShadowing({ el, japanese, speech, getPlaylist, getPrefs, savePrefs }) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("shadowing-dialog");
  const sourceEl = $("shadow-source");
  const speedEl = $("shadow-speed");
  const pauseEl = $("shadow-pause");
  const sleepEl = $("shadow-sleep");
  const blindEl = $("shadow-blind");
  const metaEl = $("shadow-meta");
  const progressEl = $("shadow-progress");
  const phaseEl = $("shadow-phase");
  const sentenceEl = $("shadow-sentence");
  const meaningEl = $("shadow-meaning");
  const pairEl = $("shadow-pair");
  const revealBtn = $("shadow-reveal");
  const prevBtn = $("shadow-prev");
  const playBtn = $("shadow-play");
  const nextBtn = $("shadow-next");
  const loopBtn = $("shadow-loop");
  const recordBtn = $("shadow-record");
  const replayBtn = $("shadow-replay");
  const abBtn = $("shadow-ab");
  const speechCheckBtn = $("shadow-speech-check");
  const recordStatus = $("shadow-record-status");
  let recorder = {
    isRecording: () => false,
    hasRecording: () => false,
    stopRecognition: () => {},
    stopPlayback: () => {},
    clearRecording: () => {},
    cleanup: () => {},
  };
  let recorderLoaded = false;
  async function ensureRecorder() {
    if (recorderLoaded) return recorder;
    const mod = await import("./recorder.js");
    recorder = mod.createShadowRecorder();
    recorderLoaded = true;
    return recorder;
  }

  let tracks = [];
  let cursor = 0;
  let playing = false;
  let loopOne = false;
  let revealed = false;
  let forceBlind = false;
  let runId = 0;
  let timer = null;
  let sleepStopTimer = null;

  function clearSleepStopTimer() {
    if (sleepStopTimer) {
      clearTimeout(sleepStopTimer);
      sleepStopTimer = null;
    }
  }

  function armSleepStopTimer() {
    clearSleepStopTimer();
    const mins = Number(sleepEl?.value || 0);
    if (mins > 0) {
      sleepStopTimer = setTimeout(() => {
        sleepStopTimer = null;
        if (playing) stopPlayback(`已按 ${mins} 分钟定时休眠，晚安`);
      }, mins * 60 * 1000);
    }
  }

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

  function syncMediaSession() {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      const track = tracks[cursor];
      if (!track) return;
      if (typeof MediaMetadata !== "undefined") {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: track.scenario || track.target_jp?.slice(0, 24) || "磨耳朵跟读",
          artist: `${track.level || "日语"} · 句块工房`,
          album: "离线磨耳朵随身听",
        });
      }
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
      navigator.mediaSession.setActionHandler("play", () => { if (!playing && tracks.length) startPlayback(); });
      navigator.mediaSession.setActionHandler("pause", () => { if (playing) stopPlayback("已通过耳机暂停"); });
      navigator.mediaSession.setActionHandler("previoustrack", () => prevBtn.click());
      navigator.mediaSession.setActionHandler("nexttrack", () => nextBtn.click());
    } catch {
      // Ignore browsers that partially implement MediaSession
    }
  }

  function persistPrefs() {
    savePrefs?.({
      speed: speedEl.value,
      pause: pauseEl.value,
      blind: Boolean(blindEl.checked),
    });
  }

  function stopPlayback(statusText = "已暂停") {
    runId += 1;
    playing = false;
    clearTimer();
    clearSleepStopTimer();
    speech.stop?.();
    playBtn.textContent = "开始跟读";
    playBtn.setAttribute("aria-pressed", "false");
    phaseEl.textContent = tracks.length ? statusText : "当前来源暂无可听句子";
    syncMediaSession();
  }

  function updateRecordButtons() {
    const hasTracks = tracks.length > 0;
    const isRec = recorder.isRecording();
    const hasRec = recorder.hasRecording();
    if (recordBtn) {
      recordBtn.disabled = !hasTracks;
      recordBtn.setAttribute("aria-pressed", String(isRec));
      recordBtn.textContent = isRec ? "停止录音" : "录音跟读";
    }
    if (replayBtn) replayBtn.disabled = !hasTracks || isRec || !hasRec;
    if (abBtn) abBtn.disabled = !hasTracks || isRec || !hasRec;
    if (speechCheckBtn) speechCheckBtn.disabled = !hasTracks || isRec;
  }

  function clearTrackRecording() {
    recorder.stopRecognition();
    recorder.stopPlayback();
    recorder.clearRecording();
    if (recordStatus) recordStatus.textContent = "";
    updateRecordButtons();
  }

  function renderCurrent() {
    const hasTracks = tracks.length > 0;
    prevBtn.disabled = !hasTracks;
    playBtn.disabled = !hasTracks;
    nextBtn.disabled = !hasTracks;
    updateRecordButtons();
    if (!hasTracks) {
      metaEl.textContent = "0 / 0";
      if (progressEl) { progressEl.max = 1; progressEl.value = 0; }
      sentenceEl.replaceChildren();
      meaningEl.textContent = "当前筛选下还没有句子，可切换其他音源（如 N5 / N4 / N3 / N2 精选）。";
      pairEl.hidden = true;
      revealBtn.hidden = true;
      phaseEl.textContent = "暂无曲目";
      return;
    }
    cursor = ((cursor % tracks.length) + tracks.length) % tracks.length;
    const track = tracks[cursor];
    const reg = track.register === "formal" ? "正式" : track.register === "casual" ? "日常" : "";
    const metaParts = [`${cursor + 1} / ${tracks.length}`, track.level, track.scenario, reg].filter(Boolean);
    metaEl.textContent = metaParts.join(" · ");
    if (progressEl) {
      progressEl.max = tracks.length;
      progressEl.value = cursor + 1;
    }

    const hideText = Boolean((blindEl.checked || forceBlind) && !revealed);
    revealBtn.hidden = !hideText;
    sentenceEl.replaceChildren();
    if (track.roleplay) {
      const promptLine = el("div", "shadow-roleplay-prompt");
      promptLine.append(el("span", "shadow-speaker-tag", "对方"), " ");
      promptLine.append(japanese({ text: track.promptJp, parts: track.promptParts }));
      sentenceEl.append(promptLine);
      if (hideText) {
        sentenceEl.append(el("div", "shadow-masked", `轮到你接话：${track.target_zh || "请开口用日语回应"}`));
        meaningEl.textContent = track.promptZh ? `对方意思：${track.promptZh}` : "";
        pairEl.hidden = true;
      } else {
        const replyLine = el("div", "shadow-roleplay-reply");
        replyLine.append(el("span", "shadow-speaker-tag shadow-speaker-you", "你接"), " ");
        replyLine.append(japanese({ text: track.target_jp, parts: track.replyParts }));
        sentenceEl.append(replyLine);
        meaningEl.textContent = `接话意图：${track.target_zh || ""}`;
        if (track.promptZh) {
          pairEl.textContent = `对方说：${track.promptZh}`;
          pairEl.hidden = false;
        } else {
          pairEl.hidden = true;
        }
      }
      return;
    }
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
      forceBlind = false;
      renderCurrent();
      syncMediaSession();

      const speedMode = speedEl.value;
      const pauseMs = Number(pauseEl.value) || 3000;
      const text = track.target_jp;
      const hasVoice = speech.hasVoice();

      if (track.roleplay) {
        // Role-play shadowing: system speaks Partner's line -> pause for user reply -> system reveals & speaks model reply
        if (!hasVoice) {
          phaseEl.textContent = "对方发话中（无语音 · 默读计时）";
          if (!await sleep(1600, id)) break;
        } else {
          phaseEl.textContent = "① 对方正在说…";
          await speech.speakAsync(track.promptJp, speedMode === "slow" ? 0.78 : 1);
          if (id !== runId || !playing) break;
        }
        phaseEl.textContent = `② 轮到你开口接话（停顿 ${pauseMs / 1000} 秒）…`;
        if (!await sleep(pauseMs, id)) break;
        if (blindEl.checked && !revealed) {
          revealed = true;
          renderCurrent();
        }
        if (hasVoice) {
          phaseEl.textContent = "③ 标准接话示范…";
          await speech.speakAsync(text, speedMode === "slow" ? 0.76 : 0.96);
          if (id !== runId || !playing) break;
          if (!await sleep(Math.min(pauseMs, 1800), id)) break;
        }
        if (!loopOne) cursor = (cursor + 1) % tracks.length;
        continue;
      }

      if (speedMode === "progressive") {
        // 3-pass mastery loop: ① Slow clear -> ② Normal shadow -> ③ Blind ear check
        if (!hasVoice) {
          phaseEl.textContent = "三遍递进（未检测到语音 · 默读计时中）";
          if (!await sleep(Math.max(1500, Math.min(pauseMs, 2500)), id)) break;
        } else {
          phaseEl.textContent = "① 慢速听清音节（0.72×）…";
          await speech.speakAsync(text, 0.72);
          if (id !== runId || !playing) break;
          if (!await sleep(Math.min(pauseMs, 1400), id)) break;

          phaseEl.textContent = "② 常速自然朗读…";
          await speech.speakAsync(text, 1);
          if (id !== runId || !playing) break;
          phaseEl.textContent = `② 请开口跟读（停顿 ${pauseMs / 1000} 秒）…`;
          if (!await sleep(pauseMs, id)) break;

          forceBlind = true;
          revealed = false;
          renderCurrent();
          phaseEl.textContent = "③ 盲听脱稿检验…";
          await speech.speakAsync(text, 1);
          if (id !== runId || !playing) break;
          if (!await sleep(Math.min(pauseMs, 1800), id)) break;
          forceBlind = false;
          revealed = true;
          renderCurrent();
        }
        if (!loopOne) cursor = (cursor + 1) % tracks.length;
        continue;
      }

      if (!hasVoice) {
        phaseEl.textContent = "未检测到日语语音（默读计时跟练中）";
        if (!await sleep(Math.max(1500, Math.min(pauseMs, 2500)), id)) break;
      } else if (speedMode === "slow") {
        phaseEl.textContent = "慢速朗读中…";
        const ok = await speech.speakAsync(text, 0.74);
        if (id !== runId || !playing) break;
        if (!ok) {
          phaseEl.textContent = "语音播报受限（默读计时跟练中）";
          if (!await sleep(1500, id)) break;
        }
      } else {
        phaseEl.textContent = "常速朗读中…";
        const ok = await speech.speakAsync(text, 1);
        if (id !== runId || !playing) break;
        if (!ok) {
          phaseEl.textContent = "语音播报受限（默读计时跟练中）";
          if (!await sleep(1500, id)) break;
        }
      }

      phaseEl.textContent = `请开口跟读（停顿 ${pauseMs / 1000} 秒）…`;
      if (!await sleep(pauseMs, id)) break;

      if (blindEl.checked && !revealed) {
        revealed = true;
        renderCurrent();
      }

      if (hasVoice && speedMode === "normal_slow") {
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
    armSleepStopTimer();
    playBtn.textContent = "暂停";
    playBtn.setAttribute("aria-pressed", "true");
    void playLoop(id);
  }

  let customPlaylist = null;

  async function loadSource() {
    stopPlayback("正在加载曲目…");
    if (sourceEl.value === "__session__" && customPlaylist) {
      tracks = customPlaylist.tracks;
    } else {
      tracks = await getPlaylist(sourceEl.value);
    }
    cursor = 0;
    revealed = false;
    renderCurrent();
    if (tracks.length) phaseEl.textContent = "已就绪";
  }

  sourceEl.addEventListener("change", () => void loadSource());
  speedEl.addEventListener("change", persistPrefs);
  pauseEl.addEventListener("change", persistPrefs);
  blindEl.addEventListener("change", () => {
    revealed = false;
    persistPrefs();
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
    clearTrackRecording();
    cursor = (cursor - 1 + tracks.length) % tracks.length;
    revealed = false;
    renderCurrent();
    if (wasPlaying) startPlayback();
  });
  nextBtn.addEventListener("click", () => {
    if (!tracks.length) return;
    const wasPlaying = playing;
    stopPlayback("已切到下一句");
    clearTrackRecording();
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

  if (recordBtn) {
    recordBtn.addEventListener("click", async () => {
      if (!tracks.length) return;
      await ensureRecorder();
      if (recorder.isRecording()) {
        const ok = await recorder.stopRecording();
        recordStatus.textContent = ok
          ? "录音已保存到本机内存（不上传），点「回放我读」或「原声↔我读对比」听差距。"
          : "录音未获取到有效音频，请重试。";
        updateRecordButtons();
        return;
      }
      stopPlayback("录音跟读中");
      const started = await recorder.startRecording();
      if (!started.ok) {
        recordStatus.textContent = started.reason;
      } else {
        recordStatus.textContent = "正在录音…请大声读出当前日语句，读完再点「停止录音」。";
      }
      updateRecordButtons();
    });
  }

  if (replayBtn) {
    replayBtn.addEventListener("click", async () => {
      if (!recorder.hasRecording()) return;
      stopPlayback("正在回放我的读音");
      recordStatus.textContent = "正在播放你的录音…";
      await recorder.playRecording();
      recordStatus.textContent = "回放结束，可再点「原声↔我读对比」听语调差异。";
    });
  }

  if (abBtn) {
    abBtn.addEventListener("click", async () => {
      if (!tracks.length || !recorder.hasRecording()) return;
      stopPlayback("AB 对比中");
      const track = tracks[cursor];
      recordStatus.textContent = "① 播放标准日语原声…";
      await speech.speakAsync(track.target_jp, 0.92);
      await new Promise((r) => setTimeout(r, 450));
      recordStatus.textContent = "② 播放你的跟读录音…";
      await recorder.playRecording();
      recordStatus.textContent = "AB 对比完成！留意长音、促音和句尾升降调是否一致。";
    });
  }

  if (speechCheckBtn) {
    speechCheckBtn.addEventListener("click", async () => {
      if (!tracks.length) return;
      await ensureRecorder();
      stopPlayback("语音核对中");
      const track = tracks[cursor];
      speechCheckBtn.disabled = true;
      recordStatus.textContent = "请对着麦克风清晰读出本句日语…";
      const res = await recorder.checkSpeechOnce(track.target_jp);
      speechCheckBtn.disabled = false;
      if (!res.ok) {
        recordStatus.textContent = res.reason;
        return;
      }
      const verdict = res.score >= 85 ? "非常地道！" : res.score >= 60 ? "意思已到位，再顺一遍节奏！" : "识别偏差较大，建议慢速听一遍再跟读。";
      recordStatus.textContent = `识别到：「${res.transcript}」 · 匹配度 ${res.score}% · ${verdict}`;
    });
  }

  if (sleepEl) {
    sleepEl.addEventListener("change", () => {
      if (playing) armSleepStopTimer();
    });
  }

  dialog.addEventListener("close", () => {
    stopPlayback("已暂停");
    recorder.cleanup();
    if (recordStatus) recordStatus.textContent = "";
    updateRecordButtons();
  });

  dialog.addEventListener("keydown", (event) => {
    if (!dialog.open || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const tag = event.target instanceof Element ? event.target.tagName : "";
    if (tag === "SELECT" || tag === "INPUT" || tag === "TEXTAREA") return;
    if (event.key === " " && tag !== "BUTTON") {
      event.preventDefault();
      playBtn.click();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      prevBtn.click();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      nextBtn.click();
    } else if ((event.key === "v" || event.key === "V") && !revealBtn.hidden) {
      event.preventDefault();
      revealBtn.click();
    }
  });

  function applySavedPrefs() {
    const saved = getPrefs?.();
    if (!saved || typeof saved !== "object") return;
    if (saved.speed && [...speedEl.options].some((o) => o.value === saved.speed)) speedEl.value = saved.speed;
    if (saved.pause && [...pauseEl.options].some((o) => o.value === String(saved.pause))) pauseEl.value = String(saved.pause);
    if (typeof saved.blind === "boolean") blindEl.checked = saved.blind;
  }

  return {
    open(defaultSource) {
      applySavedPrefs();
      const tempOpt = sourceEl.querySelector('option[value="__session__"]');
      if (tempOpt) tempOpt.remove();
      customPlaylist = null;
      if (defaultSource && [...sourceEl.options].some((o) => o.value === defaultSource)) {
        sourceEl.value = defaultSource;
      }
      dialog.showModal();
      void loadSource();
    },
    openPlaylist(list, label = "本轮句子胶囊") {
      const clean = (list || []).filter((item) => item?.target_jp);
      if (!clean.length) return this.open("due");
      customPlaylist = { tracks: clean, label };
      let opt = sourceEl.querySelector('option[value="__session__"]');
      if (!opt) {
        opt = new Option(`${label}（${clean.length} 句）`, "__session__");
        sourceEl.insertBefore(opt, sourceEl.firstChild);
      } else {
        opt.textContent = `${label}（${clean.length} 句）`;
      }
      sourceEl.value = "__session__";
      dialog.showModal();
      void loadSource();
    },
    stop: () => stopPlayback("已暂停"),
  };
}
