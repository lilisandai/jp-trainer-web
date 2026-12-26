/**
 * Pure client-side local audio recorder (MediaRecorder) + optional Japanese speech check
 * (SpeechRecognition) for AB shadowing self-comparison. Zero server uploads.
 */

function normalizeSpeechText(text = "") {
  return String(text)
    .normalize("NFKC")
    .replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[\s。．.、,！!？?「」『』（）()・…]/gu, "");
}

export function speechSimilarity(spoken, expected) {
  const a = normalizeSpeechText(spoken);
  const b = normalizeSpeechText(expected);
  if (!a || !b) return 0;
  if (a === b) return 100;
  // Character-level LCS ratio for natural Japanese kana/kanji overlap scoring
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: n + 1 }, () => 0);
  for (let i = 1; i <= m; i += 1) {
    let prev = 0;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) dp[j] = prev + 1;
      else dp[j] = Math.max(dp[j], dp[j - 1]);
      prev = temp;
    }
  }
  return Math.min(100, Math.round((dp[n] / Math.max(m, n)) * 100));
}

export function createShadowRecorder() {
  const canRecord = Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
  const RecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  let mediaRecorder = null;
  let stream = null;
  let chunks = [];
  let audioUrl = null;
  let audioEl = null;
  let recording = false;
  let recognition = null;

  function releaseAudio() {
    if (audioEl) {
      audioEl.pause();
      audioEl = null;
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      audioUrl = null;
    }
  }

  function releaseStream() {
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
      stream = null;
    }
  }

  function stopPlayback() {
    if (audioEl) {
      audioEl.pause();
      audioEl.currentTime = 0;
    }
  }

  async function startRecording() {
    if (!canRecord) return { ok: false, reason: "当前浏览器不支持麦克风录音。" };
    if (recording) return { ok: true };
    stopPlayback();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks = [];
      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.addEventListener("dataavailable", (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      });
      recording = true;
      mediaRecorder.start();
      return { ok: true };
    } catch {
      releaseStream();
      recording = false;
      return { ok: false, reason: "未获得麦克风权限或当前设备无可用麦克风。" };
    }
  }

  function stopRecording() {
    if (!recording || !mediaRecorder) return Promise.resolve(false);
    return new Promise((resolve) => {
      mediaRecorder.addEventListener("stop", () => {
        recording = false;
        releaseAudio();
        if (chunks.length) {
          const blob = new Blob(chunks, { type: mediaRecorder.mimeType || "audio/webm" });
          audioUrl = URL.createObjectURL(blob);
        }
        releaseStream();
        mediaRecorder = null;
        resolve(Boolean(audioUrl));
      }, { once: true });
      try {
        mediaRecorder.stop();
      } catch {
        recording = false;
        releaseStream();
        mediaRecorder = null;
        resolve(false);
      }
    });
  }

  function playRecording() {
    if (!audioUrl) return Promise.resolve(false);
    stopPlayback();
    return new Promise((resolve) => {
      audioEl = new Audio(audioUrl);
      audioEl.addEventListener("ended", () => resolve(true), { once: true });
      audioEl.addEventListener("error", () => resolve(false), { once: true });
      audioEl.play().catch(() => resolve(false));
    });
  }

  function stopRecognition() {
    if (recognition) {
      try { recognition.abort(); } catch {}
      recognition = null;
    }
  }

  function checkSpeechOnce(expectedText) {
    if (!RecognitionCtor) {
      return Promise.resolve({ ok: false, reason: "当前浏览器暂不支持日语语音识别，可先用「录音 + AB 对比」自查。" });
    }
    stopRecognition();
    return new Promise((resolve) => {
      let settled = false;
      const finish = (payload) => {
        if (settled) return;
        settled = true;
        recognition = null;
        resolve(payload);
      };
      const rec = new RecognitionCtor();
      recognition = rec;
      rec.lang = "ja-JP";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.addEventListener("result", (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || "";
        const score = speechSimilarity(transcript, expectedText);
        finish({ ok: true, transcript, score });
      });
      rec.addEventListener("error", (event) => {
        const reason = event.error === "not-allowed"
          ? "未获得麦克风权限，无法进行语音核对。"
          : event.error === "no-speech"
            ? "未听到清晰声音，请靠近麦克风再读一遍。"
            : "这次语音识别未能完成，请重试或改用录音回放。";
        finish({ ok: false, reason });
      });
      rec.addEventListener("end", () => {
        finish({ ok: false, reason: "未检测到语音输入，请再试一次。" });
      });
      try {
        rec.start();
      } catch {
        finish({ ok: false, reason: "无法启动日语语音识别。" });
      }
    });
  }

  function cleanup() {
    stopRecognition();
    if (recording && mediaRecorder) {
      try { mediaRecorder.stop(); } catch {}
    }
    recording = false;
    releaseStream();
    releaseAudio();
    mediaRecorder = null;
  }

  return {
    canRecord: () => canRecord,
    canRecognize: () => Boolean(RecognitionCtor),
    isRecording: () => recording,
    hasRecording: () => Boolean(audioUrl),
    startRecording,
    stopRecording,
    playRecording,
    stopPlayback,
    clearRecording: releaseAudio,
    checkSpeechOnce,
    stopRecognition,
    cleanup,
  };
}
