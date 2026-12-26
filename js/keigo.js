/**
 * Keigo Practical Dojo (v50):
 * 1. 14 essential special & productive Keigo reference pairs (Plain / Honorific / Humble) with audio.
 * 2. 36 authentic workplace, shop, interview, email, and phone Keigo scenario traps.
 * 3. Interactive mountKeigo() exercise mode (1-4 shortcuts, subject-direction hint, post-answer breakdown).
 */

export const KEIGO_PAIRS = [
  { plain: "行く・来る", reading: "いく・くる", honorific: "いらっしゃる・おいでになる", humble: "参る（まいる）・伺う（うかがう）", note: "去/来：客户来用 いらっしゃる；我去客户处用 伺う，一般谦称用 参る。" },
  { plain: "いる", reading: "いる", honorific: "いらっしゃる", humble: "おる", note: "在：尊长在用 いらっしゃる；自己或我方人员在用 おる（おります）。" },
  { plain: "言う", reading: "いう", honorific: "おっしゃる", humble: "申す（もうす）・申し上げる", note: "说：对方说用 おっしゃる；我说/我叫…用 申す（对尊长直接汇报用 申し上げる）。" },
  { plain: "食べる・飲む", reading: "たべる・のむ", honorific: "召し上がる（めしあがる）", humble: "いただく", note: "吃/喝：请客人吃喝用 召し上がる；自己吃喝用 いただく。" },
  { plain: "見る", reading: "みる", honorific: "ご覧になる（ごらんになる）", humble: "拝見する（はいけんする）", note: "看：请对方看用 ご覧になる；我看对方资料用 拝見する。" },
  { plain: "する", reading: "する", honorific: "なさる", humble: "いたす", note: "做：对方做用 なさる；我来做用 いたす（いたします）。" },
  { plain: "知っている", reading: "しっている", honorific: "ご存じだ（ごぞんじだ）", humble: "存じております（ぞんじております）", note: "知道：问对方知不知道用 ご存じですか；我知道用 存じております。" },
  { plain: "聞く・尋ねる", reading: "きく・たずねる", honorific: "お聞きになる", humble: "伺う（うかがう）・拝聴する", note: "听/请教：向对方打听/请教一律用 伺う（うかがう）。" },
  { plain: "会う", reading: "あう", honorific: "お会いになる", humble: "お目にかかる（おめにかかる）", note: "见面：我去拜见尊长/客户用 お目にかかる。" },
  { plain: "くれる", reading: "くれる", honorific: "くださる", humble: "—（对方给我）", note: "对方给我/为我做：用 くださる（ご連絡くださりありがとうございます）。" },
  { plain: "もらう", reading: "もらう", honorific: "—（我方受惠）", humble: "いただく・頂戴する", note: "我收到/请对方为我做：用 いただく（ご確認いただけますか）。" },
  { plain: "あげる", reading: "あげる", honorific: "—（我方给予）", humble: "差し上げる（さしあげる）", note: "我送给尊长/客户：用 差し上げる。" },
  { plain: "待つ", reading: "まつ", honorific: "お待ちになる", humble: "お待ちする・お待ち申し上げる", note: "等：请您稍等用 お待ちください；我恭候您用 お待ちしております。" },
  { plain: "送る・渡す", reading: "おくる・わたす", honorific: "お送りになる", humble: "お送りする・お渡しする", note: "寄送/转交：规则型自谦「お＋ます词干＋する」（お送りいたします）。" },
];

export const KEIGO_QUIZZES = [
  // --- 职场汇报与日常沟通 (12) ---
  {
    id: "keigo_01", level: "N4", scenario: "向部长汇报行程", direction: "主语是「自己（我方）」→ 必须用自谦语",
    prompt: "（向部长汇报）明天下午三点我去客户公司拜访。",
    before: "明日の午後三時に、取引先へ", after: "。",
    answer: "伺います", distractors: ["いらっしゃいます", "おっしゃいます", "なさいます"],
    tip: "动作发出者是「我」，去对方公司拜访要用自谦语「伺う（伺います）」，绝不能对自己用尊敬语「いらっしゃる」。",
  },
  {
    id: "keigo_02", level: "N4", scenario: "询问部长是否在场", direction: "主语是「部长（尊长）」→ 必须用尊敬语",
    prompt: "（问前台）请问田中部长现在在会议室吗？",
    before: "田中部長は今、会議室に", after: "か。",
    answer: "いらっしゃいます", distractors: ["おります", "まいります", "いたします"],
    tip: "主语是「田中部长」，表示尊长「在某处」必须用尊敬语「いらっしゃる（いらっしゃいます）」。",
  },
  {
    id: "keigo_03", level: "N4", scenario: "接听外部客户电话", direction: "主语是「社内同事（我方）」→ 对外用自谦语",
    prompt: "（对外来客户说）抱歉，田中现在正好外出了。",
    before: "申し訳ございません。田中はただいま席を外して", after: "。",
    answer: "おります", distractors: ["いらっしゃいます", "なさいます", "くださいます"],
    tip: "对公司外部客户提到自己上司/同事时，要把社内人员归为「我方（内）」，用自谦语「おります」，不能用尊敬语！",
  },
  {
    id: "keigo_04", level: "N4", scenario: "自我介绍姓名", direction: "主语是「自己」→ 自谦语「申す」",
    prompt: "（初次见客户）初次见面，我姓林，请多关照。",
    before: "初めまして、林と", after: "。よろしくお願いいたします。",
    answer: "申します", distractors: ["おっしゃいます", "伺います", "拝見します"],
    tip: "礼貌报出自己姓名固定用自谦语「〜と申します」，不能把尊敬语「おっしゃいます」用在自己身上。",
  },
  {
    id: "keigo_05", level: "N4", scenario: "确认上司说过的话", direction: "主语是「部长（尊长）」→ 尊敬语「おっしゃる」",
    prompt: "（向同事确认）刚才部长说的是几点开会来着？",
    before: "さっき部長は何時から会議だと", after: "ましたか。",
    answer: "おっしゃい", distractors: ["申し", "いたし", "参り"],
    tip: "「部长说」主语是尊长，必须用「言う」的尊敬语「おっしゃる → おっしゃいましたか」。",
  },
  {
    id: "keigo_06", level: "N4", scenario: "查看客户发来的文件", direction: "主语是「自己」→ 自谦语「拝見する」",
    prompt: "（回复邮件）您发来的报价单我已经拜读过了。",
    before: "お送りいただいた見積書を、先ほど", after: "。",
    answer: "拝見いたしました", distractors: ["ご覧になりました", "召し上がりました", "おっしゃいました"],
    tip: "我看尊长/客户的资料要用自谦语「拝見する（拝見いたしました）」；「ご覧になる」是对方看。",
  },
  {
    id: "keigo_07", level: "N4", scenario: "请客户审阅资料", direction: "主语是「客户（尊长）」→ 尊敬语「ご覧になる」",
    prompt: "（发邮件）附件是最新方案，请您过目。",
    before: "最新の企画書を添付しましたので、", after: "。",
    answer: "ご覧ください", distractors: ["拝見してください", "お見になってください", "見ていたします"],
    tip: "请对方「看」固定用尊敬语「ご覧ください」；切忌说成「拝見してください」（把自谦语用给对方）。",
  },
  {
    id: "keigo_08", level: "N4", scenario: "主动承担任务", direction: "主语是「自己」→ 自谦语「いたす」",
    prompt: "（会议上表态）这份汇总工作由我来做吧。",
    before: "その集計作業は、私が", after: "。",
    answer: "いたします", distractors: ["なさいます", "くださいます", "いらっしゃいます"],
    tip: "自己主动「做」用「する」的自谦语「いたします」；「なさいます」只能用于对方做。",
  },
  {
    id: "keigo_09", level: "N4", scenario: "询问客户是否知晓", direction: "主语是「客户」→ 尊敬语「ご存じ」",
    prompt: "（接待新客户）请问您知道我们新推出的服务吗？",
    before: "当社の新しいサービスを", after: "か。",
    answer: "ご存じです", distractors: ["存じております", "ご存じになります", "お知りします"],
    tip: "问尊长「知道吗」用「ご存じですか」；「存じております」只能用来回答「我知道」。",
  },
  {
    id: "keigo_10", level: "N4", scenario: "回应上司确认", direction: "主语是「自己」→ 自谦语「存じております」",
    prompt: "（回答部长）是的，关于那件事的经过我已经知道了。",
    before: "はい、その件の経緯については", after: "。",
    answer: "存じております", distractors: ["ご存じです", "お知りになります", "召し上がっております"],
    tip: "表达自己「知情/知道」用自谦语「存じております」。",
  },
  {
    id: "keigo_11", level: "N4", scenario: "提前感谢对方联系", direction: "主语是「对方（为我做）」→ 尊敬语「くださる」",
    prompt: "（邮件开头）非常感谢您百忙之中给我联系。",
    before: "お忙しい中、ご連絡", after: "ありがとうございます。",
    answer: "くださり", distractors: ["いただき", "申し上げ", "まいり"],
    tip: "主语是「对方给我联系」，「くれる」的尊敬语是「くださる（くださり／くださって）」。",
  },
  {
    id: "keigo_12", level: "N4", scenario: "请求对方确认", direction: "主语是「我（承蒙对方确认）」→ 自谦语「いただく」",
    prompt: "（邮件结尾）烦请您在本周五之前确认一下可以吗？",
    before: "今週金曜日までにご確認", after: "でしょうか。",
    answer: "いただけます", distractors: ["くださいます", "なさいます", "参ります"],
    tip: "最常用职场礼貌请求句型：「ご確認いただけますでしょうか」（我可以得到您的确认吗）。",
  },
  // --- 旅游、点餐、购物与酒店前台 (12) ---
  {
    id: "keigo_13", level: "N4", scenario: "咖啡店点单收银", direction: "店员问顾客「吃/喝」→ 尊敬语「召し上がる」",
    prompt: "（店员问客人）请问是在店里享用，还是打包带走？",
    before: "店内で", after: "か、お持ち帰りですか。",
    answer: "お召し上がりになります", distractors: ["いただきます", "まいります", "拝見します"],
    tip: "日本咖啡店/快餐店高频第一句：「店内でお召し上がりですか／お召し上がりになりますか」（吃喝的尊敬语）。",
  },
  {
    id: "keigo_14", level: "N4", scenario: "客人接过招待茶点", direction: "客人自己吃/喝 → 自谦语「いただく」",
    prompt: "（去客户公司做客，接过茶水）谢谢，那我就不客气喝了。",
    before: "ありがとうございます。ありがたく", after: "。",
    answer: "いただきます", distractors: ["召し上がります", "くださいます", "なさいます"],
    tip: "自己喝别人端来的茶水用自谦语「いただきます」，切忌对自己说「召し上がります」。",
  },
  {
    id: "keigo_15", level: "N4", scenario: "酒店前台引导客人", direction: "引导尊贵的客人「请进/请往这边走」",
    prompt: "（酒店前台）电梯在这边，请往这边走。",
    before: "エレベーターはこちらでございます。どうぞこちらへ", after: "。",
    answer: "お進みください", distractors: ["参ってください", "伺ってください", "いたしてください"],
    tip: "规则型尊敬请求：「お＋ます词干＋ください」（お進みください / お掛けください）。",
  },
  {
    id: "keigo_16", level: "N4", scenario: "餐厅服务员迎客", direction: "询问客人的「人数与预约」→ 尊敬语",
    prompt: "（餐厅服务员）欢迎光临，请问您几位？有预约吗？",
    before: "いらっしゃいませ。ご予約は", after: "か。",
    answer: "なさっています", distractors: ["いたしています", "参っています", "申しています"],
    tip: "询问客人「是否做了预约」，「する」的尊敬语是「なさる（なさっていますか）」。",
  },
  {
    id: "keigo_17", level: "N4", scenario: "百货商场试衣", direction: "店员请客人看新款式 → 尊敬语「ご覧になる」",
    prompt: "（店员推荐）这边还有其他颜色，请随意看看。",
    before: "ほかのお色もございますので、どうぞ", after: "。",
    answer: "ご覧ください", distractors: ["拝見ください", "お聞きください", "差し上げてください"],
    tip: "「どうぞご覧ください」是商场/展厅请客人浏览的标准尊敬语。",
  },
  {
    id: "keigo_18", level: "N4", scenario: "店员请客人稍候", direction: "请求客人「稍等片刻」→ 尊敬语",
    prompt: "（收银台）马上为您去查库存，请您稍等一下。",
    before: "ただいま在庫を確認してまいりますので、少々", after: "。",
    answer: "お待ちください", distractors: ["お待ちいたします", "お待ち申します", "お待ちおります"],
    tip: "请客人等是「お待ちください」；如果是「我等您」才说「お待ちしております」。",
  },
  {
    id: "keigo_19", level: "N4", scenario: "客服恭候客人光临", direction: "我方「等待客人」→ 自谦语「お待ちしております」",
    prompt: "（酒店邮件结尾）全体员工衷心恭候您的再次光临。",
    before: "またのご利用を心より", after: "。",
    answer: "お待ちしております", distractors: ["お待ちになっております", "お待ちくださいます", "お待ちなさいます"],
    tip: "主语是「酒店员工（我方）在等」，必须用自谦语「お＋ます词干＋しております → お待ちしております」。",
  },
  {
    id: "keigo_20", level: "N4", scenario: "向陌生前辈打听路线", direction: "主语是「我（向对方请教）」→ 自谦语「伺う」",
    prompt: "（在大楼里问工作人员）打扰一下，我想向您请教一件事。",
    before: "恐れ入りますが、少し", after: "てもよろしいでしょうか。",
    answer: "伺っ", distractors: ["お聞きになっ", "おっしゃっ", "ご覧になっ"],
    tip: "「向尊长/工作人员打听」用自谦语「伺う（伺ってもよろしいでしょうか）」极其地道得体。",
  },
  {
    id: "keigo_21", level: "N4", scenario: "请客人就座", direction: "让客人坐下 → 尊敬语「お掛けください」",
    prompt: "（接待室）请先坐在这边的沙发上稍等。",
    before: "どうぞこちらのソファに", after: "。",
    answer: "お掛けください", distractors: ["お座りいたします", "お掛けいたします", "座ってまいります"],
    tip: "请尊长/客人入座用「お掛けください」（比「座ってください」礼貌得多）。",
  },
  {
    id: "keigo_22", level: "N4", scenario: "确认客人名字写法", direction: "询问客人的名字 → 尊敬语「お名前」",
    prompt: "（前台登记）冒昧请问，您贵姓大名？",
    before: "恐れ入りますが、", after: "を伺ってもよろしいでしょうか。",
    answer: "お名前", distractors: ["ご名前", "私の名前", "お申し"],
    tip: "和语词「名前」接美化/尊敬前缀用「お」（お名前），不接「ご」。",
  },
  {
    id: "keigo_23", level: "N4", scenario: "店员递还找零与小票", direction: "我方递给客人 → 自谦语「お返しいたします」",
    prompt: "（收银台）找您三百日元和小票，请收好。",
    before: "三百円の", after: "でございます。",
    answer: "お返し", distractors: ["ご返し", "お戻り", "召し上がり"],
    tip: "「お返し」表示找零，收银台常说「三百円のお返しでございます」。",
  },
  {
    id: "keigo_24", level: "N4", scenario: "店员解释去拿货回来", direction: "我方去而复返 → 自谦语「まいります」",
    prompt: "（餐厅服务员）我这就去把菜单拿过来。",
    before: "ただいまメニューを持って", after: "。",
    answer: "まいります", distractors: ["いらっしゃいます", "なさいます", "くださいます"],
    tip: "「持ってきます」的自谦表达是「持ってまいります」（我拿来），服务业和职场天天用。",
  },
  // --- 面试、商务邮件与进阶敬语避坑 (12) ---
  {
    id: "keigo_25", level: "N3", scenario: "求职面试首次见面", direction: "我方拜见面试官 → 自谦语「お目にかかる」",
    prompt: "（面试开场）今天非常荣幸能见到各位。",
    before: "本日は皆様に", after: "ことができて光栄です。",
    answer: "お目にかかる", distractors: ["お会いになる", "ご覧になる", "いらっしゃる"],
    tip: "「会う」的自谦语是「お目にかかる」，用于拜见客户、面试官等正式场合。",
  },
  {
    id: "keigo_26", level: "N3", scenario: "向客户寄出合同", direction: "我方寄送 → 自谦语「お送りいたします」",
    prompt: "（商务邮件）合同原件我今天之内寄给您。",
    before: "契約書の原本は本日中に", after: "。",
    answer: "お送りいたします", distractors: ["お送りになります", "お送りくださいます", "送られます"],
    tip: "我方把东西寄给对方用「お＋ます词干＋いたします」（お送りいたします）。",
  },
  {
    id: "keigo_27", level: "N3", scenario: "避免双重敬语陷阱", direction: "「おっしゃる」本身已是尊敬语，不可再加「れる」",
    prompt: "（纠正双重敬语）正如社长刚才所说，我们调整了日程。",
    before: "先ほど社長が", after: "とおり、日程を調整しました。",
    answer: "おっしゃった", distractors: ["おっしゃられた", "申し上げた", "お言いになられた"],
    tip: "经典 JLPT 陷阱！「おっしゃられた」是错误的双重敬语，直接用「おっしゃった」即可。",
  },
  {
    id: "keigo_28", level: "N3", scenario: "避免「ご覧になられる」双重敬语", direction: "「ご覧になる」本身已是尊敬语",
    prompt: "（邮件确认）请问您已经看过上周发送的报告了吗？",
    before: "先週お送りした報告書は、もう", after: "ましたか。",
    answer: "ご覧になり", distractors: ["ご覧になられ", "拝見になり", "お見になり"],
    tip: "「ご覧になられましたか」是典型双重敬语错误，标准说法是「ご覧になりましたか」。",
  },
  {
    id: "keigo_29", level: "N3", scenario: "请求尊长指导建议", direction: "汉字词「指導」用「ご〜」+ 自谦受惠",
    prompt: "（邮件结尾）今后也请多多指教。",
    before: "今後とも", after: "のほど、よろしくお願い申し上げます。",
    answer: "ご指導", distractors: ["お指導", "ご指導いたし", "拝見"],
    tip: "汉语双字词（音读）原则上接「ご」（ご指導・ご確認・ご連絡），和语词接「お」（お名前・お返事）。",
  },
  {
    id: "keigo_30", level: "N3", scenario: "向客户说明我方将联系对方", direction: "汉字词「連絡」→「ご連絡いたします」",
    prompt: "（商务邮件）确认完细节后，我会再次联系您。",
    before: "詳細を確認次第、改めて", after: "。",
    answer: "ご連絡いたします", distractors: ["ご連絡になります", "ご連絡くださいます", "お連絡いたします"],
    tip: "「連絡」是汉语词加「ご」，我方主动联系对方用自谦「ご連絡いたします」。",
  },
  {
    id: "keigo_31", level: "N3", scenario: "拜访客户预约确认", direction: "询问对方「何时方便」→ 尊敬语「ご都合」",
    prompt: "（预约邮件）请问您下周什么时候方便？",
    before: "来週の", after: "はいかがでしょうか。",
    answer: "ご都合", distractors: ["お都合", "ご都合いたし", "私のご都合"],
    tip: "询问对方时间方不方便固定用「ご都合はいかがでしょうか」（「都合」是汉语词接「ご」）。",
  },
  {
    id: "keigo_32", level: "N3", scenario: "感谢客户大驾光临", direction: "对方来到我公司 → 尊敬语「お越しいただく」",
    prompt: "（接待客户）非常感谢您今天冒雨前来。",
    before: "本日は雨の中、", after: "ありがとうございます。",
    answer: "お越しいただき", distractors: ["参っていただき", "伺っていただき", "お越しいたし"],
    tip: "「お越しいただきありがとうございます」是商务接待感谢对方光临的黄金句。",
  },
  {
    id: "keigo_33", level: "N3", scenario: "赠送伴手礼给尊长", direction: "我方赠予尊长 → 自谦语「差し上げる」",
    prompt: "（谈及送礼）我把老家的特产送给导师了。",
    before: "地元の名産品を先生に", after: "。",
    answer: "差し上げました", distractors: ["くださいました", "いただきました", "召し上がりました"],
    tip: "我送东西给尊长用「あげる」的自谦语「差し上げる（差し上げました）」。",
  },
  {
    id: "keigo_34", level: "N3", scenario: "表达请对方稍等时的婉转道歉", direction: "让对方久等了 → 致歉自谦固定表达",
    prompt: "（会议迟到一分钟进门）非常抱歉让您久等了。",
    before: "大変", after: "。",
    answer: "お待たせいたしました", distractors: ["お待ちになりました", "お待たせになりました", "お待ちくださいました"],
    tip: "使役+自谦固定句：「お待たせいたしました」（是我让您久等了，主语是自己）。",
  },
  {
    id: "keigo_35", level: "N3", scenario: "面试官问目前工作职责", direction: "讲述自己的在职状态 → 郑重自谦「〜ております」",
    prompt: "（面试回答）我目前在开发部负责系统测试工作。",
    before: "現在は開発部でシステムテストを担当して", after: "。",
    answer: "おります", distractors: ["いらっしゃいます", "なさいます", "くださいます"],
    tip: "面试或汇报中说自己正在做某事，把「〜ています」换成「〜ております」立刻显得专业稳重。",
  },
  {
    id: "keigo_36", level: "N3", scenario: "请客户原谅日程变更", direction: "汉语词「了承」→「ご了承くださいますよう」",
    prompt: "（变更通知邮件）给您添麻烦了，恳请您予以谅解。",
    before: "ご不便をおかけしますが、何卒", after: "お願い申し上げます。",
    answer: "ご了承くださいますよう", distractors: ["ご了承いたしますよう", "お了承いたしますよう", "拝見くださいますよう"],
    tip: "请对方谅解的最高频书面敬语：「何卒ご了承くださいますようお願い申し上げます」。",
  },
];

export function buildKeigoReferenceContent({ el, button, speech }) {
  const wrap = el("div", "keigo-ref-wrap");
  wrap.append(el("p", "utility-status", "铁律：尊敬语抬高「对方/尊长」；自谦语放低「自己/我方（含对外时的本公司上司）」！"));
  const table = el("table", "verb-table keigo-ref-table");
  const thead = table.createTHead();
  const hrow = thead.insertRow();
  for (const h of ["原形", "尊敬语（对方）", "自谦语（我方）"]) {
    const th = el("th", "", h);
    th.scope = "col";
    hrow.append(th);
  }
  const tbody = table.createTBody();
  for (const row of KEIGO_PAIRS) {
    const tr = tbody.insertRow();
    const tdP = el("td");
    tdP.append(el("strong", "jp-text", row.plain));
    const tdH = el("td", "jp-text", row.honorific);
    tdH.lang = "ja";
    const tdU = el("td", "jp-text", row.humble);
    tdU.lang = "ja";
    tr.append(tdP, tdH, tdU);
    if (speech) {
      tr.className = "keigo-ref-clickable";
      tr.title = row.note;
    }
    const noteTr = tbody.insertRow();
    const noteTd = el("td", "keigo-ref-note", row.note);
    noteTd.colSpan = 3;
    if (speech) {
      const spk = button("听", "btn vocab-example-play");
      spk.addEventListener("click", () => {
        const cleanH = row.honorific.startsWith("—") ? "" : row.honorific.replace(/（[^）]*）/g, "").split("・")[0];
        const cleanU = row.humble.startsWith("—") ? "" : row.humble.replace(/（[^）]*）/g, "").split("・")[0];
        speech.speak([cleanH, cleanU].filter(Boolean).join("。"), 0.92, { sourceButton: spk });
      });
      noteTd.append(" ", spk);
    }
    noteTr.append(noteTd);
  }
  wrap.append(table);
  return wrap;
}

export function mountKeigo(root, item, { el, button, shuffle, changed, submit }) {
  const options = shuffle([item.answer, ...item.distractors]);
  let selected = null;
  let locked = false;

  const box = el("div", "keigo-stage");
  box.append(el("span", "keigo-dir-badge", "先判断主语方向：抬高对方（尊敬语）还是放低我方（自谦语）？"));

  const sent = el("div", "sentence jp-text");
  sent.lang = "ja";
  const blank = el("span", "verb-blank", "＿＿");
  sent.append(item.before, blank, item.after);
  box.append(sent);

  const list = el("div", "listening-choices");
  list.setAttribute("role", "radiogroup");
  list.setAttribute("aria-label", "选择得体的敬语表达");

  const buttons = options.map((opt, idx) => {
    const btn = button("", "btn listening-choice");
    btn.dataset.keigoChoice = opt;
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
      btn.setAttribute("aria-pressed", String(btn.dataset.keigoChoice === selected));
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
        selected = target.dataset.keigoChoice;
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
      if (step === 0) return { text: item.direction, more: true };
      return { text: item.tip, more: false };
    },
    check() {
      locked = true;
      const correct = selected === item.answer;
      blank.textContent = item.answer;
      paint();
      for (const btn of buttons) {
        const val = btn.dataset.keigoChoice;
        if (val === item.answer && val === selected) btn.dataset.state = "correct";
        else if (val === selected) btn.dataset.state = "wrong";
        else if (val === item.answer) btn.dataset.state = "expected";
      }
      const fullJp = `${item.before}${item.answer}${item.after}`;
      const details = el("div");
      details.append(
        el("p", "", `判断方向：${item.direction}`),
        el("p", "", item.tip),
      );
      return {
        correct,
        chosen: selected || "",
        expected: item.answer,
        answer: [{ text: fullJp }],
        hint: item.tip,
        tag: "keigo_practical",
        detailTitle: "敬语方向拆解",
        details,
      };
    },
  };
}
