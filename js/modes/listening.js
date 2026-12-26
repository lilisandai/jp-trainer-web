/**
 * Listening Comprehension mode ("情景听辨实战"):
 * Plays spoken Japanese audio while hiding text, asks learner to pick the right Chinese meaning
 * among 4 realistic distractors, then reveals full annotated Japanese (with Tap-to-Lookup ruby).
 */

export function mountListening(root, item, { el, button, japanese, changed, speech, submit }) {
  const choices = item.listen_choices || [];
  let selected = null;
  let locked = false;

  const box = el("div", "listening-stage");

  const head = el("div", "listening-head");
  head.append(el("span", "listening-badge", "盲听辨意 · 先听再选"));
  const status = el("small", "listening-status");
  status.setAttribute("role", "status");
  head.append(status);

  const controls = el("div", "listening-controls");
  const playBtn = button("播放原声", "btn btn-primary");
  playBtn.dataset.action = "listen-play";
  const slowBtn = button("慢速 0.72×", "btn");
  slowBtn.dataset.action = "listen-slow";

  const speakSentence = (rate, sourceButton) => {
    if (!speech) return;
    if (speech.speak(item.target_jp, rate, { sourceButton })) {
      status.textContent = rate < 1 ? "正在慢速播报…" : "正在常速播报…";
    } else {
      speech.refresh?.();
      status.textContent = "未检测到本机日语语音，可点「思路提示」查看首块文字辅助。";
    }
  };
  playBtn.addEventListener("click", () => speakSentence(1, playBtn));
  slowBtn.addEventListener("click", () => speakSentence(0.72, slowBtn));
  controls.append(playBtn, slowBtn);

  const reveal = el("div", "listening-reveal pair-compare");
  reveal.hidden = true;

  const list = el("div", "listening-choices");
  list.setAttribute("role", "radiogroup");
  list.setAttribute("aria-label", "选择听到的句子意思");

  const buttons = choices.map((choice, idx) => {
    const btn = button("", "btn listening-choice");
    btn.dataset.listenChoice = choice.zh;
    btn.dataset.keyHint = String(idx + 1);
    btn.setAttribute("aria-pressed", "false");
    btn.append(el("span", "listening-num", String(idx + 1)), el("span", "", choice.zh));
    btn.addEventListener("click", () => {
      if (locked) return;
      selected = choice.zh;
      paint();
      changed?.();
    });
    return btn;
  });
  list.append(...buttons);

  function paint() {
    for (const btn of buttons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.listenChoice === selected));
      btn.disabled = locked;
    }
  }

  function revealTranscript() {
    reveal.replaceChildren();
    reveal.append(el("small", "listening-reveal-label", "原句揭晓（点击带注音汉字可查词）"));
    const sent = el("p", "jp-text listening-reveal-jp");
    sent.lang = "ja";
    if (japanese && item.blocks?.length) {
      for (const blk of item.blocks) sent.append(japanese(blk));
    } else {
      sent.textContent = item.target_jp;
    }
    reveal.append(sent);
    reveal.hidden = false;
  }

  box.append(head, controls, reveal, list);
  root.replaceChildren(box);
  paint();

  if (speech?.hasVoice?.()) {
    setTimeout(() => {
      if (root.isConnected && !locked) speakSentence(1, playBtn);
    }, 120);
  } else {
    status.textContent = "点「播放原声」开始听题（1–4 键可直选）";
  }

  return {
    ready: () => selected !== null,
    keyboard(event) {
      if (locked || event.altKey || event.ctrlKey || event.metaKey) return;
      if (/^[1-4]$/.test(event.key)) {
        const target = buttons[Number(event.key) - 1];
        if (!target) return;
        selected = target.dataset.listenChoice;
        paint();
        changed?.();
        event.preventDefault();
      } else if (event.key === "Enter" && selected !== null) {
        event.preventDefault();
        submit?.();
      }
    },
    hint(step) {
      if (locked) return null;
      if (step === 0) {
        speakSentence(0.72, slowBtn);
        return { text: `情景提示：「${item.scenario || "日常沟通"}」，已为你慢速重播。`, more: true };
      }
      const firstBlock = item.blocks?.[0]?.text || item.target_jp.slice(0, 6);
      return { text: `听觉锚点：句子开头是「${firstBlock}…」。`, more: false };
    },
    check() {
      locked = true;
      const expected = item.target_zh;
      const correct = selected === expected;
      paint();
      for (const btn of buttons) {
        const val = btn.dataset.listenChoice;
        if (val === expected && val === selected) btn.dataset.state = "correct";
        else if (val === selected) btn.dataset.state = "wrong";
        else if (val === expected) btn.dataset.state = "expected";
      }
      revealTranscript();
      const details = el("div");
      details.append(
        el("p", "", `原句：${item.target_jp}`),
        el("p", "", `中文意思：${expected}`),
      );
      return {
        correct,
        chosen: selected || "",
        expected,
        answer: item.blocks?.length ? item.blocks : [{ text: item.target_jp }],
        hint: correct ? "听辨准确！可以再点「朗读」或轻点下方汉字查词巩固。" : `正确意思：${expected}`,
        tag: item.grammar_tags?.[0] || "listening",
        detailTitle: "情景听辨解析",
        details,
      };
    },
  };
}
