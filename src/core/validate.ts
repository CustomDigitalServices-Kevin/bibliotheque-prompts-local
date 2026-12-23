import { type Content, LIMITS, type Prompt, type Version } from "./model";

export type InvalidReason =
  "shape" | "id" | "favorite" | "versions" | "date" | "title" | "category" | "text";

type Checked<T> = { ok: true; value: T } | { ok: false; reason: InvalidReason };

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

const invalid = (reason: InvalidReason) => ({ ok: false, reason }) as const;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads own properties only: an inherited one is never taken for data. */
export function own(record: Record<string, unknown>, key: string): unknown {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

/** The same rules apply to the editor, the stored library and an imported file. */
export function checkContent(raw: Record<string, unknown>): Checked<Content> {
  const title = own(raw, "title");
  const category = own(raw, "category");
  const text = own(raw, "text");
  if (typeof title !== "string" || title.length > LIMITS.title || !title.trim()) {
    return invalid("title");
  }
  if (typeof category !== "string" || category.length > LIMITS.category) {
    return invalid("category");
  }
  if (typeof text !== "string" || text.length > LIMITS.text || !text.trim()) {
    return invalid("text");
  }
  const value = {
    title: oneLine(title),
    category: oneLine(category),
    text: text.replace(/\r\n?/g, "\n"),
  };
  return { ok: true, value };
}

function checkVersion(raw: unknown): Checked<Version> {
  if (!isRecord(raw)) return invalid("shape");
  const savedAt = own(raw, "savedAt");
  if (typeof savedAt !== "string" || !ISO_DATE.test(savedAt)) return invalid("date");
  const time = new Date(savedAt);
  // February 30 is either refused or moved to March, depending on the engine.
  if (Number.isNaN(time.getTime()) || time.toISOString().slice(0, 19) !== savedAt.slice(0, 19)) {
    return invalid("date");
  }
  const content = checkContent(raw);
  return content.ok ? { ok: true, value: { savedAt, ...content.value } } : content;
}

export function checkPrompt(raw: unknown): Checked<Prompt> {
  if (!isRecord(raw)) return invalid("shape");
  const id = own(raw, "id");
  const favorite = own(raw, "favorite");
  const list = own(raw, "versions");
  if (typeof id !== "string" || !ID.test(id)) return invalid("id");
  if (typeof favorite !== "boolean") return invalid("favorite");
  if (!Array.isArray(list) || list.length > LIMITS.versions) return invalid("versions");
  const versions: Version[] = [];
  for (const item of list) {
    const version = checkVersion(item);
    if (!version.ok) return version;
    versions.push(version.value);
  }
  const [first, ...rest] = versions;
  if (!first) return invalid("versions");
  return { ok: true, value: { id, favorite, versions: [first, ...rest] } };
}
