const VOICE_ERRORS = new Set(["network", "synthesis-unavailable", "synthesis-failed", "voice-unavailable", "language-unavailable"]);

function scoreJapaneseVoice(voice) {
  const name = (voice?.name || "").toLowerCase();
  let score = 10;
  if (/nanami|keita/.test(name) && /natural|online|neural/.test(name)) score = 100;
  else if (/google\s*日本語|google\s*japanese/.test(name)) score = 95;
  else if (/(siri|kyoko|otoya)/.test(name) && /enhanced|premium|natural/.test(name)) score = 92;
  else if (/natural|neural|online/.test(name)) score = 80;
  else if (/kyoko|otoya|o-ren|nanami|keita/.test(name)) score = 70;
  else if (/haruka|ayumi|ichiro|sayaka/.test(name)) score = 45;
  if (voice?.localService && !navigator.onLine) score += 20;
  return score;
}

function japaneseVoices() {
  const voices = window.speechSynthesis?.getVoices() || [];
  return voices
    .filter((voice) => /^ja(?:-|_|$)/i.test(voice.lang))
    .sort((a, b) => scoreJapaneseVoice(b) - scoreJapaneseVoice(a) || (a.name || "").localeCompare(b.name || ""));
}

function pickJapaneseVoice({ localOnly = !navigator.onLine, preferredName = "" } = {}) {
  const japanese = japaneseVoices();
  const local = japanese.filter((voice) => voice.localService);
  const pool = localOnly ? local : japanese;
  if (preferredName) {
    const chosen = pool.find((voice) => voice.name === preferredName);
    if (chosen) return chosen;
  }
  return pool[0] || local[0] || null;
}

function missingVoiceMessage() {
  const message = navigator.onLine ? "暂未检测到日语声音。" : "暂未检测到可离线用的日语声音。";
  if (/Android/i.test(navigator.userAgent)) {
    return message + "请在手机设置中搜索「文字转语音」，安装日语声音，再回到这里试音。";
  }
  if (/Windows/i.test(navigator.userAgent)) {
    return message + "请在 Windows「设置 → 时间和语言 → 语音」中添加日语声音，再回到这里试音。";
  }
  return message + "请在设备的朗读设置中添加日语声音。";
}

export function setupSpeech({
  dialog, open, status, normal, slow, test, autoToggle, voiceRow, voiceSelect, getText, onAutoChange, onVoiceNameChange,
}) {
  const synth = window.speechSynthesis;
  const supported = Boolean(synth && window.SpeechSynthesisUtterance);
  const listeners = new Set();
  let utterance;
  let activeButton = null;
  let sequenceId = 0;
  let autoSpeak = false;
  let preferredVoiceName = "";

  function clearSpeaking() {
    if (activeButton) {
      delete activeButton.dataset.speaking;
      activeButton = null;
    }
  }

  function populateVoices() {
    if (!voiceRow || !voiceSelect) return;
    const voices = supported ? japaneseVoices() : [];
    voiceRow.hidden = voices.length < 2;
    if (voiceRow.hidden) return;
    const options = [new Option("默认推荐（自动优选最自然声线）", "")];
    for (const [idx, voice] of voices.entries()) {
      const tag = voice.localService ? "本机" : "在线";
      const badge = idx === 0 && scoreJapaneseVoice(voice) >= 70 ? " ★ 推荐" : "";
      options.push(new Option(`${voice.name || "日语语音"}（${tag}${badge}）`, voice.name || ""));
    }
    voiceSelect.replaceChildren(...options);
    voiceSelect.value = voices.some((v) => v.name === preferredVoiceName) ? preferredVoiceName : "";
  }

  function notify() {
    const voice = supported ? pickJapaneseVoice({ preferredName: preferredVoiceName }) : null;
    for (const callback of listeners) callback(Boolean(voice));
    return voice;
  }

  function refresh() {
    populateVoices();
    const voice = notify();
    const hasText = Boolean(getText());
    normal.disabled = !voice || !hasText;
    slow.disabled = !voice || !hasText;
    test.disabled = !voice;
    if (voice) {
      const source = voice.localService ? "本机" : "在线";
      const name = voice.name ? `（${voice.name}）` : "";
      status.textContent = hasText
        ? `已就绪：${source}日语语音${name}，可常速或慢速朗读。`
        : `已就绪：${source}日语语音${name}，可先试音。`;
    } else {
      status.textContent = supported
        ? missingVoiceMessage()
        : "当前浏览器无法朗读，练习仍可正常进行。";
    }
    return voice;
  }

  function speak(text, rate = 1, { interactive = true, sourceButton = null } = {}) {
    const voice = refresh();
    if (!voice || !text) return false;
    sequenceId += 1;
    clearSpeaking();
    synth.cancel();

    function play(selected) {
      const current = new SpeechSynthesisUtterance(text);
      current.lang = "ja-JP";
      current.voice = selected;
      current.rate = rate;
      if (sourceButton) {
        activeButton = sourceButton;
        sourceButton.dataset.speaking = "true";
      }
      current.addEventListener("end", () => {
        if (utterance === current) clearSpeaking();
      });
      current.addEventListener("error", (event) => {
        if (utterance !== current || event.error === "canceled" || event.error === "interrupted") return;
        const local = !selected.localService && VOICE_ERRORS.has(event.error)
          ? pickJapaneseVoice({ localOnly: true, preferredName: preferredVoiceName }) : null;
        if (local) {
          status.textContent = "正在改用本机日语声音。";
          play(local);
          return;
        }
        clearSpeaking();
        status.textContent = !selected.localService && VOICE_ERRORS.has(event.error)
          ? "在线朗读失败。" + missingVoiceMessage()
          : "这次未能朗读。请检查媒体音量，然后点「试音」重试。";
        if (interactive && !dialog.open) dialog.showModal();
      });
      utterance = current;
      synth.speak(current);
    }

    play(voice);
    return true;
  }

  function speakSequence(lines, rate = 1, { interactive = true, sourceButton = null } = {}) {
    const queue = (lines || []).filter(Boolean);
    const voice = refresh();
    if (!voice || !queue.length) return false;
    const run = ++sequenceId;
    clearSpeaking();
    synth.cancel();
    if (sourceButton) {
      activeButton = sourceButton;
      sourceButton.dataset.speaking = "true";
    }

    function playAt(idx, selected) {
      if (run !== sequenceId) return;
      if (idx >= queue.length) {
        clearSpeaking();
        return;
      }
      const current = new SpeechSynthesisUtterance(queue[idx]);
      current.lang = "ja-JP";
      current.voice = selected;
      current.rate = rate;
      current.addEventListener("end", () => {
        if (run !== sequenceId || utterance !== current) return;
        playAt(idx + 1, selected);
      });
      current.addEventListener("error", (event) => {
        if (run !== sequenceId || utterance !== current || event.error === "canceled" || event.error === "interrupted") return;
        const local = !selected.localService && VOICE_ERRORS.has(event.error)
          ? pickJapaneseVoice({ localOnly: true, preferredName: preferredVoiceName }) : null;
        if (local) {
          status.textContent = "正在改用本机日语声音。";
          playAt(idx, local);
          return;
        }
        clearSpeaking();
        status.textContent = !selected.localService && VOICE_ERRORS.has(event.error)
          ? "在线朗读失败。" + missingVoiceMessage()
          : "这次未能朗读。请检查媒体音量，然后点「试音」重试。";
        if (interactive && !dialog.open) dialog.showModal();
      });
      utterance = current;
      synth.speak(current);
    }

    playAt(0, voice);
    return true;
  }

  function stop() {
    sequenceId += 1;
    clearSpeaking();
    synth?.cancel();
  }

  function speakAsync(text, rate = 1) {
    const voice = refresh();
    if (!voice || !text) return Promise.resolve(false);
    const run = ++sequenceId;
    clearSpeaking();
    synth.cancel();
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(guard);
        resolve(ok);
      };
      const guard = setTimeout(() => done(false), 12000);
      const current = new SpeechSynthesisUtterance(text);
      current.lang = "ja-JP";
      current.voice = voice;
      current.rate = rate;
      current.addEventListener("end", () => done(run === sequenceId));
      current.addEventListener("error", () => done(false));
      utterance = current;
      synth.speak(current);
    });
  }

  if (voiceSelect) {
    voiceSelect.addEventListener("change", () => {
      preferredVoiceName = voiceSelect.value;
      onVoiceNameChange?.(preferredVoiceName);
      refresh();
    });
  }

  if (autoToggle) {
    autoToggle.addEventListener("change", () => {
      autoSpeak = autoToggle.checked;
      onAutoChange?.(autoSpeak);
    });
  }

  open.addEventListener("click", () => { refresh(); dialog.showModal(); });
  normal.addEventListener("click", () => speak(getText(), 1, { sourceButton: normal }));
  slow.addEventListener("click", () => speak(getText(), 0.72, { sourceButton: slow }));
  test.addEventListener("click", () => speak("こんにちは。日本語を練習しましょう。", 1, { sourceButton: test }));
  synth?.addEventListener("voiceschanged", () => {
    if (dialog.open) refresh();
    else notify();
  });

  return {
    speak,
    speakSequence,
    speakAsync,
    stop,
    refresh,
    hasVoice: () => Boolean(supported && pickJapaneseVoice({ preferredName: preferredVoiceName })),
    isAutoSpeak: () => autoSpeak,
    setAutoSpeak(enabled) {
      autoSpeak = Boolean(enabled);
      if (autoToggle) autoToggle.checked = autoSpeak;
    },
    setPreferredVoice(name) {
      preferredVoiceName = typeof name === "string" ? name : "";
      if (dialog.open) refresh();
    },
    onVoiceChange(callback) {
      listeners.add(callback);
      callback(Boolean(supported && pickJapaneseVoice({ preferredName: preferredVoiceName })));
      return () => listeners.delete(callback);
    },
  };
}
