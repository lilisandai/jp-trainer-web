/**
 * High-Frequency Japanese Adverbs & Onomatopoeia Practical Dojo (v56):
 * Tackles the #1 N4/N3 vocabulary confusion zone for Chinese learners:
 * - "〜っかり / 〜っきり" twins (しっかり・すっかり・うっかり・がっかり・はっきり・びっくり・ぴったり・ゆっくり)
 * - Attitude / call-response adverbs (きっと・ぜひ・たぶん・たしか・せっかく・わざわざ・わざと・やっぱり)
 * - Negative polarity adverbs (なかなか〜ない・めったに〜ない・ぜんぜん〜ない・少しも〜ない)
 * - Reduplicative onomatopoeia (どんどん・だんだん・そろそろ・ぎりぎり・たまたま・わくわく・いらいら)
 */

export const ADVERB_GROUPS = [
  { group: "「〜っかり／〜っきり」八兄弟", pairs: "しっかり(扎实) · すっかり(彻底) · うっかり(一不小心) · がっかり(失望) · はっきり(清楚) · びっくり(吃惊) · ぴったり(恰好) · ゆっくり(慢慢)" },
  { group: "语气呼应副词", pairs: "きっと(必定推测) · ぜひ(务必希望) · たぶん(大概) · たしか(记得好像) · まさか(该不会吧)" },
  { group: "刻意/难得/果然", pairs: "せっかく(好不容易) · わざわざ(特意大老远) · わざと(故意) · やっぱり(果然还是) · やっと(好不容易终于) · ついに(最终)" },
  { group: "必须配否定的副词", pairs: "なかなか〜ない(怎么也…不) · めったに〜ない(极少) · さっぱり〜ない(完全不) · 少しも〜ない(一点也不)" },
  { group: "高频叠词状态副词", pairs: "どんどん(飞快推进) · だんだん(渐渐) · そろそろ(差不多该) · ぎりぎり(勉强卡点) · たまたま(碰巧) · まだまだ(还差得远)" },
  { group: "高频心情/触感拟态词", pairs: "わくわく(期待兴奋) · どきどき(紧张心跳) · いらいら(焦躁) · ぐっすり(熟睡) · ぼろぼろ(破烂) · ぺらぺら(外语流利)" },
];

export const ADVERB_QUIZZES = [
  // --- っかり / っきり 八兄弟 (10) ---
  {
    id: "adv_01", level: "N4", scenario: "忘带手机自责", focus: "〜っかり辨析",
    prompt: "刚才一不小心把伞忘在电车上了。",
    before: "さっき", after: "電車に傘を忘れてしまいました。",
    answer: "うっかり", distractors: ["しっかり", "すっかり", "がっかり"],
    tip: "「うっかり」= 一不留神/疏忽大意；「しっかり」= 扎实/振作；「すっかり」= 彻底完全；「がっかり」= 失望。",
  },
  {
    id: "adv_02", level: "N4", scenario: "考试落榜心情", focus: "〜っかり辨析",
    prompt: "没考上第一志愿，心里非常失望。",
    before: "試験に落ちて、とても", after: "しました。",
    answer: "がっかり", distractors: ["びっくり", "うっかり", "はっきり"],
    tip: "「がっかりする」= 失望泄气；「びっくりする」= 吓一跳/吃惊。",
  },
  {
    id: "adv_03", level: "N4", scenario: "彻底忘光密码", focus: "〜っかり辨析",
    prompt: "太久没登录，把密码彻底忘光了。",
    before: "長い間使わなかったので、パスワードを", after: "忘れました。",
    answer: "すっかり", distractors: ["しっかり", "ぴったり", "ゆっくり"],
    tip: "「すっかり」表示状态「完全、彻底」变成另一个样子（彻底忘了/完全天黑了/完全康复了）。",
  },
  {
    id: "adv_04", level: "N4", scenario: "考前打气提醒", focus: "〜っかり辨析",
    prompt: "明天有重要发表，今晚好好休息吧。",
    before: "明日は大事な発表だから、今夜は", after: "休んでね。",
    answer: "しっかり", distractors: ["すっかり", "うっかり", "がっかり"],
    tip: "「しっかり」表示「踏实、充分、好好地」（しっかり休む・しっかり覚える）。",
  },
  {
    id: "adv_05", level: "N4", scenario: "试穿新鞋合脚", focus: "〜っきり/ったり辨析",
    prompt: "这双鞋的尺码穿起来严丝合缝刚刚好。",
    before: "この靴はサイズが", after: "合っています。",
    answer: "ぴったり", distractors: ["はっきり", "ゆっくり", "びっくり"],
    tip: "「ぴったり」= 尺寸/时间/答案分毫不差地正好合适；「はっきり」= 清晰明确。",
  },
  {
    id: "adv_06", level: "N4", scenario: "电话信号不清", focus: "〜っきり辨析",
    prompt: "信号有点差，听不太清楚您的声音。",
    before: "電波が悪くて、お声が", after: "聞こえません。",
    answer: "はっきり", distractors: ["ぴったり", "すっかり", "うっかり"],
    tip: "「はっきり」表示听得清、看得清、说得明确（はっきり言う・はっきり見える）。",
  },
  {
    id: "adv_07", level: "N4", scenario: "收到惊喜礼物", focus: "〜っきり辨析",
    prompt: "朋友突然出现，把我吓了一大跳。",
    before: "友達が急に現れて、本当に", after: "しました。",
    answer: "びっくり", distractors: ["がっかり", "うっかり", "しっかり"],
    tip: "「びっくりする」= 吃惊、吓一跳。",
  },
  {
    id: "adv_08", level: "N5", scenario: "提醒放慢语速", focus: "〜っくり辨析",
    prompt: "不好意思，请您再说得慢一点。",
    before: "すみません、もう少し", after: "話してください。",
    answer: "ゆっくり", distractors: ["はっきり", "しっかり", "ぐっすり"],
    tip: "「ゆっくり」= 慢慢地、悠闲地；「ぐっすり」= 熟睡地（ぐっすり眠る）。",
  },
  {
    id: "adv_09", level: "N3", scenario: "一觉睡到天亮", focus: "拟态词辨析",
    prompt: "昨晚泡完澡后，睡得特别沉。",
    before: "昨夜はお風呂に入ったあと、", after: "眠れました。",
    answer: "ぐっすり", distractors: ["ゆっくり", "しっかり", "すっきり"],
    tip: "「ぐっすり眠る」是固定搭配，表示酣睡、睡得香甜；「すっきり」表示神清气爽。",
  },
  {
    id: "adv_10", level: "N3", scenario: "整理完书桌神清气爽", focus: "拟态词辨析",
    prompt: "把不要的东西都扔掉后，房间变得清爽利落了。",
    before: "いらない物を捨てたら、部屋が", after: "しました。",
    answer: "すっきり", distractors: ["ぐっすり", "うっかり", "がっかり"],
    tip: "「すっきりする」表示房间整洁清爽、心情畅快或头脑清醒。",
  },
  // --- 语气呼应 & 刻意/难得副词 (14) ---
  {
    id: "adv_11", level: "N4", scenario: "热情邀请朋友来玩", focus: "ぜひ vs きっと",
    prompt: "下次来东京的时候，请务必来我家玩！",
    before: "今度東京に来たら、", after: "うちに遊びに来てください。",
    answer: "ぜひ", distractors: ["きっと", "たぶん", "たしか"],
    tip: "「ぜひ」表达说话人强烈的请求或愿望（配〜てください／〜たい）；「きっと」表客观推测「一定」。",
  },
  {
    id: "adv_12", level: "N4", scenario: "鼓励考前朋友", focus: "きっと vs ぜひ",
    prompt: "你那么努力，明天一定能考过的！",
    before: "あんなに頑張ったんだから、明日は", after: "合格できるよ。",
    answer: "きっと", distractors: ["ぜひ", "せっかく", "わざと"],
    tip: "「きっと」表达强烈确信的推测「肯定、一定」；不能在纯推测句里用「ぜひ」。",
  },
  {
    id: "adv_13", level: "N4", scenario: "回忆同事出身地", focus: "たしか vs たぶん",
    prompt: "我记得林先生好像是大阪人来着。",
    before: "林さんは", after: "大阪の出身だったと思います。",
    answer: "たしか", distractors: ["ぜひ", "わざわざ", "めったに"],
    tip: "「たしか」表示凭模糊记忆确认「我记得好像是……」（常配过去形+と思う）。",
  },
  {
    id: "adv_14", level: "N3", scenario: "好不容易来京都却下雨", focus: "せっかく vs わざわざ",
    prompt: "好不容易来了一趟京都，却下起雨真可惜。",
    before: "", after: "京都まで来たのに、雨で残念です。",
    answer: "せっかく", distractors: ["わざわざ", "わざと", "やっぱり"],
    tip: "「せっかく」= 难得、好不容易（常接「のに」表遗憾，或接「から」表珍惜机会）。",
  },
  {
    id: "adv_15", level: "N3", scenario: "感谢客户专程到访", focus: "わざわざ vs わざと",
    prompt: "非常感谢您大老远特意跑一趟。",
    before: "お忙しいのに、", after: "お越しいただきありがとうございます。",
    answer: "わざわざ", distractors: ["わざと", "せっかく", "たまたま"],
    tip: "「わざわざ」= 特意、专程（褒义/感激）；「わざと」= 故意（多用于恶作剧或负面行为），千万别搞混！",
  },
  {
    id: "adv_16", level: "N3", scenario: "澄清不是故意弄洒水", focus: "わざと vs わざわざ",
    prompt: "对不起，我不是故意把茶洒出来的。",
    before: "すみません、", after: "お茶をこぼしたわけではありません。",
    answer: "わざと", distractors: ["わざわざ", "せっかく", "やっと"],
    tip: "「わざと」= 故意、明知故犯（わざとじゃない = 不是故意的）。",
  },
  {
    id: "adv_17", level: "N4", scenario: "长跑后终于抵达终点", focus: "やっと vs ぜひ",
    prompt: "排了一个小时队，终于买到限定蛋糕了。",
    before: "一時間並んで、", after: "限定のケーキが買えました。",
    answer: "やっと", distractors: ["わざと", "めったに", "まさか"],
    tip: "「やっと」表示费尽周折后「好不容易终于」达成期待的结果。",
  },
  {
    id: "adv_18", level: "N3", scenario: "天气预报果然准了", focus: "やっぱり vs せっかく",
    prompt: "出门带了伞，果然还是下雨了。",
    before: "傘を持ってきてよかった。", after: "雨が降ってきましたね。",
    answer: "やっぱり", distractors: ["せっかく", "わざと", "めったに"],
    tip: "「やっぱり（书面：やはり）」= 果然不出所料、归根结底还是。",
  },
  {
    id: "adv_19", level: "N3", scenario: "难以置信的意外", focus: "まさか呼应",
    prompt: "没想到今天会在这里遇到高中同学！",
    before: "", after: "こんな所で高校の同級生に会うとは思いませんでした。",
    answer: "まさか", distractors: ["ぜひ", "きっと", "たしか"],
    tip: "「まさか」表达「绝没想到、该不会吧」，后常接否定或「〜とは（思わなかった）」。",
  },
  {
    id: "adv_20", level: "N3", scenario: "项目历时三年终竣工", focus: "ついに vs やっと",
    prompt: "经过三年筹备，新地铁线终于开通了。",
    before: "三年の工事を経て、新しい路線が", after: "開通しました。",
    answer: "ついに", distractors: ["わざと", "たしか", "たまたま"],
    tip: "「ついに」偏书面，强调长期演变或等待后「最终、终于」迎来重大结果（好坏结果皆可用）。",
  },
  // --- 否定呼应副词 (6) ---
  {
    id: "adv_21", level: "N4", scenario: "公交车久等不来", focus: "否定呼应副词",
    prompt: "等了二十分钟，公交车怎么也不来。",
    before: "二十分待っていますが、バスが", after: "来ません。",
    answer: "なかなか", distractors: ["どんどん", "だんだん", "ぜひ"],
    tip: "「なかなか〜ない」是超高频搭配，表示「怎么也……不 / 迟迟不……」。",
  },
  {
    id: "adv_22", level: "N3", scenario: "聊冬天降雪频率", focus: "否定呼应副词",
    prompt: "这一带冬天极少下大雪。",
    before: "この辺りでは冬でも大雪は", after: "降りません。",
    answer: "めったに", distractors: ["ずっと", "たいてい", "必ず"],
    tip: "「めったに〜ない」= 极少、几乎不（后面必须配否定）。",
  },
  {
    id: "adv_23", level: "N3", scenario: "完全听不懂专业术语", focus: "否定呼应副词",
    prompt: "专业术语太多，我完全没听懂。",
    before: "専門用語が多くて、内容が", after: "分かりませんでした。",
    answer: "さっぱり", distractors: ["しっかり", "ぴったり", "たっぷり"],
    tip: "「さっぱり〜ない」= 完全不懂/毫无头绪（肯定句中「さっぱりした味」表示清爽口味）。",
  },
  {
    id: "adv_24", level: "N4", scenario: "毫不后悔转行", focus: "否定呼应副词",
    prompt: "虽然很辛苦，但我一点儿也不后悔。",
    before: "大変ですが、", after: "後悔していません。",
    answer: "少しも", distractors: ["少し", "だいぶ", "とても"],
    tip: "「少しも〜ない」= 一点也不、丝毫不（必须带「も」配合否定）。",
  },
  // --- 叠词状态 & 拟态词 (12) ---
  {
    id: "adv_25", level: "N4", scenario: "告别准备回家", focus: "高频叠词副词",
    prompt: "时间不早了，我差不多该告辞了。",
    before: "遅くなりましたので、", after: "失礼いたします。",
    answer: "そろそろ", distractors: ["まだまだ", "どんどん", "たまたま"],
    tip: "「そろそろ」= 差不多快到时间了（そろそろ失礼します = 我差不多该告辞了）。",
  },
  {
    id: "adv_26", level: "N4", scenario: "聊季节气温变化", focus: "だんだん vs どんどん",
    prompt: "进入十月，天气渐渐变凉快了。",
    before: "十月になって、", after: "涼しくなってきましたね。",
    answer: "だんだん", distractors: ["たまたま", "ぎりぎり", "そろそろ"],
    tip: "「だんだん」强调平缓「渐渐、逐渐」变化；「どんどん」强调势头迅猛「接连不断地」。",
  },
  {
    id: "adv_27", level: "N4", scenario: "鼓励大胆提问", focus: "どんどん vs だんだん",
    prompt: "有不明白的地方请尽管接连提问。",
    before: "分からないことがあれば、", after: "質問してください。",
    answer: "どんどん", distractors: ["だんだん", "そろそろ", "まだまだ"],
    tip: "「どんどん」表示毫无顾虑、势头 brisk 地「不断、痛快地做」。",
  },
  {
    id: "adv_28", level: "N3", scenario: "卡点赶上末班车", focus: "高频叠词副词",
    prompt: "一路狂奔，总算勉强卡点赶上了电车。",
    before: "走って、発車時刻に", after: "間に合いました。",
    answer: "ぎりぎり", distractors: ["そろそろ", "たまたま", "だんだん"],
    tip: "「ぎりぎり」= 险险地、卡在底线/临界点（ぎりぎり間に合う = 勉强赶上）。",
  },
  {
    id: "adv_29", level: "N3", scenario: "街头偶遇老同学", focus: "高频叠词副词",
    prompt: "在书店碰巧遇到了大学时代的朋友。",
    before: "本屋で", after: "大学時代の友達に会いました。",
    answer: "たまたま", distractors: ["わざわざ", "わざと", "ぎりぎり"],
    tip: "「たまたま」= 碰巧、偶然（比「偶然」更口语自然）。",
  },
  {
    id: "adv_30", level: "N4", scenario: "谦虚回应夸奖", focus: "高频叠词副词",
    prompt: "哪里哪里，我的日语还差得远呢。",
    before: "いいえ、私の日本語は", after: "です。",
    answer: "まだまだ", distractors: ["そろそろ", "どんどん", "ぎりぎり"],
    tip: "被夸奖日语好时最地道的谦虚回应：「いいえ、まだまだです」（还差得远呢）。",
  },
  {
    id: "adv_31", level: "N3", scenario: "出发去旅行前夜", focus: "心情拟态词",
    prompt: "明天就要去冲绳了，兴奋得睡不着。",
    before: "明日から沖縄旅行なので、", after: "して眠れません。",
    answer: "わくわく", distractors: ["いらいら", "ぼろぼろ", "ぺらぺら"],
    tip: "「わくわくする」= 满怀期待、激动兴奋；「いらいらする」= 焦躁不耐烦。",
  },
  {
    id: "adv_32", level: "N3", scenario: "登台演讲前紧张", focus: "心情拟态词",
    prompt: "上台发表前，紧张得心跳加速。",
    before: "発表の直前は、緊張して胸が", after: "しました。",
    answer: "どきどき", distractors: ["ぐっすり", "ぼろぼろ", "いらいら"],
    tip: "「どきどきする」= 心扑通扑通跳（紧张或心动）。",
  },
  {
    id: "adv_33", level: "N3", scenario: "堵车焦躁心情", focus: "心情拟态词",
    prompt: "堵车一动不动，急得有点烦躁。",
    before: "渋滞で車が動かず、少し", after: "してきました。",
    answer: "いらいら", distractors: ["わくわく", "ぺらぺら", "すっきり"],
    tip: "「いらいらする」= 急躁、心烦意乱。",
  },
  {
    id: "adv_34", level: "N4", scenario: "夸赞外语流利", focus: "高频拟态词",
    prompt: "前辈英语说得非常流利。",
    before: "先輩は英語が", after: "です。",
    answer: "ぺらぺら", distractors: ["ぼろぼろ", "ぎりぎり", "いらいら"],
    tip: "「ぺらぺら」形容外语说得「流利顺畅」；也可形容纸张很薄。",
  },
  {
    id: "adv_35", level: "N3", scenario: "翻旧词典用烂了", focus: "状态拟态词",
    prompt: "这本词典用了五年，封面已经破破烂烂了。",
    before: "五年使った辞書は表紙が", after: "になりました。",
    answer: "ぼろぼろ", distractors: ["ぺらぺら", "すっきり", "ぴったり"],
    tip: "「ぼろぼろ」= 破烂不堪、筋疲力尽。",
  },
  {
    id: "adv_36", level: "N3", scenario: "大赛开幕倒计时", focus: "期待副词",
    prompt: "筹备了半年，明天终于要迎来正式比赛了。",
    before: "半年準備して、明日", after: "本番を迎えます。",
    answer: "いよいよ", distractors: ["たまたま", "めったに", "うっかり"],
    tip: "「いよいよ」= 眼看终于要到来（带有临近重大时刻的紧张与期待感）。",
  },
];

export function buildAdverbReferenceContent({ el, button, speech }) {
  const wrap = el("div", "keigo-ref-wrap");
  wrap.append(el("p", "utility-status", "副词与拟态词决定日语地道程度！把「〜っかり」和否定呼应副词按组对比记忆最不容易混。"));
  const table = el("table", "verb-table keigo-ref-table");
  const tbody = table.createTBody();
  for (const row of ADVERB_GROUPS) {
    const tr = tbody.insertRow();
    const th = el("th", "", row.group);
    th.scope = "row";
    const td = el("td", "jp-text", row.pairs);
    td.lang = "ja";
    tr.append(th, td);
    if (speech) {
      const noteTr = tbody.insertRow();
      const noteTd = el("td", "keigo-ref-note");
      noteTd.colSpan = 2;
      const spk = button("听本组发音", "btn vocab-example-play");
      spk.addEventListener("click", () => {
        const words = row.pairs.replace(/\([^)]*\)/g, "").replace(/〜ない/g, "").split("·").map((s) => s.trim()).filter(Boolean).slice(0, 6).join("、");
        if (words) speech.speak(words, 0.88, { sourceButton: spk });
      });
      noteTd.append(spk);
      noteTr.append(noteTd);
    }
  }
  wrap.append(table);
  return wrap;
}

export function mountAdverb(root, item, { el, button, shuffle, changed, submit }) {
  const options = shuffle([item.answer, ...item.distractors]);
  let selected = null;
  let locked = false;

  const box = el("div", "keigo-stage");
  box.append(el("span", "keigo-dir-badge", "副词与拟态词辨析 · 结合语境与句尾肯定/否定判断"));

  const sent = el("div", "sentence jp-text");
  sent.lang = "ja";
  const blank = el("span", "verb-blank", "＿＿");
  sent.append(item.before, blank, item.after);
  box.append(sent);

  const list = el("div", "listening-choices");
  list.setAttribute("role", "radiogroup");
  list.setAttribute("aria-label", "选择最地道的副词或拟态词");

  const buttons = options.map((opt, idx) => {
    const btn = button("", "btn listening-choice");
    btn.dataset.adverbChoice = opt;
    btn.dataset.keyHint = String(idx + 1);
    btn.setAttribute("aria-pressed", "false");
    const jp = el("span", "jp-text", opt);
    jp.lang = "ja";
    btn.append(el("span", "listening-num", String(idx + 1)), jp);
    btn.addEventListener("click", () => {
      if (locked) return;
      selected = opt;
      blank.textContent = opt;
      paint();
      changed?.();
    });
    return btn;
  });
  list.append(...buttons);
  box.append(list);
  root.replaceChildren(box);

  function paint() {
    for (const btn of buttons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.adverbChoice === selected));
      btn.disabled = locked;
    }
  }

  return {
    ready: () => selected !== null,
    keyboard(event) {
      if (locked || event.altKey || event.ctrlKey || event.metaKey) return;
      if (/^[1-4]$/.test(event.key)) {
        const target = buttons[Number(event.key) - 1];
        if (!target) return;
        selected = target.dataset.adverbChoice;
        blank.textContent = selected;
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
      if (step === 0) return { text: `考点方向：${item.focus}，留意句尾是肯定、否定还是请求/推测。`, more: true };
      return { text: item.tip, more: false };
    },
    check() {
      locked = true;
      const correct = selected === item.answer;
      blank.textContent = item.answer;
      paint();
      for (const btn of buttons) {
        const val = btn.dataset.adverbChoice;
        if (val === item.answer && val === selected) btn.dataset.state = "correct";
        else if (val === selected) btn.dataset.state = "wrong";
        else if (val === item.answer) btn.dataset.state = "expected";
      }
      const fullJp = `${item.before}${item.answer}${item.after}`;
      const details = el("div");
      details.append(
        el("p", "", `地道表达：${fullJp}`),
        el("p", "", item.tip),
      );
      return {
        correct,
        chosen: selected || "",
        expected: item.answer,
        answer: [{ text: fullJp }],
        hint: item.tip,
        tag: "adverb_onomatopoeia",
        detailTitle: "副词与拟态词解析",
        details,
      };
    },
  };
}
