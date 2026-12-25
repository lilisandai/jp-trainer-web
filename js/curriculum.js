import { grammarStatus } from "./grammar.js";

export const CURRICULUM_STAGES = [
  // ==================== N5 (5 stages, 49 cards) ====================
  {
    id: "n5_s1", level: "N5", order: 1, title: "句子骨架与基础格助词",
    goal: "分清话题「は」、主语「が」、宾语「を」、喜好对象与存在表达。",
    cards: ["n5_wa", "n5_ga", "n5_wo", "n5_suki_kirai", "n5_no", "n5_mo", "n5_to", "n5_ya_nado", "n5_exist_place"],
  },
  {
    id: "n5_s2", level: "N5", order: 2, title: "时间・地点・方向与范围助词",
    goal: "彻底理顺「に／で／へ」「から／まで」、移动目的与原因范围「で」。",
    cards: [
      "n5_ni_time", "n5_ni_location", "n5_ni_target", "n5_ni_iku", "n5_e", "n5_de_place",
      "n5_de_means", "n5_de_reason_scope", "n5_kara", "n5_made", "n5_kara_made", "n5_goro_gurai",
    ],
  },
  {
    id: "n5_s3", level: "N5", order: 3, title: "动词・形容词核心变形与连接",
    goal: "打牢ます・た・ない、形容词并列变化与最常用的原因/转折/先后连接。",
    cards: [
      "n5_masu", "n5_ta", "n5_nai", "n5_adj_te", "n5_naru",
      "n5_te", "n5_maeni", "n5_kara_reason", "n5_ga_contrast",
    ],
  },
  {
    id: "n5_s4", level: "N5", order: 4, title: "て形家族与许可・禁止・义务",
    goal: "掌握日常最高频的请求、进行态、允许、禁止、不必、必须与提议。",
    cards: [
      "n5_tekudasai", "n5_teiru", "n5_temoii", "n5_prohibition",
      "n5_not_necessary", "n5_obligation", "n5_tari", "n5_mashou_ka",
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

  // ==================== N4 (5 stages, 55 cards) ====================
  {
    id: "n4_s1", level: "N4", order: 1, title: "条件句与原因・转折・时间段",
    goal: "攻克四大条件句「と／ば／たら／なら」、祝愿建议「といい／ばいい」及转折时间段。",
    cards: [
      "n4_to_condition", "n4_ba", "n4_to_ii", "n4_tara", "n4_nara", "n4_node", "n4_noni",
      "n4_temo", "n4_shi", "n4_tekara", "n4_atode", "n4_nagara_parallel", "n4_aida_ni",
    ],
  },
  {
    id: "n4_s2", level: "N4", order: 2, title: "动词核心语态与礼貌请求",
    goal: "系统通关可能、被动、使役、使役被动、意向、命令禁止与基础敬语。",
    cards: [
      "n4_potential", "n4_passive", "n4_causative", "n4_causative_passive",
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
      "n4_tearu", "n4_mama", "n4_naide", "n4_zuni", "n4_sugiru", "n4_yasui_nikui",
      "n4_tokoroda", "n4_decision_kotonisuru", "n4_rule_kotoninaru",
      "n4_younisuru", "n4_youni_naru", "n4_naku_naru", "n4_koto_ga_aru_sometimes",
    ],
  },
  {
    id: "n4_s5", level: "N4", order: 5, title: "样态・传闻・推量・解释与限定副助词",
    goal: "区分「そうだ／ようだ／らしい」，用好口语解释「んです」与程度限定副助词。",
    cards: [
      "n4_appearance_souda", "n4_niyoruto", "n4_hearsay_souda", "n4_inference_youda",
      "n4_inference_rashii", "n4_n_desu", "n4_te_yokatta", "n4_madeni",
      "n4_dake_shika", "n4_hodo", "n4_indefinite_ka_demo",
    ],
  },

  // ==================== N3 (5 stages, 60 cards) ====================
  {
    id: "n3_s1", level: "N3", order: 1, title: "核心复合助词（主题・对象・立场・手段）",
    goal: "精辨 N3 最高频书面与职场「高级介词」，理清关于、针对、立场、媒介与替代。",
    cards: [
      "n3_nitsuite", "n3_niyotte", "n3_nitaishite", "n3_nitotte", "n3_toshite",
      "n3_wotooshite", "n3_wochuushinni", "n3_womotoni", "n3_kawarini",
    ],
  },
  {
    id: "n3_s2", level: "N3", order: 2, title: "跨度・限定・列举与程度副助词",
    goal: "掌握时间空间跨度、比较基准、代表列举以及递进强调「さえ／だけでなく／うえに」。",
    cards: [
      "n3_madeni", "n3_nikakete_niwatatte", "n3_nikagiri", "n3_nikurabete",
      "n3_nioujite", "n3_wohajime", "n3_sae", "n3_dake_de_naku", "n3_ueni",
    ],
  },
  {
    id: "n3_s3", level: "N3", order: 3, title: "因果・目的与进阶转折让步",
    goal: "精准驾驭褒贬因果、可控/不可控目的，以及五组细微语感不同的转折让步。",
    cards: [
      "n3_okagede", "n3_seide", "n3_tameni", "n3_youni", "n3_kara_niwa", "n3_nagara_contrast",
      "n3_monono", "n3_warini", "n3_kuseni", "n3_toshitemo", "n3_to_ittemo", "n3_ippo_de",
    ],
  },
  {
    id: "n3_s4", level: "N3", order: 4, title: "时间节点・伴随变化与复合动词",
    goal: "拿捏「趁着・刚刚・每次・顺便・正当此时」时间节点与高频复合动词体态。",
    cards: [
      "n3_uchini", "n3_bakari", "n3_tabini", "n3_tsuideni", "n3_totanni", "n3_tokoroni", "n3_nitsurete",
      "n3_teoku", "n3_teshimau", "n3_temiru", "n3_hajimeru", "n3_tsuzukeru",
      "n3_compound_verbs", "n3_kake",
    ],
  },
  {
    id: "n3_s5", level: "N3", order: 5, title: "倾向状态・判断推量与道理劝告",
    goal: "掌握各类状态后缀与「はず／わけ／べき／ことだ／しかない」等进阶逻辑判断表达。",
    cards: [
      "n3_ppanashi", "n3_darake", "n3_gachi", "n3_gimi", "n3_habit_kotonishiteiru",
      "n3_te_tamaranai", "n3_hazu", "n3_kamoshirenai", "n3_nichigainai", "n3_wakeda",
      "n3_partial_negation", "n3_cannot_afford", "n3_beki", "n3_koto_da", "n3_shika_nai", "n3_koto_wa_nai",
    ],
  },
];

const LEVELS = ["N5", "N4", "N3"];

export function setupCurriculum({
  el, button, links, getProgress, canStart, openCard, startCardPractice, startStagePractice,
}) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("path-dialog");
  const levelTabs = $("path-levels");
  const nextBox = $("path-next-card");
  const stagesEl = $("path-stages");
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
      const done = el("p", "path-all-done", `${activeLevel} 全部 5 阶语法已掌握！可切到下一级别或点任意阶段复习。`);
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

  function open(preferredLevel) {
    if (LEVELS.includes(preferredLevel)) activeLevel = preferredLevel;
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
