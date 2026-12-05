const PREFERRED_VOICE_RE = /nanami|keita|natural|neural|google|kyoko|o-ren|haruka|ayumi|ichiro/i;

function pickJapaneseVoice() {
  const voices = window.speechSynthesis?.getVoices() || [];
  const japanese = voices.filter((voice) => /^ja(?:-|_|$)/i.test(voice.lang));
  if (!japanese.length) return null;
  const offline = navigator.onLine === false;
  const local = japanese.filter((voice) => voice.localService);
  const pool = offline && local.length ? local : japanese;
  return pool.find((voice) => PREFERRED_VOICE_RE.test(voice.name || ""))
    || local[0]
    || pool[0];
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
        ? "暂未检测到日语语音。Windows 可在「设置 → 时间和语言 → 语音」添加日语，或联网使用 Edge/Chrome 日语语音。"
        : "当前浏览器无法朗读，练习仍可正常进行。";
    }
    return voice;
  }

  function speak(text, rate = 1) {
    const voice = refresh();
    if (!voice || !text) return false;
    synth.cancel();
    const current = new SpeechSynthesisUtterance(text);
    current.lang = "ja-JP";
    current.voice = voice;
    current.rate = rate;
    current.addEventListener("error", (event) => {
      if (utterance === current && event.error !== "canceled" && event.error !== "interrupted") {
        status.textContent = "这次未能朗读，请先点「试音」检查日语语音。";
      }
    });
    utterance = current;
    synth.speak(current);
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
