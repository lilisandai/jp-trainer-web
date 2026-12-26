/**
 * Golden-5-second post-mistake diagnostic builder:
 * 1. Highlighted connection formula capsule from the matched grammar card.
 * 2. Minimal-pair contrast sentences (1-word difference, opposite meaning) for top 30 N5-N3 traps.
 */

const MINIMAL_PAIRS = [
  {
    cards: ["n5_wa", "n5_ga", "n5_suki_kirai"],
    particles: ["は", "が"],
    title: "は vs が · 话题与主语对立",
    a: { jp: "田中さんは学生です。", zh: "说到田中，他是学生。（定话题）" },
    b: { jp: "田中さんが来ました。", zh: "是田中来了。（点出新主语）" },
    rule: "已知大话题/对比用「は」；新信息、疑问词主语、好き/わかる对象用「が」。",
  },
  {
    cards: ["n5_ni_location", "n5_de_place", "n5_exist_place"],
    particles: ["に", "で"],
    title: "に vs で · 静态存在 vs 动态场所",
    a: { jp: "図書館に本があります。", zh: "图书馆里有书。（静态存在 → に）" },
    b: { jp: "図書館で本を読みます。", zh: "在图书馆看书。（发生动作 → で）" },
    rule: "人在/物在/住在哪里用「に」；在某地吃饭/学习/开会等动作场所用「で」。",
  },
  {
    cards: ["n5_ni_target", "n5_e", "n5_ni_iku"],
    particles: ["に", "へ"],
    title: "に vs へ · 到达落脚点 vs 移动方向",
    a: { jp: "東京に着きました。", zh: "到达东京了。（到达/接触点 → 只能用 に）" },
    b: { jp: "東京へ行きます。", zh: "朝东京去。（强调方向感 → へ／に 皆可）" },
    rule: "「着く／乗る／入る／会う」等明确落脚点必须用「に」；「へ」只表朝向。",
  },
  {
    cards: ["n5_de_means", "n5_de_reason_scope"],
    particles: ["で", "を"],
    title: "で（手段/原因/范围）",
    a: { jp: "電車で会社へ行きます。", zh: "乘电车去公司。（交通工具手段 → で）" },
    b: { jp: "風邪で会社を休みました。", zh: "因感冒向公司请假。（自然原因 → で）" },
    rule: "工具、语言、材料、自然原因与限定人数/时间范围统统用「で」。",
  },
  {
    cards: ["n5_kara", "n5_made", "n5_kara_made", "n4_madeni", "n3_madeni"],
    particles: ["まで", "までに"],
    title: "まで vs までに · 持续终点 vs 截止底线",
    a: { jp: "５時まで働きます。", zh: "一直工作到 5 点。（动作持续 → まで）" },
    b: { jp: "５時までに提出します。", zh: "在 5 点前交完。（截止期限 → までに）" },
    rule: "动作一直延续到某时用「まで」；在此之前完成一次性动作必须用「までに」。",
  },
  {
    cards: ["n5_goro_gurai"],
    particles: ["ごろ", "ぐらい", "くらい"],
    title: "ごろ vs ぐらい · 大概时刻 vs 大约时长数量",
    a: { jp: "７時ごろ起きます。", zh: "7 点左右起床。（时刻点 → ごろ）" },
    b: { jp: "７時間ぐらい寝ます。", zh: "睡 7 小时左右。（时长/数量 → ぐらい）" },
    rule: "「ごろ」只接具体时间点；「ぐらい／くらい」接时长、次数、人数等数量。",
  },
  {
    cards: ["n5_wo"],
    particles: ["を", "で", "に"],
    title: "を · 直接宾语 vs 经过／离开空间",
    a: { jp: "公園を散歩します。", zh: "在公园里穿行散步。（移动经过 → を）" },
    b: { jp: "朝７時に家を出ます。", zh: "早上 7 点离开家。（离开起点 → を）" },
    rule: "「歩く／渡る／出る／降りる」等移动穿越或离开某空间时用「を」，不用「で」。",
  },
  {
    cards: ["n5_trans_intrans", "n5_teiru", "n4_tearu"],
    title: "自动词「が＋ている」 vs 他动词「を＋てある」",
    a: { jp: "ドアが開いています。", zh: "门开着。（客观状态，不提谁开的）" },
    b: { jp: "ドアが開けてあります。", zh: "门特意提前开着。（人为有目的留着）" },
    rule: "自然/客观状态用「が＋自动词ている」；人为提前做好并保持用「他动词てある」。",
  },
  {
    cards: ["n5_temoii", "n5_prohibition", "n5_not_necessary", "n5_obligation"],
    title: "许可・禁止・不必・必须 四连对比",
    a: { jp: "ここに座ってもいい／座ってはいけない。", zh: "可以坐 ／ 不可以坐。" },
    b: { jp: "行かなくてもいい／行かなければならない。", zh: "不必去 ／ 必须去。" },
    rule: "「なくてもいい」是“不需要（不强制）”，切勿与「てはいけない（禁止）」混用。",
  },
  {
    cards: ["n4_to_condition", "n4_ba", "n4_tara", "n4_nara"],
    title: "四大条件句（と／ば／たら／なら）速辨",
    a: { jp: "春になると花が咲く。／安ければ買う。", zh: "一到春天花就开（必然と）／便宜就买（条件ば）" },
    b: { jp: "着いたら電話して。／日本へ行くなら京都がいい。", zh: "到了就打电话（先后たら）／要去日本的话推荐京都（承接なら）" },
    rule: "「と」后不能接意志/请求；「たら」最万能可表先后；「なら」承接对方话题提建议。",
  },
  {
    cards: ["n4_appearance_souda", "n4_hearsay_souda", "n4_inference_youda", "n4_inference_rashii"],
    title: "そうだ（样态/传闻） vs ようだ vs らしい",
    a: { jp: "雨が降りそうだ。（词干＋そうだ）", zh: "看天色快下雨了。（亲眼直观样态）" },
    b: { jp: "雨が降るそうだ。（普通形＋そうだ）", zh: "听说会下雨。（他人消息传闻）" },
    rule: "接法决定意思！ます词干+そうだ=看起来像要…；普通形+そうだ=听说。",
  },
  {
    cards: ["n4_teageru", "n4_tekureru", "n4_temorau", "n4_te_hoshii"],
    title: "授受方向：あげる／くれる／もらう",
    a: { jp: "友達に本を貸してあげた。", zh: "我把书借给朋友了。（我 → 别人）" },
    b: { jp: "友達が本を貸してくれた。／友達に借りてもらった。", zh: "朋友借给我了（别人 → 我，主语是朋友）／我请人借了（我为主语）" },
    rule: "别人为「我」做必须用「くれる」（不能用あげる）；以「我」为主语表受惠用「てもらう」。",
  },
  {
    cards: ["n4_dake_shika", "n4_hodo"],
    particles: ["だけ", "しか", "ほど"],
    title: "だけ vs しか〜ない · 中性限定 vs 嫌少否定",
    a: { jp: "水だけ飲みました。", zh: "只喝了水。（中性事实，后接肯定）" },
    b: { jp: "水しか飲みませんでした。", zh: "只喝了水而已。（嫌少遗憾，必须配否定）" },
    rule: "「しか」后面句尾必须是否定形；「だけ」后面肯定否定皆可。",
  },
  {
    cards: ["n4_decision_kotonisuru", "n4_rule_kotoninaru", "n4_younisuru", "n4_youni_naru", "n4_naku_naru"],
    title: "ことにする／ことになる vs ようにする／ようになる",
    a: { jp: "毎日走ることにした。／来月転勤することになった。", zh: "自己决定每天跑 ／ 上级定下下月调职" },
    b: { jp: "早く寝るようにしている。／日本語が話せるようになった。", zh: "平时努力早睡 ／ 变得会说日语了（能力变化）" },
    rule: "「こと」管具体决定/规定；「よう」管长期习惯努力（する）与能力状态变化（なる）。",
  },
  {
    cards: ["n4_naide", "n4_zuni", "n4_mama"],
    title: "ないで／ずに vs まま",
    a: { jp: "傘を持たないで（持たずに）出かけた。", zh: "没带伞就出门了。（不伴随某动作）" },
    b: { jp: "電気をつけたまま寝てしまった。", zh: "开着灯就睡着了。（原状态维持不变）" },
    rule: "「ずに」是「ないで」的书面简练版（する→せずに）；「まま」强调保持原状没恢复。",
  },
  {
    cards: ["n4_node", "n4_noni", "n4_temo", "n5_kara_reason"],
    particles: ["ので", "のに", "ても", "から"],
    title: "ので（客观原因） vs のに（意外遗憾转折）",
    a: { jp: "雨なので、試合は中止です。", zh: "因为下雨，比赛取消。（顺理成章）" },
    b: { jp: "雨なのに、試合を続けています。", zh: "明明下雨，却还在比赛。（违背常理/不满）" },
    rule: "な形容词和名词接「ので／のに」前必须加「な」（雨なので／雨なのに）。",
  },
  {
    cards: ["n3_tameni", "n3_youni"],
    title: "ために vs ように · 可控目的 vs 不可控目的",
    a: { jp: "車を買うために貯金している。", zh: "为了买车在存钱。（意志可控动词 → ために）" },
    b: { jp: "忘れないようにメモする。", zh: "为了不忘做笔记。（否定/可能/无意志 → ように）" },
    rule: "前后同一主语且前接可控意志动词用「ために」；前接可能形、ない形、自动词用「ように」。",
  },
  {
    cards: ["n3_okagede", "n3_seide"],
    title: "おかげで vs せいで · 褒义归功 vs 贬义归咎",
    a: { jp: "先生のおかげで合格できました。", zh: "多亏老师，我考上了。（好结果）" },
    b: { jp: "寝坊したせいで遅刻しました。", zh: "都怪睡过头，我迟到了。（坏结果）" },
    rule: "好结果归功于「おかげで」，坏结果埋怨给「せいで」；名词后都要加「の」。",
  },
  {
    cards: ["n3_nitsuite", "n3_nitaishite", "n3_nitotte", "n3_niyotte", "n3_toshite"],
    particles: ["について", "に対して", "にとって", "によって", "として"],
    title: "N3 五大复合介词一表分清",
    a: { jp: "環境について話す。／客に対して丁寧に話す。", zh: "谈论「关于」环境 ／「针对」客人礼貌说话" },
    b: { jp: "私にとって大切だ。／人によって違う。／代表として参加する。", zh: "「对」我而言 ／「因」人而异 ／「作为」代表" },
    rule: "について=主题内容；に対して=对象/对比；にとって=评价立场；によって=依据/差异；として=身份资格。",
  },
  {
    cards: ["n3_teoku", "n3_teshimau", "n3_temiru", "n3_kake"],
    title: "ておく／てしまう／てみる／かける 补助动词",
    a: { jp: "資料を読んでおく。／資料を読んでみる。", zh: "提前读好资料（准备） ／ 试着读读资料（尝试）" },
    b: { jp: "財布を忘れてしまった。／本を読みかけた。", zh: "不小心忘带钱包（遗憾/彻底） ／ 书刚看了一半（未完）" },
    rule: "「ておく」提前备好，「てしまう」彻底完成或糟糕搞砸，「てみる」试一试。",
  },
  {
    cards: ["n3_monono", "n3_warini", "n3_kuseni", "n3_nagara_contrast", "n3_to_ittemo"],
    title: "N3 五大转折让步语感边界",
    a: { jp: "安いわりに美味しい。／知っているくせに教えてくれない。", zh: "相比价格算好吃（わりに） ／ 明明知道却不教（くせに·责备）" },
    b: { jp: "申し込んだものの、行けなくなった。", zh: "虽说报了名，但去不了了（ものの·书面客观）" },
    rule: "「わりに」拿基准比出意外；「くせに」带明显责备抱怨（不对尊长用）；「ものの」偏书面中性。",
  },
  {
    cards: ["n3_uchini", "n3_bakari", "n3_tabini", "n3_totanni", "n3_tokoroni"],
    title: "时间节点：うちに／ばかり／たびに／とたんに",
    a: { jp: "温かいうちに食べて。／さっき食べたばかりだ。", zh: "趁热吃（状态未变前） ／ 刚才刚吃完（刚结束）" },
    b: { jp: "窓を開けたとたんに風が入った。／会うたびに元気になる。", zh: "刚一开窗瞬间进风（瞬间） ／ 每次见面都开心（每逢）" },
    rule: "「とたんに」强调一瞬间且后接意外非意志变化；「うちに」强调趁状态没变抓紧做。",
  },
  {
    cards: ["n3_hazu", "n3_wakeda", "n3_beki", "n3_koto_da", "n3_shika_nai", "n3_nichigainai"],
    title: "推量与劝告：はず／わけだ／べき／しかない",
    a: { jp: "もう着くはずだ。／なるほど、安いわけだ。", zh: "按理早该到了（逻辑推测） ／ 难怪这么便宜（恍然大悟）" },
    b: { jp: "約束は守るべきだ。／やるしかない。", zh: "道义上应当守约（べき） ／ 别无选择只好做（しかない）" },
    rule: "「はず」是客观推算“理应”；「わけだ」是懂了原因“怪不得”；「べき」是社会责任“应当”。",
  },
  {
    cards: ["n3_chuu_juu", "n3_muke_muki", "n3_kagiri", "n3_nikagiri"],
    title: "中（ちゅう/じゅう）与 向け／向き",
    a: { jp: "会議中（ちゅう）だ。／一日中（じゅう）雨だった。", zh: "正在开会中 ／ 整整下了一天雨" },
    b: { jp: "子ども向けの本。／初心者向きの問題。", zh: "专门面向儿童编写的书 ／ 适合初学者的题" },
    rule: "「ちゅう」表正在进行中，「じゅう」表整个时间/空间范围；「向け」刻意针对，「向き」客观适合。",
  },
];

function findMinimalPair(mainCards = [], item = null, answer = null) {
  const cardIds = new Set(mainCards.map((c) => c.id));
  for (const pair of MINIMAL_PAIRS) {
    if (pair.cards?.some((id) => cardIds.has(id))) return pair;
  }
  const slotAnswers = new Set((item?.particle_slots || []).map((s) => s.answer));
  const chosenParts = String(answer?.chosen || "").split(/\s*\/\s*/).filter(Boolean);
  for (const pair of MINIMAL_PAIRS) {
    if (!pair.particles) continue;
    const hitExpected = pair.particles.some((p) => slotAnswers.has(p));
    const hitChosen = pair.particles.some((p) => chosenParts.includes(p));
    if (hitExpected && (hitChosen || pair.particles.length <= 2)) return pair;
  }
  return null;
}

export function buildWrongDiagnostic({ el, mainCards = [], item = null, answer = null, speakButton = null }) {
  const primaryCard = mainCards[0] || null;
  const pair = findMinimalPair(mainCards, item, answer);
  if (!primaryCard?.connection && !pair) return null;

  const box = el("div", "diagnostic-box");
  if (primaryCard?.connection) {
    const formula = el("div", "diagnostic-formula");
    formula.append(
      el("span", "diagnostic-tag", "接续公式"),
      el("strong", "jp-text", primaryCard.title),
      el("span", "diagnostic-eq", primaryCard.connection),
    );
    box.append(formula);
  }
  if (pair) {
    const contrast = el("div", "diagnostic-contrast");
    contrast.append(el("p", "diagnostic-contrast-title", `最小对立对比 · ${pair.title}`));
    const grid = el("div", "diagnostic-pairs");
    for (const side of [pair.a, pair.b]) {
      const card = el("div", "diagnostic-pair-card");
      const jpRow = el("div", "speech-row");
      const jp = el("span", "jp-text diagnostic-pair-jp", side.jp);
      jp.lang = "ja";
      jpRow.append(jp);
      if (speakButton) jpRow.append(speakButton(() => side.jp, `朗读例句：${side.jp}`, 1));
      card.append(jpRow, el("small", "diagnostic-pair-zh", side.zh));
      grid.append(card);
    }
    contrast.append(grid, el("p", "diagnostic-rule", pair.rule));
    box.append(contrast);
  }
  return box;
}
