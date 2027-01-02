/**
 * Standard Tokyo Pitch Accent dictionary & visualizer ("东京高低音调") for all 467 lexemes.
 * Splits Japanese reading into morae (combining small ゃゅょぁぃぅぇぉ with previous kana)
 * and renders a clean minimalist high/low overline + drop-marker accent badge.
 */

const SMALL_COMBINE = new Set([..."ゃゅょぁぃぅぇぉャュョァィゥェォ"]);
const CIRCLED = ["⓪", "①", "②", "③", "④", "⑤", "⑥", "⑦", "⑧", "⑨"];

export const TOKYO_PITCH = {"v_aru": 1, "v_iku": 0, "v_kuru": 1, "v_suru": 0, "v_mottekuru": 4, "v_chuumon": 0, "v_benkyou": 0, "v_souji": 0, "v_yoyaku": 0, "v_soudan": 0, "v_kansei": 0, "v_teian": 0, "v_zangyou": 0, "v_nebou": 0, "v_hozon": 0, "v_kakunin": 0, "v_kentou": 0, "v_chousei": 0, "v_henkou": 0, "v_henpin": 0, "v_shop_cook": 1, "v_renraku": 0, "v_denwa": 0, "v_ask_q": 0, "v_reply": 3, "v_warn": 1, "v_kaitou": 0, "v_taiou": 0, "v_explain": 0, "v_participate": 0, "v_reassure": 0, "v_fail": 0, "v_inspect": 0, "v_memo": 1, "v_guide": 3, "v_print_long": 0, "v_copy_long": 1, "v_apply_long": 0, "v_practice_long": 0, "v_kaiketsu": 0, "v_youi": 1, "a_yasui": 2, "a_takai": 2, "a_ii": 1, "a_oishii": 3, "a_isogashii": 4, "a_chikai": 2, "a_atatakai": 4, "a_kibishii": 3, "a_komakai": 3, "a_nemui": 0, "a_abunai": 0, "a_atarashii": 4, "a_furui": 2, "a_ookii": 3, "a_chiisai": 3, "a_ooi": 1, "a_sukunai": 3, "a_nagai": 2, "a_mijikai": 3, "a_hayai_early": 2, "a_hayai_fast": 2, "a_osoi": 0, "a_tooi": 0, "a_atsui_weather": 2, "a_atsui_touch": 2, "a_samui": 2, "a_tsumetai": 0, "a_suzushii": 3, "a_tanoshii": 3, "a_muzukashii": 0, "a_yasashii_easy": 0, "a_omoshiroi": 4, "a_akarui": 0, "a_kurai": 0, "a_omoi": 0, "a_karui": 0, "a_hiroi": 2, "a_semai": 2, "a_atsui_thick": 0, "a_usui": 0, "a_itai": 2, "a_amai": 0, "a_karai": 2, "a_yasashii_kind": 0, "a_mezurashii": 4, "a_tadashii": 3, "a_kuwashii": 3, "a_kanashii": 0, "a_ureshii": 3, "a_hazukashii": 4, "a_kuyashii": 3, "a_urayamashii": 5, "a_kurushii": 3, "a_mabushii": 3, "a_yurui": 2, "a_shizuka": 1, "a_genki": 1, "a_kirei": 1, "a_benri": 1, "a_shinpai": 0, "a_seikaku": 0, "a_juubun": 3, "a_teinei": 1, "a_taisetsu": 0, "a_nigiyaka": 2, "a_yuumei": 0, "a_shinsetsu": 1, "a_hima": 0, "a_fuben": 1, "a_taihen": 0, "a_suki": 2, "a_kirai": 0, "a_jouzu": 3, "a_heta": 2, "a_kantan": 0, "a_joubu": 0, "a_iroiro": 0, "a_hitsuyou": 0, "a_anzen": 0, "a_kiken": 0, "a_fukuzatsu": 0, "a_shitsurei": 2, "a_nesshin": 1, "a_jiyuu": 2, "a_muri": 1, "a_daiji": 3, "a_daijoubu": 3, "a_tekitou": 0, "a_tokubetsu": 0, "a_majime": 0, "a_zannen": 3, "a_raku": 2, "a_tekisetsu": 0, "a_iya": 2, "a_futsuu": 0, "a_kenkou": 0, "a_shiawase": 0, "a_kakujitsu": 0, "a_houfu": 1, "a_byoudou": 0, "a_meikaku": 0, "a_hissu": 0, "a_shinchou": 0, "a_juuyou": 0, "a_datou": 0, "a_gutaiteki": 0, "v_kau": 0, "v_iru": 0, "v_taberu": 2, "v_nomu": 1, "v_watasu": 0, "v_aruku": 2, "v_magaru": 0, "v_wataru": 0, "v_au": 1, "v_miru": 1, "v_aku": 0, "v_yomu": 1, "v_kiku": 0, "v_neru": 0, "v_okiru": 2, "v_toru": 1, "v_suwaru": 0, "v_kariru": 0, "v_akeru": 0, "v_kaeru": 1, "v_kaku": 1, "v_hanasu": 2, "v_matsu": 1, "v_asobu": 0, "v_oyogu": 2, "v_tatsu": 1, "v_hairu": 1, "v_deru": 1, "v_kasu": 0, "v_oshieru": 0, "v_ageru": 0, "v_morau": 0, "v_tsukau": 0, "v_kaesu": 1, "v_noru": 0, "v_oriru": 2, "v_hajimaru": 0, "v_owaru": 0, "v_shimeru": 2, "v_hataraku": 0, "v_yasumu": 2, "v_isogu": 2, "v_niau": 2, "v_tsutomeru": 3, "v_tsudzuku": 0, "v_sodateru": 3, "v_tetsudau": 3, "v_todoku": 2, "v_ukeru": 2, "v_uketoru": 0, "v_tou": 1, "v_kurikaesu": 3, "v_sumaseru": 3, "v_hakobu": 0, "v_tsuku": 1, "v_tasu": 0, "v_harau": 2, "v_fumu": 0, "v_kureru": 0, "v_tsutaeru": 0, "v_wasureru": 0, "v_naoru": 2, "v_naosu": 2, "v_komaru": 2, "v_kimeru": 0, "v_kawaru": 0, "v_maniaau": 3, "v_sagasu": 0, "v_moushikomu": 4, "v_furu": 1, "v_atsumeru": 3, "v_okonau": 0, "v_kotowaru": 3, "v_mitomeru": 0, "v_sakeru": 2, "v_fusegu": 2, "v_kakawaru": 3, "v_mamoru": 2, "v_kagiru": 2, "v_okuru": 0, "v_tashikameru": 4, "v_miokuru": 0, "v_minaosu": 0, "v_uketsukeru": 4, "v_okureru": 0, "v_understand": 2, "v_remember": 3, "v_praise": 2, "v_call_out": 0, "v_invite": 0, "v_redo": 3, "v_mistake": 4, "v_discard": 0, "v_change_setting": 0, "v_pass": 1, "v_kakeru": 2, "v_nareru": 2, "v_solve": 1, "v_ukaru": 2, "v_oru_long": 1, "v_oku_long": 0, "v_keep_long": 2, "v_koeru": 0, "v_atsumaru": 3, "v_dasu": 1, "v_ochiru": 2, "v_naoru_fix": 2, "v_shimaru": 2, "v_ochitsuku": 0, "v_hashiru": 2, "v_shiru": 0, "v_kiru_wear": 0, "v_nugu": 1, "v_arau": 0, "v_migaku": 0, "v_kiru_cut": 1, "v_haru": 0, "v_osu": 0, "v_hiku_pull": 0, "v_narabu": 0, "v_naraberu": 0, "v_kieru": 0, "v_kesu": 0, "v_hajimeru": 0, "v_komu": 1, "v_heru": 0, "v_suu": 0, "v_utsu": 1, "v_naku_cry": 0, "v_naku_animal": 0, "v_warau": 0, "v_utau": 0, "v_norikaeru": 4, "v_sagaru": 2, "v_sageru": 2, "v_kimaru": 0, "v_otosu": 2, "v_tsuzukeru": 0, "v_todokeru": 3, "v_mitsukaru": 0, "v_mitsukeru": 0, "v_kowareru": 3, "v_kowasu": 2, "v_yogoreru": 0, "v_yogosu": 0, "v_wareru": 0, "v_waru": 0, "v_oreru": 2, "v_nureru": 0, "v_nurasu": 0, "v_kawaku": 2, "v_kawakasu": 3, "v_fueru": 2, "v_fuyasu": 2, "v_herasu": 0, "v_mawaru": 0, "v_mawasu": 0, "v_tomaru": 0, "v_tomeru": 0, "v_oeru": 0, "v_sodatsu": 2, "v_okosu": 2, "v_noseru": 0, "v_orosu": 2, "v_fuku": 0, "v_nageru": 2, "v_hirou": 0, "v_sawaru": 0, "v_shiraberu": 3, "v_kuraberu": 0, "v_erabu": 2, "v_tamesu": 2, "v_tanomu": 2, "v_ayamaru": 3, "v_yurusu": 2, "v_shikaru": 0, "v_okoru_angry": 2, "v_odoroku": 3, "v_yorokobu": 3, "v_iru_need": 0, "v_suberu": 2, "v_shaberu": 2, "v_aseru": 2, "v_nigiru": 0, "v_agaru": 0, "v_ageru_raise": 0, "v_ugoku": 2, "v_ugokasu": 3, "v_waku": 0, "v_wakasu": 0, "v_yaku": 0, "v_yakeru": 0, "v_tokeru": 2, "v_tokasu": 2, "v_moeru": 0, "v_moyasu": 0, "v_nokoru": 2, "v_sumu": 1, "v_tsuku_attach": 1, "v_tsukeru": 2, "v_tsutawaru": 0, "v_omoidasu": 4, "v_hikiukeru": 4, "v_hanareru": 3, "v_hanasu_sep": 2, "v_hazureru": 0, "v_hazusu": 0, "v_susumu": 0, "v_susumeru": 0, "v_tsunagaru": 0, "v_tsunageru": 0, "v_tariru": 0, "v_toru_take": 1, "v_kakusu": 2, "v_kakureru": 3, "v_kuwawaru": 3, "v_kuwaeru": 3, "v_naru_bell": 0, "v_sosogu": 0, "v_sawagu": 2, "v_kogu": 1, "v_kasegu": 2, "v_tsunagu": 0, "v_tobu": 0, "v_korobu": 0, "v_manabu": 0, "v_musubu": 0, "v_sakebu": 2, "v_motsu": 1, "v_katsu": 1, "v_tatsu_build": 1, "v_tatsu_pass": 1, "v_yakudatsu": 3, "v_shinu": 0, "v_sumu_live": 1, "v_tsutsumu": 2, "v_tsukuru": 2, "v_iu": 0, "v_omou": 2, "v_naru_become": 1, "v_miseru": 2, "v_tsukareru": 3, "v_kangaeru": 4, "v_yameru": 0, "v_shinjiru": 3, "v_tanoshimu": 3, "v_tomaru_stay": 0, "v_tateru": 2, "v_kizuku": 2, "v_nayamu": 2, "v_michibiku": 3, "v_habuku": 2, "v_okotaru": 0, "v_oginau": 3, "v_katamuku": 3, "v_atsukau": 0, "v_oyobosu": 3, "v_tsuranuku": 3, "v_tsunoru": 2, "v_unagasu": 3, "v_hagemu": 2, "v_yuzuru": 0, "v_fumaeru": 3, "v_samatageru": 4, "v_sonaeru": 3, "v_kakageru": 0, "v_toraeru": 3, "v_ataeru": 0, "v_sasaeru": 0, "v_moukeru": 3, "v_tojiru": 2, "v_osameru": 3, "v_jisshi": 0, "v_haaku": 0, "v_shiteki": 0, "v_iji": 1, "v_dakyou": 0, "v_kokufuku": 0, "v_hakki": 0, "v_fukyuu": 0, "v_kaizen": 0, "v_suishin": 0, "a_ichijirushii": 5, "a_toboshii": 3, "a_fusawashii": 4, "a_surudoi": 3, "a_shinkoku": 0, "a_aimai": 0, "a_boudai": 0, "a_odayaka": 2, "v_junbi": 1, "v_chikoku": 0, "v_saku": 0, "v_fuku_wind": 1, "v_noboru": 0, "v_nemuru": 0, "v_hieru": 2, "v_hiyasu": 2, "v_atatamaru": 4, "v_atatameru": 4, "v_modoru": 2, "v_modosu": 2, "v_taoreru": 3, "v_taosu": 2, "v_mayou": 2, "a_sabishii": 3, "v_nagareru": 3, "v_nagasu": 2, "v_tasukaru": 3, "v_tasukeru": 3, "v_awateru": 0, "v_akirameru": 4, "v_akiru": 2, "v_utagau": 0, "v_iwau": 2, "v_gaman": 1, "v_enryo": 0, "a_natsukashii": 4, "a_shinken": 0, "a_sunao": 1};

export function splitMorae(reading = "") {
  const morae = [];
  for (const ch of String(reading)) {
    if (SMALL_COMBINE.has(ch) && morae.length) {
      morae[morae.length - 1] += ch;
    } else {
      morae.push(ch);
    }
  }
  return morae;
}

export function pitchForWord(word) {
  if (!word) return null;
  if (Number.isInteger(word.pitch)) return word.pitch;
  return Object.hasOwn(TOKYO_PITCH, word.id) ? TOKYO_PITCH[word.id] : null;
}

export function pitchPattern(reading, pitch) {
  const morae = splitMorae(reading);
  const p = Number(pitch);
  if (!morae.length || !Number.isInteger(p) || p < 0 || p > morae.length) return [];
  return morae.map((mora, idx) => {
    const pos = idx + 1;
    let high;
    if (p === 0) high = pos >= 2;
    else if (p === 1) high = pos === 1;
    else high = pos >= 2 && pos <= p;
    const drop = p > 0 && pos === p;
    return { mora, high, drop };
  });
}

export function pitchTypeLabel(reading, pitch) {
  const morae = splitMorae(reading);
  const p = Number(pitch);
  if (!Number.isInteger(p) || p < 0) return "";
  if (p === 0) return "平板型";
  if (p === 1) return "头高型";
  if (p === morae.length) return "尾高型";
  return "中高型";
}

export function renderPitchBadge(word, el, { compact = false } = {}) {
  const pitch = pitchForWord(word);
  if (!word || !word.reading || pitch === null) return null;
  const cells = pitchPattern(word.reading, pitch);
  if (!cells.length) return null;
  const wrap = el("span", compact ? "pitch-badge pitch-badge-compact" : "pitch-badge");
  wrap.lang = "ja";
  const typeText = pitchTypeLabel(word.reading, pitch);
  const numText = CIRCLED[pitch] || `[${pitch}]`;
  wrap.title = `东京标准音调 ${numText} ${typeText}`;
  wrap.setAttribute("aria-label", `东京音调 ${pitch} 型 ${typeText}`);

  const track = el("span", "pitch-track");
  for (const cell of cells) {
    const node = el("span", "pitch-mora", cell.mora);
    node.dataset.pitch = cell.high ? "H" : "L";
    if (cell.drop) node.dataset.drop = "1";
    track.append(node);
  }
  const num = el("span", "pitch-num", numText);
  wrap.append(track, num);
  if (!compact) wrap.append(el("span", "pitch-type", typeText));
  return wrap;
}
