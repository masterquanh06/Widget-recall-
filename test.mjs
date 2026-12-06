import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  validateVocabData,
  pickDailyPair,
  formatWidgetLines,
  splitWordTag,
  nextResetDate,
} from "./widget.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

const makeItems = (prefix, count) =>
  Array.from({ length: count }, (_, i) => ({
    word: `${prefix}-word-${i}`,
    reading: `${prefix}-read-${i}`,
    meaning: `${prefix}-mean-${i}`,
    note: `${prefix}-note-${i}.`,
  }));

test("validateVocabData returns empty lists for invalid root payloads", () => {
  for (const bad of [null, undefined, [], "text", 123, true]) {
    assert.deepEqual(validateVocabData(bad), { jp: [], en: [] });
  }
});

test("validateVocabData handles missing keys and filters broken items per language", () => {
  const validJp = { word: "流暢な (形)", reading: "ryūchō na", meaning: "Lưu loát", note: "Rõ ràng." };
  const validEn = { word: "mitigate (v)", reading: "/ˈmɪt.ɪ.ɡeɪt/", meaning: "Giảm thiểu", note: "Giảm rủi ro." };

  assert.deepEqual(validateVocabData({ jp: [validJp] }), { jp: [validJp], en: [] });
  assert.deepEqual(validateVocabData({ en: "not-array" }), { jp: [], en: [] });

  const mixed = {
    jp: [
      validJp,
      { word: "欠損", reading: "kesson", meaning: "Thiếu" },
      { word: "空", reading: "   ", meaning: "Trống", note: "Blank." },
      null,
    ],
    en: [
      { word: 42, reading: "/x/", meaning: "Sai kiểu", note: "Bad." },
      validEn,
      ["a", "b", "c", "d"],
    ],
  };
  assert.deepEqual(validateVocabData(mixed), { jp: [validJp], en: [validEn] });
});

test("pickDailyPair keeps previous pair at 04:59 and switches both at 05:00", () => {
  const data = { jp: makeItems("jp", 4), en: makeItems("en", 4) };
  const prevEvening = new Date(2026, 11, 6, 22, 0, 0);
  const beforeReset = new Date(2026, 11, 7, 4, 59, 59);
  const atReset = new Date(2026, 11, 7, 5, 0, 0);

  const pairPrev = pickDailyPair(data, prevEvening);
  const pairBefore = pickDailyPair(data, beforeReset);
  const pairAt = pickDailyPair(data, atReset);

  assert.deepEqual(pairBefore, pairPrev);
  assert.notEqual(pairAt.jp, pairPrev.jp);
  assert.notEqual(pairAt.en, pairPrev.en);
});

test("pickDailyPair returns same pair at 05:00 and 23:59 on the same day", () => {
  const data = { jp: makeItems("jp", 4), en: makeItems("en", 5) };
  const morning = new Date(2026, 11, 7, 5, 0, 0);
  const night = new Date(2026, 11, 7, 23, 59, 59);
  assert.deepEqual(pickDailyPair(data, morning), pickDailyPair(data, night));
});

test("pickDailyPair cycles jp and en independently when array lengths differ", () => {
  const data = { jp: makeItems("jp", 3), en: makeItems("en", 5) };
  const day0 = new Date(2026, 11, 7, 12, 0, 0);
  const day3 = new Date(2026, 11, 10, 12, 0, 0);
  const day5 = new Date(2026, 11, 12, 12, 0, 0);
  const day15 = new Date(2026, 11, 22, 12, 0, 0);

  const p0 = pickDailyPair(data, day0);
  const p3 = pickDailyPair(data, day3);
  const p5 = pickDailyPair(data, day5);
  const p15 = pickDailyPair(data, day15);

  assert.equal(p3.jp, p0.jp);
  assert.notEqual(p3.en, p0.en);

  assert.notEqual(p5.jp, p0.jp);
  assert.equal(p5.en, p0.en);

  assert.deepEqual(p15, p0);
});

test("pickDailyPair handles year rollover before 05:00 and empty lists via fallback", () => {
  const data = { jp: makeItems("jp", 3), en: makeItems("en", 4) };
  const dec31 = new Date(2026, 11, 31, 18, 0, 0);
  const jan1Early = new Date(2027, 0, 1, 4, 59, 0);
  assert.deepEqual(pickDailyPair(data, jan1Early), pickDailyPair(data, dec31));

  const fallbackPair = pickDailyPair({ jp: [], en: [] }, dec31);
  assert.equal(validateVocabData({ jp: [fallbackPair.jp], en: [fallbackPair.en] }).jp.length, 1);
  assert.equal(validateVocabData({ jp: [fallbackPair.jp], en: [fallbackPair.en] }).en.length, 1);
});

test("formatWidgetLines preserves short entries and truncates overly long fields with ellipsis", () => {
  const short = formatWidgetLines({
    word: "mitigate (v)",
    reading: "/ˈmɪt.ɪ.ɡeɪt/",
    meaning: "Giảm thiểu",
    note: "Giảm mức độ rủi ro hoặc hậu quả tiêu cực.",
  });
  assert.deepEqual(short, {
    word: "mitigate (v)",
    reading: "/ˈmɪt.ɪ.ɡeɪt/",
    meaning: "Giảm thiểu",
    note: "Giảm mức độ rủi ro hoặc hậu quả tiêu cực.",
  });

  const long = formatWidgetLines({
    word: "internationalization-extra-long (n)",
    reading: "/ˌɪn.təˌnæʃ.ən.əl.aɪˈzeɪ.ʃən.lɒŋ/",
    meaning: "Nghĩa tiếng Việt cố tình vượt giới hạn",
    note: "Câu giải thích cố tình dài hơn năm mươi lăm ký tự để kiểm tra cắt gọn an toàn.",
  });
  assert.ok(long.word.endsWith("…"));
  assert.ok(long.reading.endsWith("…"));
  assert.ok(long.meaning.endsWith("…"));
  assert.ok(long.note.endsWith("…"));
  assert.ok(Array.from(long.meaning).length <= 24);
  assert.ok(Array.from(long.note).length <= 55);
});

test("splitWordTag separates trailing part-of-speech tag from headword", () => {
  assert.deepEqual(splitWordTag("余裕 (名)"), { term: "余裕", tag: "名" });
  assert.deepEqual(splitWordTag("streamline (v)"), { term: "streamline", tag: "v" });
  assert.deepEqual(splitWordTag("unprecedented (adj)"), { term: "unprecedented", tag: "adj" });
  assert.deepEqual(splitWordTag("plainword"), { term: "plainword", tag: "" });
});

test("nextResetDate points to next local 05:00", () => {
  const early = nextResetDate(new Date(2026, 11, 7, 4, 59, 0));
  assert.equal(early.getDate(), 7);
  assert.equal(early.getHours(), 5);
  assert.equal(early.getMinutes(), 0);

  const after = nextResetDate(new Date(2026, 11, 7, 5, 16, 0));
  assert.equal(after.getDate(), 8);
  assert.equal(after.getHours(), 5);
  assert.equal(after.getMinutes(), 0);
});

test("vocab.json on disk contains exactly 10 valid jp and 10 valid en items with note <= 55 chars", () => {
  const raw = JSON.parse(readFileSync(join(__dirname, "vocab.json"), "utf8"));
  assert.deepEqual(Object.keys(raw).sort(), ["en", "jp"]);
  assert.equal(raw.jp.length, 10);
  assert.equal(raw.en.length, 10);

  const valid = validateVocabData(raw);
  assert.equal(valid.jp.length, 10);
  assert.equal(valid.en.length, 10);

  for (const lang of ["jp", "en"]) {
    for (const item of raw[lang]) {
      assert.deepEqual(Object.keys(item).sort(), ["meaning", "note", "reading", "word"]);
      assert.ok(
        Array.from(item.note).length <= 55,
        `${lang} note exceeds 55 chars (${Array.from(item.note).length}): ${item.note}`
      );
    }
  }
});
