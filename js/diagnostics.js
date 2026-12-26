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
  // --- v46: +16 minimal pairs (total 40) covering all remaining N5-N3 traps ---
  {
    cards: ["n5_desire", "n5_hoshii"],
    title: "〜たい（想做） vs 〜がほしい（想要物品）",
    a: { jp: "新しいパソコンを買いたいです。", zh: "我想买新电脑。（动词ます词干 + たい）" },
    b: { jp: "新しいパソコンがほしいです。", zh: "我想要一台新电脑。（名词 + がほしい）" },
    rule: "想「做某动作」用动词「たい」；想「得到某物品」用名词「がほしい」，不可混接。",
  },
  {
    cards: ["n5_mashou_ka", "n5_masenka"],
    title: "〜ましょうか（主动帮忙/提议） vs 〜ませんか（委婉邀请）",
    a: { jp: "荷物を持ちましょうか。", zh: "我来帮您拿行李吧？（主动提供帮助）" },
    b: { jp: "一緒に昼ご飯を食べませんか。", zh: "要不要一起吃午饭？（礼貌邀请对方）" },
    rule: "主动帮对方做某事用「ましょうか」；给对方留拒绝余地的礼貌邀请用「ませんか」。",
  },
  {
    cards: ["n5_to", "n5_ya_nado"],
    particles: ["と", "や"],
    title: "と（完全列举） vs や〜など（部分举例）",
    a: { jp: "机の上に本とペンがあります。", zh: "桌上有书和笔。（就这两样，完全列举）" },
    b: { jp: "机の上に本やペンなどがあります。", zh: "桌上有书啊笔啊之类的。（暗示还有别的）" },
    rule: "东西全部说全用「と」；只挑一两样代表举例用「や（〜など）」。",
  },
  {
    cards: ["n5_houga_comparison", "n5_ichiban"],
    particles: ["より"],
    title: "二者比较（より〜ほうが） vs 三者以上最高级（一番）",
    a: { jp: "バスより電車のほうが速いです。", zh: "电车比公交车更快。（两者比较）" },
    b: { jp: "季節の中で秋が一番好きです。", zh: "四季之中我最喜欢秋天。（范围最高级）" },
    rule: "两者对比固定「AよりBのほうが…」；三者以上用「〜の中で…が一番…」。",
  },
  {
    cards: ["n5_experience", "n4_koto_ga_aru_sometimes"],
    title: "〜たことがある（曾经体验） vs 〜ことがある（有时会）",
    a: { jp: "北海道へ行ったことがあります。", zh: "我去过北海道。（た形 → 人生经历）" },
    b: { jp: "たまに朝ご飯を食べないことがあります。", zh: "偶尔会有不吃早饭的时候。（辞书形/ない形 → 频率）" },
    rule: "「た形＋ことがある」是曾经做过；「辞书形/ない形＋ことがある」是偶尔会出现某情况。",
  },
  {
    cards: ["n5_kara_reason", "n5_ga_contrast"],
    particles: ["から", "が", "けど"],
    title: "〜から（主观原因） vs 〜が／けど（转折・铺垫）",
    a: { jp: "寒いから、窓を閉めましょう。", zh: "因为冷，咱们关窗吧。（前因后果）" },
    b: { jp: "すみませんが、駅はどちらですか。", zh: "打扰一下，请问车站在哪边？（委婉铺垫）" },
    rule: "「から」带个人判断与命令/建议自然搭配；「が／けど」除转折外常作礼貌开场白。",
  },
  {
    cards: ["n4_passive", "n4_causative", "n4_causative_passive"],
    title: "受身（被） vs 使役（让） vs 使役受身（被迫）",
    a: { jp: "先生に褒められた。／部下に資料を作らせた。", zh: "被老师表扬了（受身） ／ 让下属做资料（使役）" },
    b: { jp: "先輩に長い報告書を書かされた。", zh: "被迫给前辈写了很长的报告（使役受身·不情愿）" },
    rule: "动作执行者被强迫或无奈接受时用「使役受身（させられる／される）」，发出命令者用「に」。",
  },
  {
    cards: ["n4_potential", "n5_ability"],
    title: "可能形（口语自然） vs 〜ことができる（书面万能）",
    a: { jp: "日本語が少し話せます。", zh: "能说一点日语。（可能形，对象常改用 が）" },
    b: { jp: "この図書館で本を借りることができます。", zh: "可以在这家图书馆借书。（规则/允许，对象保 を）" },
    rule: "用可能形时原他动词的「を」多变为「が」；「ことができる」前保持原本的「を」。",
  },
  {
    cards: ["n4_tekara", "n4_atode"],
    title: "〜てから（紧接顺序） vs 〜たあとで（前后两件事）",
    a: { jp: "手を洗ってから食べてください。", zh: "洗完手再吃。（先完成 A 作为 B 的前提）" },
    b: { jp: "映画を見たあとで食事しました。", zh: "看完电影之后去吃饭了。（时间先后两件事）" },
    rule: "「てから」只能接动词且强调先后紧扣；「あとで」还能接「名詞＋のあとで」。",
  },
  {
    cards: ["n4_nagara_parallel", "n4_aida_ni"],
    title: "〜ながら（一人同时） vs 〜間に（趁期间完成）",
    a: { jp: "音楽を聞きながら勉強する。", zh: "一边听音乐一边学习。（同一主语，重点在后项）" },
    b: { jp: "赤ちゃんが寝ている間に片付ける。", zh: "趁宝宝睡着时收拾房间。（另一方持续状态中）" },
    rule: "「ながら」必须是同一人同时做两件事；「間に」允许主语不同，强调趁某段空档做完。",
  },
  {
    cards: ["n4_te_kuru_iku"],
    title: "〜てくる（延续至今/近来） vs 〜ていく（今后继续/远去）",
    a: { jp: "最近、少しずつ暖かくなってきた。", zh: "最近渐渐变暖和起来了。（过去→现在的变化）" },
    b: { jp: "これからも日本語を勉強していく。", zh: "今后也会继续学日语。（现在→未来的持续）" },
    rule: "时间轴上指向「现在」的变化用「てくる」，指向「未来」的发展用「ていく」。",
  },
  {
    cards: ["n4_indefinite_ka_demo", "n4_total_negation"],
    title: "疑问词＋か（某…） vs ＋でも（无论…都） vs ＋も〜ない（全否定）",
    a: { jp: "何か飲みますか。／何でも食べます。", zh: "喝点什么吗（某物） ／ 什么都吃（全肯定）" },
    b: { jp: "今日は何も食べませんでした。", zh: "今天什么也没吃。（全否定必须配ない）" },
    rule: "「か」表不确定某一个，「でも」表无例外全都，「も＋否定」表一个也没有。",
  },
  {
    cards: ["n3_partial_negation", "n3_cannot_afford", "n3_koto_wa_nai"],
    title: "わけではない（并非） vs わけにはいかない（不能） vs ことはない（没必要）",
    a: { jp: "嫌いなわけではない。／途中で諦めるわけにはいかない。", zh: "并不是讨厌（部分否定） ／ 绝不能半途而废（情理不容）" },
    b: { jp: "急ぐことはない、まだ時間はある。", zh: "没必要着急，还有时间。（无需如此）" },
    rule: "「わけではない」委婉否认绝对化；「わけにはいかない」因责任情理不能做；「ことはない」劝不必。",
  },
  {
    cards: ["n3_ppanashi", "n3_darake", "n3_gachi", "n3_gimi"],
    title: "状态后缀四连：っぱなし／だらけ／がち／気味",
    a: { jp: "窓を開けっぱなしにした。／服が泥だらけだ。", zh: "窗开着不管（放任） ／ 衣服满是泥（脏/错遍布）" },
    b: { jp: "冬は風邪をひきがちだ。／今日は少し疲れ気味だ。", zh: "冬天容易感冒（动辄倾向） ／ 今天略微有点累（轻微征兆）" },
    rule: "「っぱなし」忘关忘收；「だらけ」满是负面物；「がち」反复易发生；「気味」此刻略微感觉。",
  },
  {
    cards: ["n3_nitsurete", "n3_nioujite", "n3_nikurabete"],
    title: "につれて（随之变化） vs に応じて（依此调整） vs に比べて（对比）",
    a: { jp: "年を取るにつれて、好みが変わる。", zh: "随着年龄增长，口味也变了。（自然联动）" },
    b: { jp: "予算に応じて計画を変える。／去年より（に比べて）暑い。", zh: "根据预算调整计划（主动匹配） ／ 比去年热（比较）" },
    rule: "「につれて」是单向自然联动变化；「に応じて」是人为根据条件灵活对应不同方案。",
  },
  {
    cards: ["n3_wotooshite", "n3_wochuushinni", "n3_wohajime"],
    title: "を通して（通过/贯穿） vs を中心に（为核心） vs をはじめ（为首）",
    a: { jp: "仕事を通して多くの人と知り合った。", zh: "通过工作结识了很多人。（媒介手段）" },
    b: { jp: "駅を中心に店が多い。／東京をはじめ全国で開催する。", zh: "以车站为中心商铺林立 ／ 以东京为首在全国举办" },
    rule: "「を通して」表媒介或全年贯穿；「を中心に」表核心枢纽；「をはじめ」举最具代表性的首位例子。",
  },
  // --- v59: +8 N2 minimal pairs (total 48) ---
  {
    cards: ["n2_ni_kansuru", "n2_wo_megutte"],
    particles: ["に関して", "をめぐって"],
    title: "に関して（客观关于） vs をめぐって（围绕争议焦点）",
    a: { jp: "新制度に関して詳しく説明します。", zh: "关于新制度做详细说明。（正式中性探讨）" },
    b: { jp: "再開発をめぐって住民が議論している。", zh: "居民们围绕再开发问题展开争论。（多方意见碰撞）" },
    rule: "单纯介绍或汇报主题用「に関して」；多方围绕同一焦点议论、对立或争夺时用「をめぐって」。",
  },
  {
    cards: ["n2_wo_towazu", "n2_ni_kagirazu", "n2_nomi_narazu"],
    particles: ["を問わず", "に限らず", "のみならず"],
    title: "を問わず（不论条件） vs に限らず／のみならず（不仅限于）",
    a: { jp: "年齢を問わず参加できます。", zh: "不论年龄大小都可以参加。（不受条件限制）" },
    b: { jp: "週末に限らず平日も混む。／国内のみならず海外にも届ける。", zh: "不止周末平时也挤 ／ 不仅国内也寄往海外（范围扩大）" },
    rule: "「を問わず」接含范围/对立概念的名词（年龄/天气/昼夜）；「に限らず」与「に限り（仅限）」意思正好相反！",
  },
  {
    cards: ["n2_ni_sotte", "n2_wo_fumaete", "n2_ni_shitagatte"],
    particles: ["に沿って", "を踏まえて", "にしたがって"],
    title: "に沿って（按照方针） vs を踏まえて（立足前提） vs にしたがって（随着/遵照）",
    a: { jp: "計画に沿って作業を進める。／調査結果を踏まえて改善案を出す。", zh: "按计划推进（に沿って） ／ 立足调查结果提对策（を踏まえて）" },
    b: { jp: "時間が経つにしたがって気温が上がる。", zh: "随着时间推移气温升高。（联动变化）" },
    rule: "「に沿って」顺着既定路线走；「を踏まえて」先消化数据或教训再决策；「にしたがって」表联动变化或遵照指示。",
  },
  {
    cards: ["n2_dokoro_ka", "n2_ni_mo_kakawarazu", "n2_kara_to_itte"],
    particles: ["どころか", "にもかかわらず", "からといって"],
    title: "どころか（别说反而） vs にもかかわらず（尽管却） vs からといって（虽说但不能）",
    a: { jp: "休むどころか毎日残業だ。／大雨にもかかわらず大勢来た。", zh: "别说休息反而天天加班 ／ 尽管大雨仍来了很多人" },
    b: { jp: "安いからといって無駄に買わない。", zh: "虽说便宜但也不会乱买。（后必接否定反驳）" },
    rule: "「どころか」表大幅反向落差；「にもかかわらず」表出乎意料的客观转折；「からといって」专门否定片面借口。",
  },
  {
    cards: ["n2_shidai", "n2_ue_de", "n2_ijo_wa"],
    particles: ["次第", "うえで", "以上は"],
    title: "次第（一…就立即） vs たうえで（慎重做完再） vs 以上は（既然就必须）",
    a: { jp: "到着し次第、すぐ連絡します。／確認したうえでサインします。", zh: "一到立刻联系（ます干＋次第） ／ 核实后再签字（た形＋うえで）" },
    b: { jp: "引き受けた以上は最後まで責任を持つ。", zh: "既然接下了，就要负责到底。（决心/责任）" },
    rule: "注意接续差异：「次第」前必须是动词ます词干；「うえで」表先A后B须用た形；「以上は」表达顺接的强烈决心。",
  },
  {
    cards: ["n2_koto_kara", "n2_tsuki"],
    particles: ["ことから", "につき"],
    title: "ことから（由来/推论依据） vs につき（公告正式原因）",
    a: { jp: "道が濡れていることから、夜に雨が降ったようだ。", zh: "从路面湿润来看，夜里似乎下过雨。（判断线索/名称由来）" },
    b: { jp: "設備点検につき、本日休業いたします。", zh: "因设备检修，今日停业。（车站/店铺正式告示）" },
    rule: "「ことから」多解释命名由来或由小见大的推论依据；「につき」几乎专用于书面通知或告示牌说明原因。",
  },
  {
    cards: ["n2_kanenai", "n2_kaneru", "n2_zaru_wo_enai"],
    title: "かねない（弄不好会…） vs かねる（恕难从命） vs ざるを得ない（不得不）",
    a: { jp: "確認を忘れると失敗しかねない。／ご質問にはお答えしかねます。", zh: "忘了确认弄不好会失败（担忧坏后果） ／ 恕难答复（委婉拒绝）" },
    b: { jp: "台風なので計画を変更せざるを得ない。", zh: "因台风不得不变更计划。（客观无奈；する→せざるを得ない）" },
    rule: "N2 最容易看反的一对：「かねない」= 有糟糕风险，「かねる」= 礼貌拒绝难以做到；「する」接ざるを得ない固定为「せざる」。",
  },
  {
    cards: ["n2_ippou_da", "n2_bakari_da", "n2_mono_da", "n2_wake_ga_nai", "n2_ni_souinai"],
    title: "一方だ vs ばかりだ & ものだ／わけがない／に相違ない",
    a: { jp: "技術は進む一方だ。／不安が増えるばかりだ。", zh: "技术不断进步（一方だ·好坏皆可） ／ 不安愈演愈烈（ばかりだ·恶化）" },
    b: { jp: "練習せずに受かるわけがない。／時間が経つのは早いものだ。", zh: "不练绝不可能考过（强烈否定） ／ 时间过得真快啊（感慨/常理）" },
    rule: "「ばかりだ」几乎只用于恶化趋势；「わけがない」斩钉截铁否定可能性；「に相違ない」是「に違いない」的书面正式版。",
  },
];

export function findMinimalPair(mainCards = [], item = null, answer = null) {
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
