/**
 * Guide (EPG) imports — portable.
 *
 * CSV and XMLTV both become the same rows, and every row is validated before a
 * single one is saved so the admin sees every error in the preview.
 *
 * Timezones: times without an offset are read in the timezone the operator
 * chose, and stored as UTC ISO strings. Intl does the offset maths, so this file
 * runs unchanged in the function runtime.
 */

const MAX_PROGRAMME_HOURS = 12;

function offsetMs(utcMs, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const value = (type) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const wallClock = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour") % 24,
    value("minute"),
    value("second"),
  );
  return wallClock - utcMs;
}

/** "2026-11-11 18:00" in Asia/Calcutta → ISO UTC. An explicit offset wins. */
export function zonedToUtc(local, timeZone = "UTC") {
  const text = String(local ?? "").trim();
  if (!text) return null;
  if (/(?:z|[+-]\d{2}:?\d{2})$/i.test(text)) {
    const parsed = new Date(text);
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
  }
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const naive = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    Number(match[6] ?? 0),
  );
  let guess = naive - offsetMs(naive, timeZone);
  guess = naive - offsetMs(guess, timeZone);
  return new Date(guess).toISOString();
}

/** ISO UTC → "YYYY-MM-DDTHH:mm" as seen in that timezone, for a datetime-local input. */
export function utcToZonedInput(iso, timeZone = "UTC") {
  if (!iso) return "";
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(new Date(timestamp));
  const value = (type) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${value("year")}-${value("month")}-${value("day")}T${value("hour") === "24" ? "00" : value("hour")}:${value("minute")}`;
}

function splitCsvLine(line) {
  const cells = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted) {
      if (char === '"' && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells.map((cell) => cell.trim());
}

/** Columns: title,start_at,end_at,description,genre — the header is optional. */
export function parseCsvGuide(text, { timeZone = "UTC" } = {}) {
  const lines = String(text ?? "").split(/\r?\n/).filter((line) => line.trim());
  const rows = [];
  const errors = [];
  let start = 0;
  if (lines.length && /title/i.test(lines[0]) && /start/i.test(lines[0])) start = 1;
  for (let index = start; index < lines.length; index += 1) {
    const cells = splitCsvLine(lines[index]);
    const lineNumber = index + 1;
    if (!cells.length || !cells.some(Boolean)) continue;
    rows.push({
      line: lineNumber,
      title: cells[0] ?? "",
      start_at: zonedToUtc(cells[1], timeZone) ?? "",
      end_at: zonedToUtc(cells[2], timeZone) ?? "",
      description: cells[3] ?? "",
      genre: cells[4] ?? "",
    });
  }
  return { rows, errors };
}

/** XMLTV <programme start="20261111120000 +0530" stop="..."><title>…</title></programme> */
export function parseXmltv(text, { timeZone = "UTC" } = {}) {
  const rows = [];
  const errors = [];
  const source = String(text ?? "");
  const pattern = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/gi;
  let match;
  let line = 0;
  while ((match = pattern.exec(source)) !== null) {
    line += 1;
    const attrs = match[1] ?? "";
    const body = match[2] ?? "";
    const attr = (name) => {
      const found = attrs.match(new RegExp(`${name}="([^"]*)"`, "i"));
      return found ? found[1] : "";
    };
    const xmltvTime = (value) => {
      const found = String(value ?? "").trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/);
      if (!found) return "";
      const stamp = `${found[1]}-${found[2]}-${found[3]}T${found[4]}:${found[5]}:${found[6] ?? "00"}${found[7] ? `${found[7].slice(0, 3)}:${found[7].slice(3)}` : ""}`;
      return zonedToUtc(stamp, timeZone) ?? "";
    };
    const textOf = (tag) => {
      const found = body.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
      return found ? found[1].replace(/<[^>]+>/g, "").trim() : "";
    };
    rows.push({
      line,
      title: textOf("title"),
      start_at: xmltvTime(attr("start")),
      end_at: xmltvTime(attr("stop")),
      description: textOf("desc"),
      genre: textOf("category"),
    });
  }
  if (!rows.length) errors.push({ line: 0, message: "No <programme> entries were found in this file." });
  return { rows, errors };
}

/** Every reason a row cannot be saved, per line, so the preview lists them all. */
export function validateGuideRows(rows, { channelId, existing = [] } = {}) {
  const errors = [];
  const clean = [];
  const existingWindows = (existing ?? []).map((row) => ({
    start: Date.parse(row.start_at),
    end: Date.parse(row.end_at),
  }));

  (rows ?? []).forEach((row) => {
    const line = row.line ?? 0;
    const title = String(row.title ?? "").trim();
    const startMs = Date.parse(row.start_at);
    const endMs = Date.parse(row.end_at);
    if (!title) {
      errors.push({ line, message: "The programme has no title." });
      return;
    }
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
      errors.push({ line, message: "The start or end time could not be read." });
      return;
    }
    if (endMs <= startMs) {
      errors.push({ line, message: "The end time is not after the start time." });
      return;
    }
    const hours = (endMs - startMs) / 3600000;
    if (hours > MAX_PROGRAMME_HOURS) {
      errors.push({ line, message: `The programme is ${Math.round(hours)} hours long; the limit is ${MAX_PROGRAMME_HOURS}.` });
      return;
    }
    const overlaps = existingWindows.find((window) => startMs < window.end && endMs > window.start);
    if (overlaps) {
      errors.push({ line, message: "This programme overlaps one already in the guide." });
      return;
    }
    clean.push({
      channel_id: channelId,
      title: title.slice(0, 160),
      description: String(row.description ?? "").slice(0, 1000),
      genre: String(row.genre ?? "").slice(0, 60),
      start_at: new Date(startMs).toISOString(),
      end_at: new Date(endMs).toISOString(),
    });
  });

  return { rows: clean, errors };
}

/** One shape for both formats, so the handler has a single branch. */
export function parseGuideFile({ format, content, timeZone }) {
  if (format === "xmltv") return parseXmltv(content, { timeZone });
  if (format === "csv") return parseCsvGuide(content, { timeZone });
  return { rows: [], errors: [{ line: 0, message: "Choose CSV or XMLTV." }] };
}