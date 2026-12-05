const PREFERRED_VOICE_RE = /nanami|keita|natural|neural|google|kyoko|o-ren|haruka|ayumi|ichiro/i;
const VOICE_ERRORS = new Set(["network", "synthesis-unavailable", "synthesis-failed", "voice-unavailable", "language-unavailable"]);

function pickJapaneseVoice({ localOnly = !navigator.onLine } = {}) {
  const voices = window.speechSynthesis?.getVoices() || [];
  const japanese = voices.filter((voice) => /^ja(?:-|_|$)/i.test(voice.lang));
  const local = japanese.filter((voice) => voice.localService);
  const pool = localOnly ? local : japanese;
  return pool.find((voice) => PREFERRED_VOICE_RE.test(voice.name || ""))
    || local[0] || pool[0] || null;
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

export function setupSpeech({ dialog, open, status, normal, slow, test, autoToggle, getText, onAutoChange }) {
  const synth = window.speechSynthesis;
  const supported = Boolean(synth && window.SpeechSynthesisUtterance);
  const listeners = new Set();
  let utterance;
  let autoSpeak = false;

  function notify() {
    const voice = supported ? pickJapaneseVoice() : null;
    for (const callback of listeners) callback(Boolean(voice));
    return voice;
  }

  function refresh() {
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

  function speak(text, rate = 1, { interactive = true } = {}) {
    const voice = refresh();
    if (!voice || !text) return false;
    synth.cancel();

    function play(selected) {
      const current = new SpeechSynthesisUtterance(text);
      current.lang = "ja-JP";
      current.voice = selected;
      current.rate = rate;
      current.addEventListener("error", (event) => {
        if (utterance !== current || event.error === "canceled" || event.error === "interrupted") return;
        const local = !selected.localService && VOICE_ERRORS.has(event.error)
          ? pickJapaneseVoice({ localOnly: true }) : null;
        if (local) {
          status.textContent = "正在改用本机日语声音。";
          play(local);
          return;
        }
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

  if (autoToggle) {
    autoToggle.addEventListener("change", () => {
      autoSpeak = autoToggle.checked;
      onAutoChange?.(autoSpeak);
    });
  }

  open.addEventListener("click", () => { refresh(); dialog.showModal(); });
  normal.addEventListener("click", () => speak(getText(), 1));
  slow.addEventListener("click", () => speak(getText(), 0.72));
  test.addEventListener("click", () => speak("こんにちは。日本語を練習しましょう。", 1));
  synth?.addEventListener("voiceschanged", () => {
    if (dialog.open) refresh();
    else notify();
  });

  return {
    speak,
    refresh,
    hasVoice: () => Boolean(supported && pickJapaneseVoice()),
    isAutoSpeak: () => autoSpeak,
    setAutoSpeak(enabled) {
      autoSpeak = Boolean(enabled);
      if (autoToggle) autoToggle.checked = autoSpeak;
    },
    onVoiceChange(callback) {
      listeners.add(callback);
      callback(Boolean(supported && pickJapaneseVoice()));
      return () => listeners.delete(callback);
    },
  };
}
