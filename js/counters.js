/**
 * Japanese Counters, Dates & Time Reading Practical Dojo (v55):
 * 1. 12-row quick reference table highlighting sokuon (っ), rendaku (濁音), and irregular readings with audio.
 * 2. 40 authentic everyday scenario drills (ordering coffee, dates, minutes, floors, books, shoes, people).
 * 3. Spoiler-free interactive mountCounter() mode (1-4 shortcuts, progressive hints, post-answer reading breakdown).
 */

export const COUNTER_TABLE = [
  { group: "日期（1–10日・20日）", rule: "全特例和语读音，14日=じゅうよっか、24日=にじゅうよっか", traps: "1日(ついたち)・2日(ふつか)・3日(みっか)・4日(よっか)・8日(ようか)・20日(はつか)" },
  { group: "人数（〜人）", rule: "1人・2人是特例和语，4人读 よにん（不读しにん）", traps: "1人(ひとり)・2人(ふたり)・3人(さんにん)・4人(よにん)" },
  { group: "通用和语（〜つ）", rule: "1–9 带「つ」，10 读 とお（不带つ），用于年龄/点餐/抽象事物", traps: "1つ(ひとつ)・4つ(よっつ)・8つ(やっつ)・10(とお)" },
  { group: "细长物（〜本）", rule: "笔、伞、瓶子、香蕉、电车班次；1/6/8/10 促音ぽん，3 浊音ぼん", traps: "1本(いっぽん)・3本(さんぼん)・6本(ろっぽん)・何本(なんぼん)" },
  { group: "杯・碗（〜杯）", rule: "咖啡、茶、拉面、米饭；1/6/8/10 促音ぱい，3 浊音ばい", traps: "1杯(いっぱい)・3杯(さんばい)・6杯(ろっぱい)・何杯(なんばい)" },
  { group: "小动物（〜匹）", rule: "猫、狗、鱼、昆虫；1/6/8/10 促音ぴき，3 浊音びき", traps: "1匹(いっぴき)・3匹(さんびき)・6匹(ろっぴき)・何匹(なんびき)" },
  { group: "楼层（〜階）", rule: "1/6/8/10 促音っかい，3楼和几楼常浊音 がい", traps: "1階(いっかい)・3階(さんがい)・6階(ろっかい)・何階(なんがい)" },
  { group: "分钟（〜分）", rule: "1/3/4/6/8/10 半浊音ぷん，2/5/7/9 清音ふん", traps: "1分(いっぷん)・3分(さんぷん)・4分(よんぷん)・6分(ろっぷん)・10分(じゅっぷん)" },
  { group: "年龄（〜歳）", rule: "20岁特例 はたち；1/8/10 促音っさい", traps: "1歳(いっさい)・8歳(はっさい)・10歳(じゅっさい)・20歳(はたち)" },
  { group: "扁平物（〜枚）", rule: "纸、票、衬衫、盘子、照片；无音变全读 まい", traps: "1枚(いちまい)・4枚(よんまい)・7枚(ななまい)" },
  { group: "机械/车辆（〜台）", rule: "汽车、自行车、电脑、空调、手机；无音变全读 だい", traps: "1台(いちだい)・4台(よんだい)・何台(なんだい)" },
  { group: "书籍/鞋袜/次数", rule: "书本=冊(さつ，1/8/10促音)；鞋袜=足(そく，3浊音ぞく)；次数=回(かい)", traps: "1冊(いっさつ)・1足(いっそく)・3足(さんぞく)・1回(いっかい)" },
];

export const COUNTER_QUIZZES = [
  // --- 日期与时间读音避坑 (12) ---
  {
    id: "cnt_01", level: "N5", scenario: "预约诊所日期", focus: "日期特例读音",
    prompt: "（预约看病）我想预约下个月 4 号上午。",
    before: "来月の", after: "の午前中に予約したいです。",
    answer: "四日（よっか）", distractors: ["四日（よんにち）", "四日（しにち）", "四日（ようか）"],
    tip: "4日读「よっか」（促音）；8日才读「ようか」（长音），是 N5 听力最高频陷阱！",
  },
  {
    id: "cnt_02", level: "N5", scenario: "确认活动开幕日", focus: "日期特例读音",
    prompt: "（看海报）展览会从本月 8 号开始。",
    before: "展示会は今月の", after: "から始まります。",
    answer: "八日（ようか）", distractors: ["八日（よっか）", "八日（はちにち）", "八日（やっか）"],
    tip: "8日读长音「ようか」，注意与 4日「よっか」的促音区分开。",
  },
  {
    id: "cnt_03", level: "N5", scenario: "交房租日期", focus: "日期特例读音",
    prompt: "（租房合同）房租每月 1 号自动扣款。",
    before: "家賃は毎月", after: "に引き落とされます。",
    answer: "一日（ついたち）", distractors: ["一日（いちにち）", "一日（ひとひ）", "一日（いっか）"],
    tip: "表示「1号（日期）」读「ついたち」；「いちにち」表示「一整天（时长）」。",
  },
  {
    id: "cnt_04", level: "N5", scenario: "提交截止日期", focus: "日期特例读音",
    prompt: "（学校通知）请在 20 号之前交申请表。",
    before: "申込書は今月の", after: "までに出してください。",
    answer: "二十日（はつか）", distractors: ["二十日（にじゅうにち）", "二十日（ふつか）", "二十日（はたち）"],
    tip: "「20日（20号）」读「はつか」；「20歳（20岁）」读「はたち」；「2日」读「ふつか」。",
  },
  {
    id: "cnt_05", level: "N5", scenario: "确认出差天数", focus: "日期特例读音",
    prompt: "（同事聊天）这次去大阪出差两天。",
    before: "今回の大阪出張は", after: "です。",
    answer: "二日（ふつか）", distractors: ["二日（ににち）", "二日（はつか）", "二日（みっか）"],
    tip: "2日（两天/2号）读「ふつか」，3日读「みっか」，5日读「いつか」。",
  },
  {
    id: "cnt_06", level: "N5", scenario: "约会定时间", focus: "分钟半浊音变",
    prompt: "（发消息）我大概 3 分钟后到车站。",
    before: "あと", after: "ぐらいで駅に着きます。",
    answer: "三分（さんぷん）", distractors: ["三分（さんふん）", "三分（さんぶん）", "三分（みっぷん）"],
    tip: "「分」在 1/3/4/6/8/10 后读半浊音「ぷん」（いっぷん・さんぷん・よんぷん・ろっぷん・はっぷん・じゅっぷん）。",
  },
  {
    id: "cnt_07", level: "N5", scenario: "等下一班电车", focus: "分钟促音半浊音",
    prompt: "（看站台电子屏）下一班电车 6 分钟后进站。",
    before: "次の電車は", after: "後に到着します。",
    answer: "六分（ろっぷん）", distractors: ["六分（ろくふん）", "六分（ろくぷん）", "六分（ろっふん）"],
    tip: "6分读「ろっぷん」（发生促音+半浊音），1分=いっぷん、10分=じゅっぷん。",
  },
  {
    id: "cnt_08", level: "N5", scenario: "早上闹钟设置", focus: "时刻特例读音",
    prompt: "（聊作息）我每天早上 4 点半起床跑步。",
    before: "毎朝", after: "半に起きて走ります。",
    answer: "四時（よじ）", distractors: ["四時（よんじ）", "四時（しじ）", "四時（よっじ）"],
    tip: "4点固定读「よじ」（不读よんじ），7点读「しちじ」，9点读「くじ」。",
  },
  {
    id: "cnt_09", level: "N5", scenario: "确认会议开始时间", focus: "时刻特例读音",
    prompt: "（日程提醒）早会从上午 9 点开始。",
    before: "朝のミーティングは", after: "からです。",
    answer: "九時（くじ）", distractors: ["九時（きゅうじ）", "九時（ここのじ）", "九時（くうじ）"],
    tip: "「9時」固定读「くじ」（不读きゅうじ）；「9月」也读「くがつ」。",
  },
  {
    id: "cnt_10", level: "N5", scenario: "聊成人礼年龄", focus: "年龄特例读音",
    prompt: "（朋友聊天）妹妹今年满 20 岁了。",
    before: "妹は今年で", after: "になります。",
    answer: "二十歳（はたち）", distractors: ["二十歳（はつか）", "二十歳（にじゅうさい）", "二十歳（ふたさい）"],
    tip: "20岁的特例读音是「はたち」；「はつか」是 20号。",
  },
  {
    id: "cnt_11", level: "N4", scenario: "确认返程日期", focus: "14日/24日特例",
    prompt: "（订机票）返程航班定在 14 号晚上。",
    before: "帰りの便は", after: "の夜にしました。",
    answer: "十四日（じゅうよっか）", distractors: ["十四日（じゅうよんにち）", "十四日（じゅうしにち）", "十四日（じゅうようか）"],
    tip: "14日读「じゅうよっか」，24日读「にじゅうよっか」，都沿用 4日「よっか」。",
  },
  {
    id: "cnt_12", level: "N5", scenario: "订餐厅人数", focus: "人数特例读音",
    prompt: "（进餐厅）您好，我们一共 4 个人。",
    before: "すみません、全部で", after: "です。",
    answer: "四人（よにん）", distractors: ["四人（よんにん）", "四人（しにん）", "四人（よったり）"],
    tip: "1人=ひとり、2人=ふたり、3人=さんにん、4人固定读「よにん」（避开しにん）。",
  },
  // --- 高频量词搭配与音变 (28) ---
  {
    id: "cnt_13", level: "N5", scenario: "咖啡店点单", focus: "杯数「杯」促音变",
    prompt: "（咖啡店）请给我一杯冰美式咖啡。",
    before: "アイスコーヒーを", after: "ください。",
    answer: "一杯（いっぱい）", distractors: ["一杯（いちはい）", "一杯（いっばい）", "一杯（いっぽん）"],
    tip: "杯装饮品用量词「杯」，1杯促音+半浊音读「いっぱい」。",
  },
  {
    id: "cnt_14", level: "N5", scenario: "居酒屋点啤酒", focus: "杯数「杯」浊音变",
    prompt: "（和同事聚餐）请先来三杯生啤。",
    before: "まず生ビールを", after: "お願いします。",
    answer: "三杯（さんばい）", distractors: ["三杯（さんはい）", "三杯（さんぱい）", "三杯（さんぼん）"],
    tip: "3杯发生浊音变，读「さんばい」（同样 3本=さんぼん、3匹=さんびき）。",
  },
  {
    id: "cnt_15", level: "N5", scenario: "文具店买笔", focus: "细长物「本」促音变",
    prompt: "（文具店）买了 1 支黑色圆珠笔。",
    before: "黒いボールペンを", after: "買いました。",
    answer: "一本（いっぽん）", distractors: ["一本（いちほん）", "一本（いちまい）", "一本（いっさつ）"],
    tip: "笔、伞、瓶装水等细长物体用「本」，1本读「いっぽん」。",
  },
  {
    id: "cnt_16", level: "N5", scenario: "超市买瓶装茶", focus: "细长物「本」浊音变",
    prompt: "（超市结账）买了 3 瓶绿茶。",
    before: "ペットボトルのお茶を", after: "買いました。",
    answer: "三本（さんぼん）", distractors: ["三本（さんほん）", "三本（さんぽん）", "三杯（さんばい）"],
    tip: "塑料瓶装饮料算细长物用「本」，3本读浊音「さんぼん」。",
  },
  {
    id: "cnt_17", level: "N5", scenario: "便利店买雨伞", focus: "细长物「本」",
    prompt: "（下雨天）玄关的伞架里放着 6 把伞。",
    before: "玄関に傘が", after: "あります。",
    answer: "六本（ろっぽん）", distractors: ["六本（ろくほん）", "六本（ろくぼん）", "六枚（ろくまい）"],
    tip: "伞是细长物用「本」，6本发生促音+半浊音读「ろっぽん」。",
  },
  {
    id: "cnt_18", level: "N5", scenario: "问大楼楼层", focus: "楼层「階」浊音变",
    prompt: "（写字楼前台）会议室在 3 楼。",
    before: "会議室は", after: "にございます。",
    answer: "三階（さんがい）", distractors: ["三階（みっかい）", "三階（さんかい）", "三階（さんだい）"],
    tip: "楼层「3階」习惯浊音读「さんがい」（「何階」也读「なんがい」）。",
  },
  {
    id: "cnt_19", level: "N5", scenario: "去百货商场购物", focus: "楼层「階」促音变",
    prompt: "（坐电梯）书店在 6 楼。",
    before: "本屋は", after: "にあります。",
    answer: "六階（ろっかい）", distractors: ["六階（ろくかい）", "六階（ろくがい）", "六階（むっかい）"],
    tip: "1階=いっかい、6階=ろっかい、8階=はっかい、10階=じゅっかい，都发生促音变。",
  },
  {
    id: "cnt_20", level: "N5", scenario: "书店买参考书", focus: "书籍量词「冊」",
    prompt: "（书店）买了 1 本日语语法书。",
    before: "日本語の文法書を", after: "買いました。",
    answer: "一冊（いっさつ）", distractors: ["一冊（いちさつ）", "一本（いっぽん）", "一枚（いちまい）"],
    tip: "书、本子、杂志专用量词「冊（さつ）」（绝不用「本」！），1冊促音读「いっさつ」。",
  },
  {
    id: "cnt_21", level: "N5", scenario: "图书馆借书", focus: "书籍量词「冊」",
    prompt: "（图书馆）一次最多可以借 8 本书。",
    before: "一度に", after: "まで借りられます。",
    answer: "八冊（はっさつ）", distractors: ["八冊（はちさつ）", "八本（はっぽん）", "八個（はっこ）"],
    tip: "「冊」在 1/8/10 前促音变：1冊(いっさつ)・8冊(はっさつ)・10冊(じゅっさつ)。",
  },
  {
    id: "cnt_22", level: "N5", scenario: "车站买车票", focus: "扁平物量词「枚」",
    prompt: "（售票处）请给我两张去京都的车票。",
    before: "京都までの切符を", after: "ください。",
    answer: "二枚（にまい）", distractors: ["二本（にほん）", "二個（にこ）", "二冊（にさつ）"],
    tip: "车票、纸张、照片、衬衫、盘子等扁平薄物统一用「枚（まい）」。",
  },
  {
    id: "cnt_23", level: "N5", scenario: "服装店买衬衫", focus: "扁平物量词「枚」",
    prompt: "（服装店）买了 4 件白色 T 恤。",
    before: "白いTシャツを", after: "買いました。",
    answer: "四枚（よんまい）", distractors: ["四本（よんほん）", "四台（よんだい）", "四個（よんこ）"],
    tip: "单件薄衣物（T恤、衬衫、毛巾）用「枚」；成套西装/大衣则可用「着（ちゃく）」。",
  },
  {
    id: "cnt_24", level: "N5", scenario: "家电店买电脑", focus: "机械车辆量词「台」",
    prompt: "（办公室采购）新购入了 3 台笔记本电脑。",
    before: "ノートパソコンを", after: "新しく買いました。",
    answer: "三台（さんだい）", distractors: ["三個（さんこ）", "三枚（さんまい）", "三本（さんぼん）"],
    tip: "电脑、手机、空调、冰箱、汽车、自行车等机械与车辆用「台（だい）」。",
  },
  {
    id: "cnt_25", level: "N5", scenario: "聊家里宠物", focus: "小动物量词「匹」促音",
    prompt: "（聊天）老家养了 1 只黑猫。",
    before: "実家で黒い猫を", after: "飼っています。",
    answer: "一匹（いっぴき）", distractors: ["一匹（いちひき）", "一匹（いっびき）", "一個（いっこ）"],
    tip: "猫、狗、鱼、虫等中小型动物用「匹」，1匹读「いっぴき」（大型动物如牛马大象用「頭」）。",
  },
  {
    id: "cnt_26", level: "N5", scenario: "水族馆看金鱼", focus: "小动物量词「匹」浊音",
    prompt: "（水族馆）鱼缸里游着 3 条金鱼。",
    before: "水槽の中に金魚が", after: "泳いでいます。",
    answer: "三匹（さんびき）", distractors: ["三匹（さんひき）", "三匹（さんぴき）", "三頭（さんとう）"],
    tip: "3匹发生浊音变读「さんびき」，6匹=ろっぴき，8匹=はっぴき。",
  },
  {
    id: "cnt_27", level: "N5", scenario: "水果店买苹果", focus: "和语通用数词「〜つ」",
    prompt: "（水果店）请给我 4 个苹果。",
    before: "りんごを", after: "ください。",
    answer: "四つ（よっつ）", distractors: ["四つ（よんつ）", "四枚（よんまい）", "四本（よんほん）"],
    tip: "苹果、橘子、面包、点心既可用「個（こ）」，也常用和语「一つ・二つ・三つ・四つ（よっつ）」。",
  },
  {
    id: "cnt_28", level: "N5", scenario: "便利店买饭团", focus: "小物件「個」促音变",
    prompt: "（便利店）买了 1 个金枪鱼饭团。",
    before: "ツナのおにぎりを", after: "買いました。",
    answer: "一個（いっこ）", distractors: ["一個（いちこ）", "一枚（いちまい）", "一本（いっぽん）"],
    tip: "「個」在 1/6/8/10 前促音变：1個(いっこ)・6個(ろっこ)・8個(はっこ)・10個(じゅっこ)。",
  },
  {
    id: "cnt_29", level: "N4", scenario: "鞋店买运动鞋", focus: "鞋袜量词「足」",
    prompt: "（鞋店）打算买 1 双好走路的运动鞋。",
    before: "歩きやすいスニーカーを", after: "買うつもりです。",
    answer: "一足（いっそく）", distractors: ["一足（いちそく）", "一枚（いちまい）", "一個（いっこ）"],
    tip: "成双的鞋子和袜子专用量词「足（そく）」，1足读「いっそく」，3足读浊音「さんぞく」。",
  },
  {
    id: "cnt_30", level: "N4", scenario: "鞋柜整理", focus: "鞋袜量词「足」浊音",
    prompt: "（搬家打包）往箱子里装了 3 双袜子。",
    before: "箱に靴下を", after: "入れました。",
    answer: "三足（さんぞく）", distractors: ["三足（さんそく）", "三枚（さんまい）", "三本（さんぼん）"],
    tip: "3足浊音变读「さんぞく」，何足也读「なんぞく」。",
  },
  {
    id: "cnt_31", level: "N4", scenario: "服装店买西装", focus: "成套服装「着」",
    prompt: "（求职准备）为面试买了 1 套新西装。",
    before: "面接のために新しいスーツを", after: "買いました。",
    answer: "一着（いっちゃく）", distractors: ["一着（いちちゃく）", "一台（いちだい）", "一冊（いっさつ）"],
    tip: "西装、大衣、连衣裙等成套/厚重服装用「着（ちゃく）」，1着促音读「いっちゃく」。",
  },
  {
    id: "cnt_32", level: "N4", scenario: "药房听医嘱", focus: "次数「回」",
    prompt: "（药房）这个药每天吃 3 次，每次 2 粒。",
    before: "この薬は一日に", after: "飲んでください。",
    answer: "三回（さんかい）", distractors: ["三階（さんがい）", "三度（みど）", "三本（さんぼん）"],
    tip: "次数用「回（かい）」，3回读清音「さんかい」（注意与楼层「三階（さんがい）」区分）。",
  },
  {
    id: "cnt_33", level: "N4", scenario: "聊出差周期", focus: "周数「週間」促音",
    prompt: "（工作安排）下个月去东京培训 1 周。",
    before: "来月、東京で", after: "研修を受けます。",
    answer: "一週間（いっしゅうかん）", distractors: ["一週間（いちしゅうかん）", "一週（いちしゅう）", "一日（ついたち）"],
    tip: "1周的时长读「いっしゅうかん」（促音），同样 8週間=はっしゅうかん。",
  },
  {
    id: "cnt_34", level: "N4", scenario: "租房聊入住时间", focus: "月数「か月」促音",
    prompt: "（聊近况）搬进新公寓刚好过了 6 个月。",
    before: "新しいマンションに引っ越して", after: "たちました。",
    answer: "六か月（ろっかげつ）", distractors: ["六か月（ろくかげつ）", "六月（ろくがつ）", "六日（むいか）"],
    tip: "「六月（ろくがつ）」是 6月份；「六か月（ろっかげつ）」才表示「6个月的时长」（1/6/8/10促音）。",
  },
  {
    id: "cnt_35", level: "N4", scenario: "家具店买椅子", focus: "椅子量词「脚」",
    prompt: "（家具店）想给餐桌配 1 把木头椅子。",
    before: "ダイニング用に木の椅子を", after: "注文しました。",
    answer: "一脚（いっきゃく）", distractors: ["一台（いちだい）", "一本（いっぽん）", "一枚（いちまい）"],
    tip: "有腿的椅子/桌子在正式场合常用量词「脚（きゃく）」，1脚促音读「いっきゃく」。",
  },
  {
    id: "cnt_36", level: "N4", scenario: "邮局寄信", focus: "信件量词「通」",
    prompt: "（商务沟通）今天早上收到客户 1 封重要邮件。",
    before: "今朝、取引先から大事なメールが", after: "届きました。",
    answer: "一通（いっつう）", distractors: ["一枚（いちまい）", "一冊（いっさつ）", "一本（いっぽん）"],
    tip: "信件、邮件、公文证件用「通（つう）」，1通促音读「いっつう」。",
  },
  {
    id: "cnt_37", level: "N3", scenario: "职场汇报事项", focus: "事件/案件「件」",
    prompt: "（早会汇报）今天有 3 件需要大家确认的事项。",
    before: "本日、確認してほしい事項が", after: "あります。",
    answer: "三件（さんけん）", distractors: ["三軒（さんげん）", "三枚（さんまい）", "三回（さんかい）"],
    tip: "工作事项/咨询案件用「件（けん）」（3件=さんけん）；「軒（けん/げん）」用于数房屋店铺（3軒=さんげん）。",
  },
  {
    id: "cnt_38", level: "N3", scenario: "聊车站附近餐厅", focus: "房屋店铺「軒」浊音",
    prompt: "（租房介绍）车站附近有 3 家口碑很好的面包店。",
    before: "駅の近くに評判のいいパン屋が", after: "あります。",
    answer: "三軒（さんげん）", distractors: ["三件（さんけん）", "三階（さんがい）", "三台（さんだい）"],
    tip: "数房子或店铺用「軒」，3軒常浊音读「さんげん」，1軒促音读「いっけん」。",
  },
  {
    id: "cnt_39", level: "N3", scenario: "聊电车班次", focus: "电车/电话/电影用「本」",
    prompt: "（通勤路上）晚起五分钟，错过了一班电车。",
    before: "五分寝坊して、電車を", after: "逃しました。",
    answer: "一本（いっぽん）", distractors: ["一台（いちだい）", "一回（いっかい）", "一便（いちびん）"],
    tip: "电车班次、电话通数、电影部数在日语里都用「本（いっぽん）」！（车厢/车辆本身才用台/両）。",
  },
  {
    id: "cnt_40", level: "N3", scenario: "餐厅问候点单", focus: "和语数词 10「とお」",
    prompt: "（采购点心）请把这种抹茶点心装 10 个放盒子里。",
    before: "この抹茶のお菓子を", after: "箱に入れてください。",
    answer: "十（とお）", distractors: ["十（じゅうつ）", "十（とっつ）", "十（とうつ）"],
    tip: "和语数词 1–9 都带「つ」，唯独 10 读「とお」（不带つ）！11 以上改用汉语音读「じゅういっこ」等。",
  },
];

export function buildCounterReferenceContent({ el, button, speech }) {
  const wrap = el("div", "keigo-ref-wrap");
  wrap.append(el("p", "utility-status", "规律口诀：1 / 6 / 8 / 10 最爱促音变（っ＋p/k/s/t），3 和「何」最爱浊音变（b/g/z）！"));
  const table = el("table", "verb-table keigo-ref-table");
  const thead = table.createTHead();
  const hrow = thead.insertRow();
  for (const h of ["类别", "必记雷区读音"]) {
    const th = el("th", "", h);
    th.scope = "col";
    hrow.append(th);
  }
  const tbody = table.createTBody();
  for (const row of COUNTER_TABLE) {
    const tr = tbody.insertRow();
    const tdG = el("td");
    tdG.append(el("strong", "", row.group));
    const tdT = el("td", "jp-text", row.traps);
    tdT.lang = "ja";
    tr.append(tdG, tdT);

    const noteTr = tbody.insertRow();
    const noteTd = el("td", "keigo-ref-note", row.rule);
    noteTd.colSpan = 2;
    if (speech) {
      const spk = button("听", "btn vocab-example-play");
      spk.addEventListener("click", () => {
        const readings = [...row.traps.matchAll(/（([^）]+)）|\(([^)]+)\)/g)].map((m) => m[1] || m[2]).slice(0, 4).join("、");
        if (readings) speech.speak(readings, 0.85, { sourceButton: spk });
      });
      noteTd.append(" ", spk);
    }
    noteTr.append(noteTd);
  }
  wrap.append(table);
  return wrap;
}

export function mountCounter(root, item, { el, button, shuffle, changed, submit }) {
  const options = shuffle([item.answer, ...item.distractors]);
  let selected = null;
  let locked = false;

  const box = el("div", "keigo-stage");
  box.append(el("span", "keigo-dir-badge", "量词与读音避坑 · 留意促音（っ）与浊音特例"));

  const sent = el("div", "sentence jp-text");
  sent.lang = "ja";
  const blank = el("span", "verb-blank", "＿＿");
  sent.append(item.before, blank, item.after);
  box.append(sent);

  const list = el("div", "listening-choices");
  list.setAttribute("role", "radiogroup");
  list.setAttribute("aria-label", "选择正确的量词与读音");

  const buttons = options.map((opt, idx) => {
    const btn = button("", "btn listening-choice");
    btn.dataset.counterChoice = opt;
    btn.dataset.keyHint = String(idx + 1);
    btn.setAttribute("aria-pressed", "false");
    const jp = el("span", "jp-text", opt);
    jp.lang = "ja";
    btn.append(el("span", "listening-num", String(idx + 1)), jp);
    btn.addEventListener("click", () => {
      if (locked) return;
      selected = opt;
      blank.textContent = opt.replace(/（[^）]*）/g, "");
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
      btn.setAttribute("aria-pressed", String(btn.dataset.counterChoice === selected));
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
        selected = target.dataset.counterChoice;
        blank.textContent = selected.replace(/（[^）]*）/g, "");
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
      if (step === 0) return { text: `考点方向：${item.focus}，先排除明显用错量词或没变音的选项。`, more: true };
      return { text: item.tip, more: false };
    },
    check() {
      locked = true;
      const correct = selected === item.answer;
      const cleanAns = item.answer.replace(/（[^）]*）/g, "");
      blank.textContent = cleanAns;
      paint();
      for (const btn of buttons) {
        const val = btn.dataset.counterChoice;
        if (val === item.answer && val === selected) btn.dataset.state = "correct";
        else if (val === selected) btn.dataset.state = "wrong";
        else if (val === item.answer) btn.dataset.state = "expected";
      }
      const fullJp = `${item.before}${cleanAns}${item.after}`;
      const details = el("div");
      details.append(
        el("p", "", `正确读音：${item.answer}`),
        el("p", "", item.tip),
      );
      return {
        correct,
        chosen: selected || "",
        expected: item.answer,
        answer: [{ text: fullJp }],
        hint: item.tip,
        tag: "counter_reading",
        detailTitle: "量词与读音解析",
        details,
      };
    },
  };
}
