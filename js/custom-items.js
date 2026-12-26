const PARTICLES = ["は", "が", "を", "に", "へ", "で", "と", "も", "から", "まで", "の"];
const ATTACH_ENDINGS = new Set([
  ...PARTICLES,
  "ます", "ました", "ません", "ませんでした", "ましょう",
  "です", "でした", "じゃない", "ではない",
  "ない", "なかった", "たい", "たかった",
  "て", "た", "だ", "ている", "ています", "ていました", "てる",
  "れる", "られる", "せる", "させる", "よう", "そう", "らしい",
  "ね", "よ", "か", "な", "わ", "ぞ",
]);
const LEVELS = new Set(["N5", "N4", "N3", "N2"]);
const REGISTERS = new Set(["formal", "casual"]);

export function makePracticeId(prefix) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return prefix + Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function suggestBlocks(sentence) {
  if (!Intl.Segmenter) throw new Error("当前浏览器无法自动分块，请用 | 手动分隔。");
  const blocks = [];
  const segmenter = new Intl.Segmenter("ja", { granularity: "word" });
  for (const { segment, isWordLike } of segmenter.segment(sentence)) {
    if (blocks.length && (!isWordLike || ATTACH_ENDINGS.has(segment))) {
      blocks[blocks.length - 1] += segment;
    } else {
      blocks.push(segment);
    }
  }
  return blocks.map((block) => block.trim()).filter(Boolean).join(" | ");
}

export function customItemFromForm(fields) {
  const meaning = fields.get("meaning").trim();
  const chunks = fields.get("sentence").split(/[|｜]/).map((piece) => piece.trim());
  const level = fields.get("level");
  const register = fields.get("register");
  const particle = fields.get("particle").trim();
  const position = fields.get("particleBlock");
  if (!meaning || !LEVELS.has(level) || !REGISTERS.has(register)) throw new Error("请填写中文提示、级别和语体。");
  if (chunks.length < 2 || chunks.length > 12 || chunks.some((chunk) => !chunk)) {
    throw new Error("请用 | 将原句分成 2 到 12 个非空语块。");
  }
  const root = chunks.length - 1;
  const blocks = chunks.map((text, index) => ({
    text, role: index === root ? "predicate" : "modifier", modifies: index === root ? null : root,
  }));
  const id = makePracticeId("custom_");
  const particle_slots = [];
  if (particle || position) {
    const block_index = Number(position) - 1;
    if (!particle || !Number.isInteger(block_index) || !chunks[block_index]?.endsWith(particle)
      || chunks[block_index] === particle) {
      throw new Error("请输入语块编号，助词须位于该语块末尾。");
    }
    const distractors = PARTICLES.filter((option) => option !== particle).slice(0, 3);
    particle_slots.push({
      block_index, answer: particle, tag: id + "_particle", distractors,
      wrong_feedback: Object.fromEntries(distractors.map((option) => [option, "这道题按你保存的原句判分。"])),
    });
    blocks[block_index].particle = particle;
  }

  const payload = {
    id, level, register, custom: true, scenario: "自建句库",
    target_jp: chunks.join(""), target_zh: meaning, blocks, particle_slots,
    dialogue_prompt: { jp: "", zh: "" },
    grammar_tags: ["syntax_" + id],
    valid_orders: [blocks.map((_, index) => index)],
  };
  return { id, level, register, payload };
}

export function playableCustomItems(rows) {
  return rows.filter(({ id, level, register, payload }) => (
    LEVELS.has(level) && REGISTERS.has(register) && payload?.custom === true && payload.id === id
      && payload.level === level && payload.register === register
      && typeof payload.target_zh === "string" && typeof payload.target_jp === "string"
      && Array.isArray(payload.blocks) && payload.blocks.length >= 2
      && payload.blocks.every((block) => typeof block?.text === "string")
      && Array.isArray(payload.valid_orders) && payload.valid_orders.length > 0
      && Array.isArray(payload.particle_slots) && Array.isArray(payload.grammar_tags)
  )).map((row) => row.payload);
}
