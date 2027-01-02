import { grammarStatus } from "./grammar.js";
import { findMinimalPair } from "./diagnostics.js";

export const CURRICULUM_STAGES = [
  // ==================== N5 (5 stages, 51 cards) ====================
  {
    id: "n5_s1", level: "N5", order: 1, title: "句子骨架与基础格助词",
    goal: "分清话题「は」、主语「が」、宾语「を」、喜好对象、代词「の」与存在表达。",
    cards: ["n5_wa", "n5_ga", "n5_wo", "n5_suki_kirai", "n5_no", "n5_no_pronoun", "n5_kosoado", "n5_mo", "n5_to", "n5_ya_nado", "n5_exist_place"],
  },
  {
    id: "n5_s2", level: "N5", order: 2, title: "时间・地点・方向与范围助词",
    goal: "彻底理顺「に／で／へ」「から／まで」、举例提议「でも」、移动目的与原因范围「で」。",
    cards: [
      "n5_ni_time", "n5_ni_location", "n5_ni_target", "n5_ni_iku", "n5_e", "n5_de_place",
      "n5_de_means", "n5_de_reason_scope", "n5_kara", "n5_made", "n5_kara_made", "n5_goro_gurai", "n5_demo",
    ],
  },
  {
    id: "n5_s3", level: "N5", order: 3, title: "动词・形容词核心变形与连接",
    goal: "打牢ます・た・ない、形容词并列变化与最常用的「とき」时间・原因・转折・先后连接。",
    cards: [
      "n5_masu", "n5_ta", "n5_nai", "n5_adj_te", "n5_naru",
      "n5_te", "n5_maeni", "n5_toki", "n5_kara_reason", "n5_ga_contrast",
    ],
  },
  {
    id: "n5_s4", level: "N5", order: 4, title: "て形家族与许可・禁止・义务",
    goal: "掌握日常最高频的请求、进行态、允许、劝阻、禁止、不必、必须与提议。",
    cards: [
      "n5_tekudasai", "n5_naide_kudasai", "n5_teiru", "n5_temoii", "n5_prohibition",
      "n5_not_necessary", "n5_obligation", "n5_tari", "n5_mashou_ka", "n5_masenka",
    ],
  },
  {
    id: "n5_s5", level: "N5", order: 5, title: "意愿・比较・能力・推测与自他动词",
    goal: "能表达想要、能力、经历、比较最高级、个人想法并区分基础自他动词。",
    cards: [
      "n5_desire", "n5_hoshii", "n5_ability", "n5_experience", "n5_no_nominalize",
      "n5_houga_comparison", "n5_ichiban", "n5_tsumori", "n5_to_omou", "n5_deshou", "n5_trans_intrans",
    ],
  },

  // ==================== N4 (5 stages, 59 cards) ====================
  {
    id: "n4_s1", level: "N4", order: 1, title: "条件句与原因・转折・时间段",
    goal: "攻克四大条件句「と／ば／たら／なら」、祝愿建议「といい／ばいい」、原因て形及转折时间段。",
    cards: [
      "n4_to_condition", "n4_ba", "n4_to_ii", "n4_tara", "n4_nara", "n4_node", "n4_te_reason", "n4_noni",
      "n4_noni_purpose", "n4_temo", "n4_shi", "n4_tekara", "n4_atode", "n4_nagara_parallel", "n4_aida_ni",
    ],
  },
  {
    id: "n4_s2", level: "N4", order: 2, title: "动词核心语态与礼貌请求",
    goal: "系统通关可能、自然感官「見える・聞こえる」、被动、使役、使役被动、意向与基础敬语。",
    cards: [
      "n4_potential", "n4_mieru_kikoeru", "n4_passive", "n4_causative", "n4_causative_passive",
      "n4_volitional", "n4_imperative_prohibitive", "n4_sasete_kudasai", "n4_hougaii", "n4_honorific_humble",
    ],
  },
  {
    id: "n4_s3", level: "N4", order: 3, title: "授受关系・动作方向与转述",
    goal: "分清「あげる／くれる／もらう」人称视角，熟练使用引用与嵌入式是非疑问。",
    cards: [
      "n4_teageru", "n4_tekureru", "n4_temorau", "n4_te_hoshii",
      "n4_te_kuru_iku", "n4_quotation", "n4_to_iu", "n4_youni_iu", "n4_kadouka",
    ],
  },
  {
    id: "n4_s4", level: "N4", order: 4, title: "状态维持・程度・变化与习惯决定",
    goal: "自然表达动作存续、保持原状、难易程度、自身决定与能力习惯变化。",
    cards: [
      "n4_tearu", "n4_mama", "n4_naide", "n4_zuni", "n4_sugiru", "n4_yasui_nikui", "n4_kata",
      "n4_tokoroda", "n4_tabakari", "n4_ni_suru", "n4_decision_kotonisuru", "n4_rule_kotoninaru",
      "n4_younisuru", "n4_youni_naru", "n4_naku_naru", "n4_koto_ga_aru_sometimes",
    ],
  },
  {
    id: "n4_s5", level: "N4", order: 5, title: "样态・传闻・推量・解释与限定副助词",
    goal: "区分「そうだ／ようだ／らしい」与第三人称「がる」，用好口语解释「んです」与限定副助词。",
    cards: [
      "n4_appearance_souda", "n4_niyoruto", "n4_hearsay_souda", "n4_inference_youda",
      "n4_inference_rashii", "n4_garu", "n4_n_desu", "n4_te_yokatta", "n4_madeni",
      "n4_dake_shika", "n4_hodo", "n4_indefinite_ka_demo", "n4_total_negation",
    ],
  },

  // ==================== N3 (5 stages, 66 cards) ====================
  {
    id: "n3_s1", level: "N3", order: 1, title: "核心复合助词（主题・对象・立场・手段）",
    goal: "精辨 N3 最高频书面与职场「高级介词」，理清关于、针对、立场、依照与受众定位。",
    cards: [
      "n3_nitsuite", "n3_niyotte", "n3_nitaishite", "n3_nitotte", "n3_toshite",
      "n3_wotooshite", "n3_wochuushinni", "n3_womotoni", "n3_toori_ni", "n3_muke_muki", "n3_kawarini",
    ],
  },
  {
    id: "n3_s2", level: "N3", order: 2, title: "跨度・限定・列举与程度副助词",
    goal: "掌握时间空间跨度、中（ちゅう/じゅう）、限定「限り」与递进强调「さえ／だけでなく／うえに」。",
    cards: [
      "n3_madeni", "n3_nikakete_niwatatte", "n3_chuu_juu", "n3_nikagiri", "n3_kagiri", "n3_nikurabete",
      "n3_nioujite", "n3_wohajime", "n3_sae", "n3_koso", "n3_kurai_extent", "n3_dake_de_naku", "n3_ueni",
    ],
  },
  {
    id: "n3_s3", level: "N3", order: 3, title: "因果・目的与进阶转折让步",
    goal: "精准驾驭褒贬因果、可控/不可控目的，以及强假设让步与五组细微语感不同的转折让步。",
    cards: [
      "n3_okagede", "n3_seide", "n3_tameni", "n3_youni", "n3_kara_niwa", "n3_nagara_contrast",
      "n3_monono", "n3_warini", "n3_kuseni", "n3_toshitemo", "n3_tatoe_temo", "n3_to_ittemo", "n3_ippo_de",
    ],
  },
  {
    id: "n3_s4", level: "N3", order: 4, title: "时间节点・伴随变化与复合动词",
    goal: "拿捏「趁着・刚刚・每次・顺便・正当此时」时间节点、「ば〜ほど」与高频复合动词体态。",
    cards: [
      "n3_uchini", "n3_bakari", "n3_tabini", "n3_tsuideni", "n3_totanni", "n3_tokoroni", "n3_sue_ni", "n3_nitsurete",
      "n3_ba_hodo", "n3_teoku", "n3_teshimau", "n3_temiru", "n3_hajimeru", "n3_tsuzukeru",
      "n3_compound_verbs", "n3_kake",
    ],
  },
  {
    id: "n3_s5", level: "N3", order: 5, title: "倾向状态・判断推量与道理劝告",
    goal: "掌握各类状态后缀与「はず／わけ／ことになっている／べき／ことだ／しかない」等逻辑表达。",
    cards: [
      "n3_ppanashi", "n3_darake", "n3_gachi", "n3_gimi", "n3_habit_kotonishiteiru", "n3_koto_ni_natteiru",
      "n3_te_tamaranai", "n3_hazu", "n3_kamoshirenai", "n3_nichigainai", "n3_wakeda",
      "n3_partial_negation", "n3_cannot_afford", "n3_beki", "n3_koto_da", "n3_shika_nai", "n3_koto_wa_nai",
    ],
  },

  // ==================== N2 (3 stages, 24 cards) ====================
  {
    id: "n2_s1", level: "N2", order: 1, title: "正式书面介词与范围限定",
    goal: "打通 N2 商务公文最高频介词「に関して／をめぐって／を問わず／に沿って／を踏まえて／に限らず／のみならず／にしたがって」。",
    cards: [
      "n2_ni_kansuru", "n2_wo_megutte", "n2_wo_towazu", "n2_ni_sotte",
      "n2_wo_fumaete", "n2_ni_kagirazu", "n2_nomi_narazu", "n2_ni_shitagatte",
    ],
  },
  {
    id: "n2_s2", level: "N2", order: 2, title: "因果・反差转折与前后条件",
    goal: "精准辨析「ことから／につき／にもかかわらず／どころか／次第／以上は／うえで／からといって」等长难句逻辑骨架。",
    cards: [
      "n2_koto_kara", "n2_tsuki", "n2_ni_mo_kakawarazu", "n2_dokoro_ka",
      "n2_shidai", "n2_ijo_wa", "n2_ue_de", "n2_kara_to_itte",
    ],
  },
  {
    id: "n2_s3", level: "N2", order: 3, title: "情理判断・委婉拒绝与趋势收尾",
    goal: "攻克 N2 必考句尾「ざるを得ない／かねない vs かねる／に相違ない／ものだ／わけがない／一方だ vs ばかりだ」。",
    cards: [
      "n2_zaru_wo_enai", "n2_kanenai", "n2_kaneru", "n2_ni_souinai",
      "n2_mono_da", "n2_wake_ga_nai", "n2_ippou_da", "n2_bakari_da",
    ],
  },
  {
    id: "n2_s4", level: "N2", order: 4, title: "书面介词・立场与限定进阶",
    goal: "吃透「において／につけて／をきっかけに／に限って／にしては／にしても／としては／に代わって」精准语境。",
    cards: [
      "n2_ni_oite", "n2_ni_tsukete", "n2_wo_kikkake_ni", "n2_ni_kagitte",
      "n2_ni_shite_wa", "n2_ni_shite_mo", "n2_to_shite_wa", "n2_ni_kawatte",
    ],
  },
  {
    id: "n2_s5", level: "N2", order: 5, title: "进阶时机・前置条件与反向逻辑",
    goal: "掌握「際に／ことなく／抜きで／てはいられない／てこそ／てからでないと／としたら／にすぎない」。",
    cards: [
      "n2_sai_ni", "n2_koto_naku", "n2_nuki_de", "n2_te_wa_irarenai",
      "n2_te_koso", "n2_te_kara_de_nai_to", "n2_to_shitara", "n2_ni_sugi_nai",
    ],
  },
  {
    id: "n2_s6", level: "N2", order: 6, title: "预警・极难・程度与情绪句尾",
    goal: "打通「おそれがある／がたい／きれない／っぽい／てしかたがない／だけあって／ことだから／ものか」。",
    cards: [
      "n2_osore_ga_aru", "n2_gatai", "n2_kirenai", "n2_ppoi",
      "n2_te_shoganai", "n2_dake_atte", "n2_koto_da_kara", "n2_mono_ka",
    ],
  },
];

export const CONFUSION_SETS = [
  // N5 (6)
  {
    id: "c_n5_wa_ga", level: "N5", title: "は vs が（话题・主语・喜好对象）",
    tip: "「は」定大话题与对比；「が」引出新主语，且「好き／上手／ほしい」对象固定用「が」。",
    cards: ["n5_wa", "n5_ga", "n5_suki_kirai"],
  },
  {
    id: "c_n5_ni_de", level: "N5", title: "に vs で（存在地点・动作场所・手段原因）",
    tip: "静态「在某处」用「に」；动态「在某处做、用某工具、因某病、共几人」全用「で」。",
    cards: ["n5_ni_location", "n5_de_place", "n5_de_means", "n5_de_reason_scope"],
  },
  {
    id: "c_n5_ni_e_purpose", level: "N5", title: "に vs へ（方向・落脚点・移动目的）",
    tip: "「へ」重朝向方向感；「に」重到达落脚点、精确时刻及「去做什么」的目的。",
    cards: ["n5_ni_target", "n5_e", "n5_ni_iku", "n5_ni_time"],
  },
  {
    id: "c_n5_range_approx", level: "N5", title: "から／まで vs ごろ／ぐらい（范围与大概）",
    tip: "「から〜まで」管起止范围；「ごろ」只接大概时刻点，「ぐらい」只接大约时长/数量。",
    cards: ["n5_kara", "n5_made", "n5_kara_made", "n5_goro_gurai"],
  },
  {
    id: "c_n5_permission_duty", level: "N5", title: "许可・禁止・不必・必须四连",
    tip: "てもいい（可以）、てはいけない（不行）、なくてもいい（不必）、なければならない（必须）。",
    cards: ["n5_temoii", "n5_prohibition", "n5_not_necessary", "n5_obligation"],
  },
  {
    id: "c_n5_trans_intrans", level: "N5", title: "自动词 vs 他动词 & 变化「なる」",
    tip: "「が＋自动词」表自然状态变化；「を＋他动词」表人为动作；「ている」接自动词常表结果存续。",
    cards: ["n5_trans_intrans", "n5_naru", "n5_teiru"],
  },
  {
    id: "c_n5_desire_invite", level: "N5", title: "想做・想要与礼貌邀约（たい／ほしい／ましょうか／ませんか）",
    tip: "动词想做用「たい」，想要物品用「がほしい」；主动帮忙用「ましょうか」，委婉邀请用「ませんか」。",
    cards: ["n5_desire", "n5_hoshii", "n5_mashou_ka", "n5_masenka"],
  },
  {
    id: "c_n5_listing_compare", level: "N5", title: "列举与比较级（と／や〜など／より〜ほうが／一番）",
    tip: "完全列举用「と」，举例暗示还有用「や〜など」；两者对比「より〜ほうが」，三者以上用「一番」。",
    cards: ["n5_to", "n5_ya_nado", "n5_houga_comparison", "n5_ichiban"],
  },
  // N4 (8)
  {
    id: "c_n4_conditionals", level: "N4", title: "四大条件句（と／ば／たら／なら）",
    tip: "「と」必然规律；「ば」一般条件；「たら」做完后/万能假设；「なら」承接对方话题提建议。",
    cards: ["n4_to_condition", "n4_ba", "n4_tara", "n4_nara"],
  },
  {
    id: "c_n4_inference", level: "N4", title: "样态・传闻・推量（そうだ／ようだ／らしい）",
    tip: "词干+そうだ=亲眼看像要…；普通形+そうだ=听说；ようだ=主观感官像；らしい=依据消息/典型特征。",
    cards: ["n4_appearance_souda", "n4_hearsay_souda", "n4_inference_youda", "n4_inference_rashii", "n4_niyoruto"],
  },
  {
    id: "c_n4_giving", level: "N4", title: "授受关系（あげる／くれる／もらう／てほしい）",
    tip: "我给别人用「あげる」，别人给我用「くれる」，我请/承蒙别人帮我用「てもらう」。",
    cards: ["n4_teageru", "n4_tekureru", "n4_temorau", "n4_te_hoshii"],
  },
  {
    id: "c_n4_limit_deadline", level: "N4", title: "期限与限定（までに／だけ／しか／ほど／間に）",
    tip: "「までに」卡截止底线；「だけ」中性限定、「しか〜ない」嫌少；「ほど」表程度不及。",
    cards: ["n4_madeni", "n4_dake_shika", "n4_hodo", "n4_aida_ni"],
  },
  {
    id: "c_n4_decision_change", level: "N4", title: "决定・规定与习惯变化五连",
    tip: "「ことにする」自己决定，「ことになる」外部定下；「ようにする」努力做到，「ようになる/なくなる」能力习惯变化。",
    cards: ["n4_decision_kotonisuru", "n4_rule_kotoninaru", "n4_younisuru", "n4_youni_naru", "n4_naku_naru"],
  },
  {
    id: "c_n4_state_neg", level: "N4", title: "伴随否定与状态存续（ないで／ずに／てある／まま）",
    tip: "「ずに」是「ないで」的书面简练版；「てある」强调人为提前做好留着，「まま」强调原封未动。",
    cards: ["n4_naide", "n4_zuni", "n4_tearu", "n4_mama"],
  },
  {
    id: "c_n4_voices", level: "N4", title: "四大语态攻坚（可能形／受身形／使役形／使役受身形）",
    tip: "可能形表能力（对象常转が）；受身表被动；使役表让某人做；使役受身表被迫无奈做。",
    cards: ["n4_potential", "n4_passive", "n4_causative", "n4_causative_passive"],
  },
  {
    id: "c_n4_time_order", level: "N4", title: "动作先后・同时与趋向（てから／あとで／ながら／てくる・ていく）",
    tip: "「てから」先A后B紧扣；「ながら」一人同时；「てくる」过去至今变化，「ていく」今后继续。",
    cards: ["n4_tekara", "n4_atode", "n4_nagara_parallel", "n4_te_kuru_iku"],
  },
  // N3 (8)
  {
    id: "c_n3_compound_prep", level: "N3", title: "N3 五大核心复合介词（について／に対して／にとって／によって／として）",
    tip: "について=关于主题；に対して=针对对象；にとって=站在某立场；によって=凭借/因人而异；として=作为身份。",
    cards: ["n3_nitsuite", "n3_nitaishite", "n3_nitotte", "n3_niyotte", "n3_toshite"],
  },
  {
    id: "c_n3_purpose_cause", level: "N3", title: "目的与褒贬因果（ために vs ように / おかげで vs せいで）",
    tip: "可控意志动作目的用「ために」，不可控/可能/否定用「ように」；好结果归功「おかげで」，坏结果归咎「せいで」。",
    cards: ["n3_tameni", "n3_youni", "n3_okagede", "n3_seide"],
  },
  {
    id: "c_n3_aspect_verbs", level: "N3", title: "高频体态补助动词（ておく／てしまう／てみる／かける）",
    tip: "ておく=提前备好；てしまう=彻底做完/糟糕搞砸；てみる=试一试；かける=做到一半还没完。",
    cards: ["n3_teoku", "n3_teshimau", "n3_temiru", "n3_kake", "n3_compound_verbs"],
  },
  {
    id: "c_n3_concession", level: "N3", title: "进阶五组转折让步（ものの／わりに／くせに／ながら／と言っても）",
    tip: "ものの=虽说但书面；わりに=相比基准意外；くせに=明明却（责备）；と言っても=虽说其实有限。",
    cards: ["n3_monono", "n3_warini", "n3_kuseni", "n3_nagara_contrast", "n3_to_ittemo"],
  },
  {
    id: "c_n3_timing", level: "N3", title: "时间节点五连（うちに／ばかり／たびに／とたんに／ところに）",
    tip: "うちに=趁着还没变；ばかり=刚做完；たびに=每次都；とたんに=刚一…瞬间；ところに=正当节骨眼撞上。",
    cards: ["n3_uchini", "n3_bakari", "n3_tabini", "n3_totanni", "n3_tokoroni"],
  },
  {
    id: "c_n3_logic_advice", level: "N3", title: "逻辑推量与劝告（はず／わけ／べき／ことだ／しかない）",
    tip: "はず=按理应该；わけだ=难怪如此；べき=道义应当；ことだ=过来人忠告；しかない=别无选择只好。",
    cards: ["n3_hazu", "n3_wakeda", "n3_beki", "n3_koto_da", "n3_shika_nai"],
  },
  {
    id: "c_n3_tendency_suffix", level: "N3", title: "状态后缀与倾向四连（っぱなし／だらけ／がち／気味）",
    tip: "っぱなし=放任不管；だらけ=满是脏乱/错误；がち=动辄容易；気味=略微感觉有点。",
    cards: ["n3_ppanashi", "n3_darake", "n3_gachi", "n3_gimi"],
  },
  {
    id: "c_n3_reason_negation", level: "N3", title: "否定辨析与推量程度（わけではない／わけにはいかない／ことはない／かもしれない／に違いない）",
    tip: "わけではない=并非；わけにはいかない=情理不容；ことはない=没必要；かもしれない=也许；に違いない=必定。",
    cards: ["n3_partial_negation", "n3_cannot_afford", "n3_koto_wa_nai", "n3_kamoshirenai", "n3_nichigainai"],
  },
  // N2 (4)
  {
    id: "c_n2_formal_prep", level: "N2", title: "N2 商务书面介词五连（に関して／をめぐって／に沿って／を踏まえて／を問わず）",
    tip: "に関して=关于主题；をめぐって=围绕争议焦点；に沿って=沿着方针；を踏まえて=基于前提决策；を問わず=不论条件。",
    cards: ["n2_ni_kansuru", "n2_wo_megutte", "n2_ni_sotte", "n2_wo_fumaete", "n2_wo_towazu"],
  },
  {
    id: "c_n2_scope_contrast", level: "N2", title: "范围扩大与强烈反差（に限らず／のみならず／どころか／にもかかわらず／からといって）",
    tip: "に限らず/のみならず=不仅限于（同向扩大）；どころか=别说反而（反向升级）；にもかかわらず=尽管却；からといって=虽说但不能。",
    cards: ["n2_ni_kagirazu", "n2_nomi_narazu", "n2_dokoro_ka", "n2_ni_mo_kakawarazu", "n2_kara_to_itte"],
  },
  {
    id: "c_n2_sequence_premise", level: "N2", title: "顺序前提与依据四连（次第／うえで／以上は／ことから／につき／にしたがって）",
    tip: "次第=一…就立即（ます干）；たうえで=慎重做完再；以上は=既然就必须；ことから=由此可见/由来；につき=公告因故。",
    cards: ["n2_shidai", "n2_ue_de", "n2_ijo_wa", "n2_koto_kara", "n2_tsuki", "n2_ni_shitagatte"],
  },
  {
    id: "c_n2_judgment_endings", level: "N2", title: "N2 核心句尾大辨析（かねない vs かねる / 一方だ vs ばかりだ / ざるを得ない / わけがない）",
    tip: "かねない=担忧坏后果，かねる=委婉拒绝；一方だ=好坏单向持续，ばかりだ=愈发恶化；ざるを得ない=迫不得已；わけがない=绝不可能。",
    cards: ["n2_kanenai", "n2_kaneru", "n2_zaru_wo_enai", "n2_wake_ga_nai", "n2_mono_da", "n2_ni_souinai", "n2_ippou_da", "n2_bakari_da"],
  },
  {
    id: "c_n2_oite_kikkake", level: "N2", title: "书面场所・契机与替代（において／をきっかけに／に代わって／際に）",
    tip: "において=在某领域场合；をきっかけに=以某事为转折契机；に代わって=代表或取代；際に=正式之际。",
    cards: ["n2_ni_oite", "n2_wo_kikkake_ni", "n2_ni_kawatte", "n2_sai_ni"],
  },
  {
    id: "c_n2_stance_kagitte", level: "N2", title: "立场・反差与偏偏（としては vs にしては vs だけあって vs に限って）",
    tip: "としては=站在某立场；にしては=超出预期反差；だけあって=名副其实夸赞；に限って=偏偏出事或唯独信任。",
    cards: ["n2_to_shite_wa", "n2_ni_shite_wa", "n2_dake_atte", "n2_ni_kagitte", "n2_koto_da_kara"],
  },
  {
    id: "c_n2_time_logic", level: "N2", title: "条件门槛与省略（てこそ vs てからでないと / ことなく vs 抜きで / としたら vs にしても）",
    tip: "てこそ=配肯定感悟；てからでないと=配否定前置门槛；ことなく接动词，抜きで接名词；としたら假设，にしても让步。",
    cards: ["n2_te_koso", "n2_te_kara_de_nai_to", "n2_koto_naku", "n2_nuki_de", "n2_to_shitara", "n2_ni_shite_mo"],
  },
  {
    id: "c_n2_degree_emotion", level: "N2", title: "风险・极难・程度与情绪句尾（おそれがある／がたい／きれない／っぽい／てしかたがない／ものか／にすぎない）",
    tip: "がたい=心理难做到，きれない=量太大做不完，っぽい=像/易…；てはいられない=坐不住，ものか=绝不，にすぎない=只不过。",
    cards: ["n2_osore_ga_aru", "n2_gatai", "n2_kirenai", "n2_ppoi", "n2_te_shoganai", "n2_te_wa_irarenai", "n2_mono_ka", "n2_ni_sugi_nai", "n2_ni_tsukete"],
  },
  // --- v69: +4 high-utility N5/N4/N3 confusion drills (total 36) ---
  {
    id: "c_n5_toki_maeni", level: "N5", title: "时间前后与礼貌劝阻（とき vs 前に / ないでください vs てはいけません）",
    tip: "行くとき=去之前/途中，行ったとき=到了之后；ないでください=温柔请求不要，てはいけません=规则硬禁止。",
    cards: ["n5_toki", "n5_maeni", "n5_naide_kudasai", "n5_prohibition", "n5_demo"],
  },
  {
    id: "c_n4_mieru_garu_noni", level: "N4", title: "感官・心理与用途辨析（見える vs 可能形 / たがる / のに用途 vs 转折 / たばかり）",
    tip: "見える/聞こえる=自然感官，見られる=有条件能看；第三人称想做用たがる；のに接便利/耗时表用途；たばかり=主观刚不久。",
    cards: ["n4_mieru_kikoeru", "n4_potential", "n4_garu", "n4_noni_purpose", "n4_noni", "n4_tabakari"],
  },
  {
    id: "c_n3_bahodo_tatoe", level: "N3", title: "正比例加深与强让步（ば〜ほど vs につれて / たとえ〜ても vs としても）",
    tip: "ば〜ほど=动作越深入效果越强，につれて=随时间趋势同步变；たとえ〜ても情感决心最强，としても偏理性假设。",
    cards: ["n3_ba_hodo", "n3_nitsurete", "n3_tatoe_temo", "n3_toshitemo"],
  },
  {
    id: "c_n3_koso_sae_kurai", level: "N3", title: "焦点强调与程度副助词（こそ vs さえ vs くらい）",
    tip: "こそ=正面锁死唯一焦点（正是/这次一定）；さえ=极端举例（连…都）；くらい=夸张程度或轻描淡写底线（至少这点）。",
    cards: ["n3_koso", "n3_sae", "n3_kurai_extent"],
  },
  // --- v82: +6 high-frequency N5/N4/N3 confusion drills (total 42) ---
  {
    id: "c_n5_cause_contrast", level: "N5", title: "原因・转折与观点推量（から vs が／けど / と思う / でしょう）",
    tip: "から接主观原因常配建议；が／けど表转折或礼貌铺垫；と思う表个人看法；でしょう表温和推测或确认。",
    cards: ["n5_kara_reason", "n5_ga_contrast", "n5_to_omou", "n5_deshou"],
  },
  {
    id: "c_n5_nominal_ability", level: "N5", title: "名词化・能力・经历与打算（のは・のが / ことができる / たことがある / つもり）",
    tip: "动词+の才能当主宾语；ことができる表能力/允许；たことがある表经历；つもりだ表明确计划打算。",
    cards: ["n5_no_nominalize", "n5_ability", "n5_experience", "n5_tsumori"],
  },
  {
    id: "c_n4_reason_concession", level: "N4", title: "原因・遗憾转折与列举（ので / のに / ても / し / て原因）",
    tip: "ので偏客观礼貌原因；のに带意外遗憾；ても表即使让步；し列举多重理由；て形表自然情绪原因。",
    cards: ["n4_node", "n4_noni", "n4_temo", "n4_shi", "n4_te_reason"],
  },
  {
    id: "c_n4_quote_advice", level: "N4", title: "引用・嵌入式疑问与建议（と引用 / という / かどうか / ほうがいい / といい）",
    tip: "と引用原话；という解释名称；かどうか嵌「是否」；ほうがいい对比劝告；といい祝愿或温和建议。",
    cards: ["n4_quotation", "n4_to_iu", "n4_kadouka", "n4_hougaii", "n4_to_ii"],
  },
  {
    id: "c_n3_scope_basis", level: "N3", title: "跨度・依据・替代与比例（にかけて・にわたって / を基に / とおりに / の代わりに / に応じて / に比べて）",
    tip: "を基に=以此为素材再创作，とおりに=原样照做；の代わりに=替代或补偿；に応じて=随标准调整；に比べて=对比差距。",
    cards: ["n3_nikakete_niwatatte", "n3_womotoni", "n3_toori_ni", "n3_kawarini", "n3_nioujite", "n3_nikurabete"],
  },
  {
    id: "c_n3_addition_limit", level: "N3", title: "递进列举与限定（だけでなく / うえに / をはじめ / に限り / 限り / 末に）",
    tip: "だけでなく=不仅A还B，うえに=同向叠加（好上加好/雪上加霜）；をはじめ=以…为首；に限り=仅限该对象；末に=历经周折终于。",
    cards: ["n3_dake_de_naku", "n3_ueni", "n3_wohajime", "n3_nikagiri", "n3_kagiri", "n3_sue_ni"],
  },
];

const LEVELS = ["N5", "N4", "N3", "N2"];
const VIEWS = [
  ["stages", "21 阶路线"],
  ["confusion", "易混辨析（42 组）"],
  ["exam", "模考与专项"],
];

export function setupCurriculum({
  el, button, links, getProgress, canStart, openCard, startCardPractice, startStagePractice,
  startConfusionDrill, startMockExam, startStarDrill, startJlptExam, startListeningDrill,
  startKeigoDrill, openKeigoReference, startCounterDrill, openCounterReference,
  startAdverbDrill, openAdverbReference, startThemePack, themePacks = [],
  getExamHistory, speakText,
}) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("path-dialog");
  const viewTabs = $("path-views");
  const levelTabs = $("path-levels");
  const nextBox = $("path-next-card");
  const stagesEl = $("path-stages");
  const extraEl = $("path-extra");
  let activeView = "stages";
  let activeLevel = "N5";
  let progress = null;
  let request = 0;

  function linkById() {
    return new Map(links().map((entry) => [entry.card.id, entry]));
  }

  function stageHasMode(stageLinks, modeName) {
    return stageLinks.some(({ catalog }) =>
      [...catalog.values()].flat().some((entry) => entry.mode === modeName));
  }

  function render() {
    const byId = linkById();
    const canGo = canStart();

    if (viewTabs) {
      viewTabs.replaceChildren(...VIEWS.map(([key, label]) => {
        const tab = button(label);
        tab.dataset.pathView = key;
        tab.setAttribute("aria-pressed", String(key === activeView));
        tab.addEventListener("click", () => {
          activeView = key;
          render();
        });
        return tab;
      }));
    }

    const isExam = activeView === "exam";
    levelTabs.hidden = isExam;
    nextBox.hidden = activeView !== "stages";
    stagesEl.hidden = activeView !== "stages";
    if (extraEl) {
      extraEl.hidden = activeView === "stages";
      if (activeView === "stages") extraEl.replaceChildren();
    }

    // Level tabs with live mastery counts
    const tabs = LEVELS.map((lv) => {
      const lvStages = CURRICULUM_STAGES.filter((s) => s.level === lv);
      const lvCards = lvStages.flatMap((s) => s.cards).map((id) => byId.get(id)).filter(Boolean);
      const masteredCount = progress
        ? lvCards.filter((entry) => grammarStatus(entry.mastery, progress) === "已掌握").length
        : 0;
      const label = progress ? `${lv}（${masteredCount}/${lvCards.length}）` : `${lv}（${lvCards.length} 卡）`;
      const tab = button(label);
      tab.dataset.pathLevel = lv;
      tab.setAttribute("aria-pressed", String(lv === activeLevel));
      tab.addEventListener("click", () => {
        activeLevel = lv;
        render();
      });
      return tab;
    });
    levelTabs.replaceChildren(...tabs);

    if (activeView === "confusion" && extraEl) {
      const sets = CONFUSION_SETS.filter((s) => s.level === activeLevel);
      extraEl.replaceChildren(...sets.map((set) => {
        const setLinks = set.cards.map((id) => byId.get(id)).filter(Boolean);
        const box = el("section", "path-stage");
        box.dataset.confusionId = set.id;
        box.append(
          el("h3", "", set.title),
          el("p", "confusion-tip", set.tip),
        );
        const pair = findMinimalPair(setLinks.map((e) => e.card));
        if (pair) {
          const contrast = el("div", "confusion-pair-strip");
          for (const side of [pair.a, pair.b]) {
            const row = el("div", "confusion-pair-item");
            const top = el("div", "confusion-pair-top");
            const jp = el("span", "jp-text", side.jp);
            jp.lang = "ja";
            top.append(jp);
            if (speakText) {
              const spk = button("听", "btn vocab-example-play");
              spk.addEventListener("click", () => speakText(side.jp));
              top.append(spk);
            }
            row.append(top, el("small", "confusion-pair-zh", side.zh));
            contrast.append(row);
          }
          box.append(contrast);
        }
        const chips = el("div", "path-card-grid");
        for (const entry of setLinks) {
          const st = progress ? grammarStatus(entry.mastery, progress) : "未练";
          const chip = button(entry.card.title, "btn path-card-chip");
          chip.lang = "ja";
          chip.dataset.grammarId = entry.card.id;
          chip.dataset.status = st;
          chip.addEventListener("click", () => {
            dialog.close();
            openCard(entry.card.id, $("path-open"));
          });
          chips.append(chip);
        }
        const actions = el("div", "path-stage-actions");
        const drill = button("混合盲测（10 题）", "btn btn-primary");
        drill.dataset.confusionDrill = set.id;
        drill.disabled = !canGo || !setLinks.length;
        drill.addEventListener("click", async () => {
          if (await startConfusionDrill?.(set, setLinks)) {
            dialog.close();
            $("leave-review").focus({ preventScroll: true });
          }
        });
        actions.append(drill);
        box.append(chips, actions);
        return box;
      }));
      return;
    }

    if (activeView === "exam" && extraEl) {
      const options = [
        { key: "N5", title: "N5 阶段综合小测", desc: "检验基础格助词、高频日常动词与入门对话掌控力（12 题）" },
        { key: "N4", title: "N4 阶段综合小测", desc: "检验条件句、授受、推量、可能/被动/使役与 3 轮对话（12 题）" },
        { key: "N3", title: "N3 阶段综合小测", desc: "检验复合介词、进阶转折让步、时间节点与职场沟通（12 题）" },
        { key: "N2", title: "N2 阶段综合小测", desc: "检验 N2 商务书面介词、逻辑转折、委婉拒绝与情理句尾（12 题）" },
        { key: "ALL", title: "N5–N2 全级混合小测", desc: "跨四级综合抽题：3 语块 + 3 助词 + 3 活用 + 3 情景对话（12 题）" },
      ];
      const grid = el("div", "exam-grid");
      for (const opt of options) {
        const card = el("section", "path-stage exam-card");
        card.append(
          el("h3", "", opt.title),
          el("p", "path-stage-goal", opt.desc),
        );
        const start = button("开始 12 题综合测验", "btn btn-primary");
        start.dataset.mockExam = opt.key;
        start.disabled = !canGo;
        start.addEventListener("click", async () => {
          if (await startMockExam?.(opt.key)) {
            dialog.close();
            $("leave-review").focus({ preventScroll: true });
          }
        });
        card.append(start);
        grid.append(card);
      }

      // JLPT ★ Star-Order Special Drills + 14-question Full 5-Dimension JLPT Mock Exam
      const jlptBox = el("section", "path-stage jlpt-box");
      jlptBox.append(
        el("h3", "", "JLPT 专项：★ 星号语序排列 & 五维全真模考"),
        el("p", "path-stage-goal", "★ 星号排列专攻 JLPT 最易失分的「文の組み立て」（10 题）；五维全真模考含助词 + 活用 + ★星号排序 + 对话 + 2 篇短文完形（14 题）。"),
      );
      const starRow = el("div", "path-stage-actions");
      for (const lv of ["N5", "N4", "N3", "N2"]) {
        const starBtn = button(`${lv} ★星号排序（10 题）`, "btn");
        starBtn.dataset.starDrill = lv;
        starBtn.disabled = !canGo;
        starBtn.addEventListener("click", async () => {
          if (await startStarDrill?.(lv)) {
            dialog.close();
            $("leave-review").focus({ preventScroll: true });
          }
        });
        starRow.append(starBtn);
      }
      const timedLabel = el("label", "voice-auto jlpt-timed-option");
      const timedCheck = el("input");
      timedCheck.type = "checkbox";
      timedCheck.id = "jlpt-timed-toggle";
      timedLabel.append(timedCheck, el("span", "", "开启考场倒计时（14 题限时 12 分钟，交卷统计用时）"));

      const fullRow = el("div", "path-stage-actions");
      for (const lv of ["N5", "N4", "N3", "N2"]) {
        const fullBtn = button(`${lv} 五维全真模考（14 题）`, "btn btn-primary");
        fullBtn.dataset.jlptExam = lv;
        fullBtn.disabled = !canGo;
        fullBtn.addEventListener("click", async () => {
          if (await startJlptExam?.(lv, false, { timed: timedCheck.checked })) {
            dialog.close();
            $("leave-review").focus({ preventScroll: true });
          }
        });
        fullRow.append(fullBtn);
      }
      jlptBox.append(starRow, timedLabel, fullRow);

      // Listening Comprehension (blind audio -> meaning) drill
      const listenBox = el("section", "path-stage listening-box");
      listenBox.append(
        el("h3", "", "情景听辨实战（盲听选意 · 摆脱看汉字依赖）"),
        el("p", "path-stage-goal", "先只听自然日语原声（支持 0.72× 慢读重播），从 4 个情景译文中选出听到的意思；交卷后揭晓全注音日文并支持点词即查（10 题）。"),
      );
      const listenRow = el("div", "path-stage-actions");
      for (const lv of ["N5", "N4", "N3", "N2", "ALL"]) {
        const lBtn = button(lv === "ALL" ? "四级混合盲听（10 题）" : `${lv} 情景听辨（10 题）`, "btn");
        lBtn.dataset.listeningDrill = lv;
        lBtn.disabled = !canGo;
        lBtn.addEventListener("click", async () => {
          if (await startListeningDrill?.(lv)) {
            dialog.close();
            $("leave-review").focus({ preventScroll: true });
          }
        });
        listenRow.append(lBtn);
      }
      listenBox.append(listenRow);

      // Keigo Practical Dojo (v50)
      const keigoBox = el("section", "path-stage keigo-box");
      keigoBox.append(
        el("h3", "", "敬语实战道场（尊敬语 vs 自谦语 · 36 题高频避坑）"),
        el("p", "path-stage-goal", "专治中国人最容易搞反的「把尊敬语用到自己身上 / 双重敬语」陷阱，覆盖职场汇报、邮件、面试与旅游点餐。"),
      );
      const keigoRow = el("div", "path-stage-actions");
      const keigoRefBtn = button("14 组特殊敬语对照表", "btn");
      keigoRefBtn.dataset.action = "open-keigo-ref";
      keigoRefBtn.addEventListener("click", () => {
        dialog.close();
        openKeigoReference?.();
      });
      const keigoStartBtn = button("开始 12 题敬语实战", "btn btn-primary");
      keigoStartBtn.dataset.action = "start-keigo-drill";
      keigoStartBtn.disabled = !canGo;
      keigoStartBtn.addEventListener("click", async () => {
        if (await startKeigoDrill?.()) {
          dialog.close();
          $("leave-review").focus({ preventScroll: true });
        }
      });
      keigoRow.append(keigoRefBtn, keigoStartBtn);
      keigoBox.append(keigoRow);

      // Counters & Dates Reading Dojo (v55)
      const counterBox = el("section", "path-stage counter-box");
      counterBox.append(
        el("h3", "", "量词・日期・时间读音道场（40 题促音/浊音避坑）"),
        el("p", "path-stage-goal", "专攻「四日よっか / 八日ようか / 三本さんぼん / 三階さんがい / 一冊いっさつ」等一开口就卡壳的量词搭配与读音雷区。"),
      );
      const counterRow = el("div", "path-stage-actions");
      const counterRefBtn = button("12 组量词音变速查表", "btn");
      counterRefBtn.dataset.action = "open-counter-ref";
      counterRefBtn.addEventListener("click", () => {
        dialog.close();
        openCounterReference?.();
      });
      const counterStartBtn = button("开始 12 题量词特训", "btn btn-primary");
      counterStartBtn.dataset.action = "start-counter-drill";
      counterStartBtn.disabled = !canGo;
      counterStartBtn.addEventListener("click", async () => {
        if (await startCounterDrill?.()) {
          dialog.close();
          $("leave-review").focus({ preventScroll: true });
        }
      });
      counterRow.append(counterRefBtn, counterStartBtn);
      counterBox.append(counterRow);

      // High-Frequency Adverbs & Onomatopoeia Dojo (v56)
      const adverbBox = el("section", "path-stage adverb-box");
      adverbBox.append(
        el("h3", "", "高频副词与拟态词道场（36 题地道表达辨析）"),
        el("p", "path-stage-goal", "集中打透「しっかり/すっかり/うっかり/がっかり」八兄弟、「せっかく/わざわざ/わざと」与否定呼应副词。"),
      );
      const adverbRow = el("div", "path-stage-actions");
      const adverbRefBtn = button("6 组易混副词速查表", "btn");
      adverbRefBtn.dataset.action = "open-adverb-ref";
      adverbRefBtn.addEventListener("click", () => {
        dialog.close();
        openAdverbReference?.();
      });
      const adverbStartBtn = button("开始 12 题副词特训", "btn btn-primary");
      adverbStartBtn.dataset.action = "start-adverb-drill";
      adverbStartBtn.disabled = !canGo;
      adverbStartBtn.addEventListener("click", async () => {
        if (await startAdverbDrill?.()) {
          dialog.close();
          $("leave-review").focus({ preventScroll: true });
        }
      });
      adverbRow.append(adverbRefBtn, adverbStartBtn);
      adverbBox.append(adverbRow);

      // 5 Real-Life Scenario Theme Packs (v54)
      const themeBox = el("section", "path-stage theme-packs-box");
      themeBox.append(
        el("h3", "", "真实情景主题包（单句 + 对话 + 短文一站串刷）"),
        el("p", "path-stage-goal", "按真实生活或出行目标挑一个主题，12 题自动串联该场景下的助词、动词、语块、对话与短文完形。"),
      );
      const themeGrid = el("div", "theme-pack-grid");
      for (const packDef of themePacks) {
        const btn = button("", "btn theme-pack-btn");
        btn.dataset.themePack = packDef.id;
        btn.disabled = !canGo;
        btn.append(el("strong", "", packDef.title), el("small", "theme-pack-desc", packDef.desc));
        btn.addEventListener("click", async () => {
          if (await startThemePack?.(packDef.id)) {
            dialog.close();
            $("leave-review").focus({ preventScroll: true });
          }
        });
        themeGrid.append(btn);
      }
      themeBox.append(themeGrid);

      const history = getExamHistory?.() || [];
      const historyBox = el("section", "path-stage");
      historyBox.append(el("h3", "", "历史模考成绩走势"));
      if (!history.length) {
        historyBox.append(el("p", "path-stage-goal", "完成任意一次综合小测或五维全真模考后，这里会自动记录你的分数走势。"));
      } else {
        const list = el("ul", "exam-history-list");
        for (const rec of history.slice(0, 8)) {
          const li = el("li");
          const day = (rec.at || "").slice(5, 10);
          li.append(
            el("span", "exam-history-title", `${rec.title}（${day}）`),
            el("strong", "exam-history-score", `${rec.pct}% · ${rec.correct}/${rec.total}`),
          );
          list.append(li);
        }
        historyBox.append(list);
      }

      extraEl.replaceChildren(grid, jlptBox, listenBox, keigoBox, counterBox, adverbBox, themeBox, historyBox);
      return;
    }

    // Recommend next card within active level (prioritize earliest 需加强, else earliest 未练/练习中)
    const activeStages = CURRICULUM_STAGES.filter((s) => s.level === activeLevel);
    let recommended = null;
    let firstUnmastered = null;
    for (const stage of activeStages) {
      for (const id of stage.cards) {
        const entry = byId.get(id);
        if (!entry) continue;
        const st = progress ? grammarStatus(entry.mastery, progress) : "未练";
        if (st === "需加强" && !recommended) {
          recommended = { stage, entry, status: st };
          break;
        }
        if (st !== "已掌握" && !firstUnmastered) {
          firstUnmastered = { stage, entry, status: st };
        }
      }
      if (recommended) break;
    }
    const pick = recommended || firstUnmastered;
    nextBox.replaceChildren();
    if (pick) {
      const { stage, entry, status } = pick;
      const kicker = status === "需加强" ? "优先巩固薄弱点" : "推荐下一步学习";
      const head = el("div", "path-next-head");
      head.append(
        el("small", "", `${kicker} · ${stage.level} 第 ${stage.order} 阶`),
        el("strong", "jp-text", entry.card.title),
        el("span", "", entry.card.summary),
      );
      const acts = el("div", "library-actions");
      const viewBtn = button("先看语法卡");
      viewBtn.dataset.action = "path-next-card";
      viewBtn.addEventListener("click", () => {
        dialog.close();
        openCard(entry.card.id, $("path-open"));
      });
      const drillBtn = button("立刻开练", "btn btn-primary");
      drillBtn.dataset.action = "path-next-practice";
      drillBtn.disabled = !canGo || !entry.catalog.size;
      drillBtn.addEventListener("click", async () => {
        if (await startCardPractice(entry, progress)) {
          dialog.close();
          $("leave-review").focus({ preventScroll: true });
        }
      });
      acts.append(viewBtn, drillBtn);
      nextBox.append(head, acts);
      nextBox.hidden = false;
    } else {
      const done = el("p", "path-all-done", `${activeLevel} 全部 ${activeStages.length} 阶语法已掌握！可切到下一级别或点任意阶段复习。`);
      nextBox.append(done);
      nextBox.hidden = false;
    }

    // Render 5 stages for activeLevel
    const cards = activeStages.map((stage) => {
      const stageLinks = stage.cards.map((id) => byId.get(id)).filter(Boolean);
      const statuses = stageLinks.map((entry) => progress ? grammarStatus(entry.mastery, progress) : "未练");
      const masteredCount = statuses.filter((s) => s === "已掌握").length;
      const weakCount = statuses.filter((s) => s === "需加强").length;
      const box = el("section", "path-stage");
      box.dataset.stageId = stage.id;

      const header = el("div", "path-stage-head");
      const titleWrap = el("div");
      titleWrap.append(
        el("h3", "", `第 ${stage.order} 阶 · ${stage.title}`),
        el("p", "path-stage-goal", stage.goal),
      );
      const statusText = masteredCount === stageLinks.length && stageLinks.length
        ? "已通关"
        : weakCount > 0 ? `需加强 ${weakCount}` : `${masteredCount} / ${stageLinks.length} 已掌握`;
      const badge = el("span", "grammar-mastery", statusText);
      badge.dataset.status = masteredCount === stageLinks.length && stageLinks.length
        ? "已掌握" : weakCount > 0 ? "需加强" : "练习中";
      header.append(titleWrap, badge);

      const meter = el("meter");
      meter.max = stageLinks.length || 1;
      meter.value = masteredCount;
      meter.setAttribute("aria-label", `${stage.title}掌握进度`);

      const chips = el("div", "path-card-grid");
      for (let i = 0; i < stageLinks.length; i += 1) {
        const entry = stageLinks[i];
        const st = statuses[i];
        const chip = button(entry.card.title, "btn path-card-chip");
        chip.lang = "ja";
        chip.dataset.grammarId = entry.card.id;
        chip.dataset.status = st;
        chip.title = `${entry.card.title}（${st}）：${entry.card.summary}`;
        chip.addEventListener("click", () => {
          dialog.close();
          openCard(entry.card.id, $("path-open"));
        });
        chips.append(chip);
      }

      const actions = el("div", "path-stage-actions");
      const allBtn = button("本阶通关练（8 题）", "btn btn-primary");
      allBtn.dataset.stageDrill = stage.id;
      allBtn.disabled = !canGo || !stageLinks.length;
      allBtn.addEventListener("click", async () => {
        if (await startStagePractice(stage, stageLinks, "")) {
          dialog.close();
          $("leave-review").focus({ preventScroll: true });
        }
      });
      actions.append(allBtn);
      if (stageHasMode(stageLinks, "particles")) {
        const pBtn = button("只练本阶助词/介词", "btn library-mode-btn");
        pBtn.dataset.stageParticles = stage.id;
        pBtn.disabled = !canGo;
        pBtn.addEventListener("click", async () => {
          if (await startStagePractice(stage, stageLinks, "particles")) {
            dialog.close();
            $("leave-review").focus({ preventScroll: true });
          }
        });
        actions.append(pBtn);
      }
      if (stageHasMode(stageLinks, "conjugation")) {
        const vBtn = button("只练本阶活用", "btn library-mode-btn");
        vBtn.dataset.stageConjugation = stage.id;
        vBtn.disabled = !canGo;
        vBtn.addEventListener("click", async () => {
          if (await startStagePractice(stage, stageLinks, "conjugation")) {
            dialog.close();
            $("leave-review").focus({ preventScroll: true });
          }
        });
        actions.append(vBtn);
      }

      box.append(header, meter, chips, actions);
      return box;
    });
    stagesEl.replaceChildren(...cards);
  }

  async function refresh() {
    if (!dialog.open) return;
    const id = ++request;
    try {
      const nextProgress = await getProgress();
      if (id !== request || !dialog.open) return;
      progress = nextProgress;
      render();
    } catch {
      render();
    }
  }

  function open(preferredLevel, preferredView = "stages") {
    if (LEVELS.includes(preferredLevel)) activeLevel = preferredLevel;
    if (VIEWS.some(([k]) => k === preferredView)) activeView = preferredView;
    dialog.showModal();
    render();
    void refresh();
  }

  dialog.addEventListener("close", () => {
    ++request;
    if (!$("leave-review").hidden && document.activeElement === $("leave-review")) return;
    $("path-open")?.focus({ preventScroll: true });
  });

  return {
    open,
    refresh,
    updateNavigation() {
      if (dialog.open) render();
    },
  };
}
