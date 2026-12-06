const RAW_JSON_URL = "https://raw.githubusercontent.com/masterquanh06/Widget-recall-/main/vocab.json";
const REQUIRED_FIELDS = ["word", "reading", "meaning", "note"];

// shortcut: hardcoded single bilingual fallback, upgrade if offline bundle needed
const FALLBACK_DATA = {
  jp: {
    word: "流暢な (形)",
    reading: "ryūchō na",
    meaning: "Lưu loát",
    note: "Diễn đạt ý tưởng rõ ràng và chính xác.",
  },
  en: {
    word: "mitigate (v)",
    reading: "/ˈmɪt.ɪ.ɡeɪt/",
    meaning: "Giảm thiểu",
    note: "Giảm mức độ rủi ro hoặc hậu quả tiêu cực.",
  },
};

function validateVocabList(raw) {
  if (!Array.isArray(raw)) return [];
  const valid = [];
  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const ok = REQUIRED_FIELDS.every(
      (k) =>
        Object.prototype.hasOwnProperty.call(item, k) &&
        typeof item[k] === "string" &&
        item[k].trim().length > 0
    );
    if (ok) {
      valid.push({
        word: item.word.trim(),
        reading: item.reading.trim(),
        meaning: item.meaning.trim(),
        note: item.note.trim(),
      });
    }
  }
  return valid;
}

function validateVocabData(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { jp: [], en: [] };
  }
  return {
    jp: Object.prototype.hasOwnProperty.call(raw, "jp") ? validateVocabList(raw.jp) : [],
    en: Object.prototype.hasOwnProperty.call(raw, "en") ? validateVocabList(raw.en) : [],
  };
}

function pickDailyWord(list, now, resetHour, fallback) {
  if (!Array.isArray(list) || list.length === 0) return fallback;
  // Use Date.UTC on the shifted local calendar date so DST shifts never skip or repeat a word.
  const day = now.getDate() - (now.getHours() < resetHour ? 1 : 0);
  const dayIndex = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), day) / 86400000);
  const idx = ((dayIndex % list.length) + list.length) % list.length;
  return list[idx];
}

function pickDailyPair(data, now = new Date(), resetHour = 5) {
  const safe = data && typeof data === "object" ? data : {};
  return {
    jp: pickDailyWord(safe.jp, now, resetHour, FALLBACK_DATA.jp),
    en: pickDailyWord(safe.en, now, resetHour, FALLBACK_DATA.en),
  };
}

function truncate(text, max) {
  const chars = Array.from(String(text).trim());
  if (chars.length <= max) return chars.join("");
  return chars.slice(0, max - 1).join("").trimEnd() + "…";
}

function formatWidgetLines(entry) {
  return {
    word: truncate(entry.word, 26),
    reading: truncate(entry.reading, 26),
    meaning: truncate(entry.meaning, 24),
    note: truncate(entry.note, 55),
  };
}

function nextResetDate(now = new Date(), resetHour = 5) {
  const addDay = now.getHours() >= resetHour ? 1 : 0;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + addDay, resetHour, 0, 0, 0);
}

async function loadVocab() {
  const fm = FileManager.local();
  const cachePath = fm.joinPath(fm.cacheDirectory(), "jp-vocab-cache.json");
  let remote = { jp: [], en: [] };

  try {
    const req = new Request(RAW_JSON_URL);
    req.timeoutInterval = 10;
    remote = validateVocabData(await req.loadJSON());
    if (remote.jp.length > 0 && remote.en.length > 0) {
      try {
        fm.writeString(cachePath, JSON.stringify(remote));
      } catch (_) {}
      return remote;
    }
  } catch (_) {}

  try {
    if (fm.fileExists(cachePath)) {
      const cached = validateVocabData(JSON.parse(fm.readString(cachePath)));
      if (cached.jp.length > 0 && cached.en.length > 0) return cached;
    }
  } catch (_) {}

  if (remote.jp.length > 0 || remote.en.length > 0) return remote;
  return { jp: [FALLBACK_DATA.jp], en: [FALLBACK_DATA.en] };
}

function addVocabColumn(parent, badge, accentHex, entry) {
  const col = parent.addStack();
  col.layoutVertically();
  const accent = new Color(accentHex);
  const lines = formatWidgetLines(entry);

  const badgeRow = col.addStack();
  badgeRow.layoutHorizontally();
  const badgeEl = badgeRow.addText(badge);
  badgeEl.font = Font.boldSystemFont(9.5);
  badgeEl.textColor = accent;
  badgeEl.lineLimit = 1;
  badgeRow.addSpacer();

  col.addSpacer(5);
  const wordEl = col.addText(lines.word);
  wordEl.font = Font.boldSystemFont(15);
  wordEl.textColor = Color.white();
  wordEl.lineLimit = 1;
  wordEl.minimumScaleFactor = 0.72;

  col.addSpacer(2);
  const readingEl = col.addText(lines.reading);
  readingEl.font = Font.systemFont(10);
  readingEl.textColor = new Color("#9CA3AF");
  readingEl.lineLimit = 1;
  readingEl.minimumScaleFactor = 0.75;

  col.addSpacer(6);
  const meaningEl = col.addText(lines.meaning);
  meaningEl.font = Font.semiboldSystemFont(12);
  meaningEl.textColor = accent;
  meaningEl.lineLimit = 1;
  meaningEl.minimumScaleFactor = 0.78;

  col.addSpacer(4);
  const noteEl = col.addText(lines.note);
  noteEl.font = Font.systemFont(10);
  noteEl.textColor = new Color("#D1D5DB");
  noteEl.lineLimit = 2;
  noteEl.minimumScaleFactor = 0.85;

  col.addSpacer();
}

function buildMediumWidget(pair, now) {
  const widget = new ListWidget();
  const bg = new LinearGradient();
  bg.colors = [new Color("#0D1117"), new Color("#161E2E")];
  bg.locations = [0, 1];
  bg.startPoint = new Point(0, 0);
  bg.endPoint = new Point(1, 1);
  widget.backgroundGradient = bg;
  widget.setPadding(14, 16, 14, 16);
  widget.refreshAfterDate = nextResetDate(now);

  const row = widget.addStack();
  row.layoutHorizontally();
  row.topAlignContent();

  addVocabColumn(row, "JP · N2", "#F5C451", pair.jp);

  row.addSpacer(12);
  const divider = row.addStack();
  divider.layoutVertically();
  divider.size = new Size(1, 0);
  divider.backgroundColor = new Color("#FFFFFF", 0.12);
  divider.addSpacer();
  row.addSpacer(12);

  addVocabColumn(row, "EN · 900+", "#5BC0EB", pair.en);
  return widget;
}

function buildLockScreenWidget(pair, now, rawParam) {
  const mode = typeof rawParam === "string" ? rawParam.trim().toLowerCase() : "";
  const widget = new ListWidget();
  widget.setPadding(1, 2, 1, 2);
  widget.spacing = 1;
  widget.refreshAfterDate = nextResetDate(now);

  if (mode === "jp" || mode === "en") {
    const lines = formatWidgetLines(pair[mode]);
    const wordEl = widget.addText(lines.word);
    wordEl.font = Font.boldSystemFont(12.5);
    wordEl.textColor = Color.white();
    wordEl.lineLimit = 1;
    wordEl.minimumScaleFactor = 0.75;

    const readingEl = widget.addText(lines.reading);
    readingEl.font = Font.italicSystemFont(9.5);
    readingEl.textColor = Color.white();
    readingEl.textOpacity = 0.72;
    readingEl.lineLimit = 1;
    readingEl.minimumScaleFactor = 0.8;

    const meaningEl = widget.addText(lines.meaning);
    meaningEl.font = Font.semiboldSystemFont(10.5);
    meaningEl.textColor = new Color(mode === "jp" ? "#F5C451" : "#5BC0EB");
    meaningEl.lineLimit = 1;
    meaningEl.minimumScaleFactor = 0.8;

    const noteEl = widget.addText(lines.note);
    noteEl.font = Font.systemFont(9.5);
    noteEl.textColor = Color.white();
    noteEl.textOpacity = 0.9;
    noteEl.lineLimit = 2;
    noteEl.minimumScaleFactor = 0.8;
    return widget;
  }

  for (const [index, entry] of [pair.jp, pair.en].entries()) {
    const lines = formatWidgetLines(entry);
    if (index === 1) widget.addSpacer(2);

    const headEl = widget.addText(`${lines.word} · ${lines.meaning}`);
    headEl.font = Font.boldSystemFont(10.5);
    headEl.textColor = Color.white();
    headEl.lineLimit = 1;
    headEl.minimumScaleFactor = 0.65;

    const readEl = widget.addText(lines.reading);
    readEl.font = Font.systemFont(8.5);
    readEl.textColor = Color.white();
    readEl.textOpacity = 0.72;
    readEl.lineLimit = 1;
    readEl.minimumScaleFactor = 0.75;
  }
  return widget;
}

const isScriptable =
  typeof ListWidget !== "undefined" &&
  typeof FileManager !== "undefined" &&
  typeof Request !== "undefined" &&
  typeof config !== "undefined" &&
  typeof Script !== "undefined";

if (isScriptable) {
  (async () => {
    try {
      const now = new Date();
      const pair = pickDailyPair(await loadVocab(), now);
      const param = typeof args !== "undefined" ? args.widgetParameter : "";
      const widget =
        config.widgetFamily === "accessoryRectangular"
          ? buildLockScreenWidget(pair, now, param)
          : buildMediumWidget(pair, now);
      if (config.runsInWidget) {
        Script.setWidget(widget);
      } else {
        await widget.presentMedium();
      }
    } finally {
      Script.complete();
    }
  })();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    validateVocabData,
    pickDailyPair,
    formatWidgetLines,
    nextResetDate,
  };
}
