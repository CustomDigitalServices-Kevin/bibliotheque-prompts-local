import { findPrompt, type Outcome } from "./library";
import {
  currentVersion,
  type Library,
  LIMITS,
  type Prompt,
  sameVersion,
  type Version,
} from "./model";
import { checkPrompt, type InvalidReason, isRecord, own } from "./validate";

export const FORMAT_NAME = "cds-prompt-library";
export const FORMAT_VERSION = 1;

/** The stored library and the exported file share this format. */
export function serialize(prompts: readonly Prompt[]): string {
  return JSON.stringify({ format: FORMAT_NAME, version: FORMAT_VERSION, prompts }, null, 1);
}

export type FileProblem =
  | { code: "size" | "encoding" | "json" | "format" | "newer" | "empty" | "count" }
  /** `position` counts from 1. */
  | { code: "prompt"; position: number; reason: InvalidReason | "duplicate" };

export interface Opened {
  prompts: Prompt[];
  invalid: { position: number; reason: InvalidReason | "duplicate" }[];
}

type Envelope = { ok: true; list: unknown[] } | { ok: false; problem: FileProblem };

function openEnvelope(text: string): Envelope {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\ufeff/, ""));
  } catch {
    return { ok: false, problem: { code: "json" } };
  }
  if (!isRecord(raw) || own(raw, "format") !== FORMAT_NAME) {
    return { ok: false, problem: { code: "format" } };
  }
  const version = own(raw, "version");
  if (typeof version === "number" && version > FORMAT_VERSION) {
    return { ok: false, problem: { code: "newer" } };
  }
  const list = own(raw, "prompts");
  if (version !== FORMAT_VERSION || !Array.isArray(list)) {
    return { ok: false, problem: { code: "format" } };
  }
  return { ok: true, list };
}

/** Sorts readable prompts from the others. */
export function openLibrary(
  text: string,
): ({ ok: true } & Opened) | Extract<Envelope, { ok: false }> {
  const envelope = openEnvelope(text);
  if (!envelope.ok) return envelope;
  if (envelope.list.length > LIMITS.prompts) return { ok: false, problem: { code: "count" } };
  const seen = new Set<string>();
  const opened: Opened = { prompts: [], invalid: [] };
  envelope.list.forEach((item, index) => {
    const prompt = checkPrompt(item);
    const position = index + 1;
    if (!prompt.ok) opened.invalid.push({ position, reason: prompt.reason });
    else if (seen.has(prompt.value.id)) opened.invalid.push({ position, reason: "duplicate" });
    else {
      seen.add(prompt.value.id);
      opened.prompts.push(prompt.value);
    }
  });
  return { ok: true, ...opened };
}

type FileReading = { ok: true; prompts: Prompt[] } | { ok: false; problem: FileProblem };

/** An imported file is accepted whole or refused whole. */
export function readLibraryFile(bytes: Uint8Array): FileReading {
  if (bytes.byteLength > LIMITS.fileBytes) return { ok: false, problem: { code: "size" } };
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, problem: { code: "encoding" } };
  }
  const opened = openLibrary(text);
  if (!opened.ok) return opened;
  const [invalid] = opened.invalid;
  if (invalid) return { ok: false, problem: { code: "prompt", ...invalid } };
  if (!opened.prompts.length) return { ok: false, problem: { code: "empty" } };
  return { ok: true, prompts: opened.prompts };
}

export type ImportChoice = "both" | "replace" | "skip";

export interface ImportItem {
  prompt: Prompt;
  /** `same`: the library already holds everything the file has for this prompt. */
  status: "new" | "same" | "present";
  /** False when both histories together exceed the limit. */
  replaceable: boolean;
}

/** Local history first, then what only the file knows, ending with the current version of the file. */
function mergeVersions(local: Prompt, incoming: Prompt, now: string): Prompt["versions"] {
  const known = (version: Version) => local.versions.some((item) => sameVersion(item, version));
  const added = incoming.versions.filter((version) => !known(version));
  const wanted = currentVersion(incoming);
  const last = added.at(-1);
  const ending = last && sameVersion(last, wanted) ? [] : [{ ...wanted, savedAt: now }];
  return [...local.versions, ...added, ...ending];
}

function holdsAll(local: Prompt, incoming: Prompt): boolean {
  return (
    sameVersion(currentVersion(local), currentVersion(incoming)) &&
    incoming.versions.every((version) => local.versions.some((item) => sameVersion(item, version)))
  );
}

export function planImport(library: Library, incoming: readonly Prompt[]): ImportItem[] {
  return incoming.map((prompt) => {
    const local = findPrompt(library, prompt.id);
    if (!local) return { prompt, status: "new", replaceable: false };
    if (holdsAll(local, prompt)) return { prompt, status: "same", replaceable: false };
    const merged = mergeVersions(local, prompt, "");
    return { prompt, status: "present", replaceable: merged.length <= LIMITS.versions };
  });
}

/** Adds " (2)", " (3)"... to the current title so that both prompts can be told apart. */
function asCopy(prompt: Prompt, id: string, titles: ReadonlySet<string>): Prompt {
  const current = currentVersion(prompt);
  let title = current.title;
  for (let number = 2; titles.has(title); number += 1) {
    const suffix = " (" + String(number) + ")";
    title = current.title.slice(0, LIMITS.title - suffix.length).trimEnd() + suffix;
  }
  const renamed = { ...current, title };
  const [first, ...rest] = prompt.versions;
  const versions = rest.length
    ? ([first, ...rest.slice(0, -1), renamed] as const)
    : ([renamed] as const);
  return { ...prompt, id, versions };
}

export interface ImportContext {
  now: string;
  createId: () => string;
}

/** `changed`: the library moved since the preview, which must be shown again. */
export function applyImport(
  library: Library,
  plan: readonly ImportItem[],
  choices: ReadonlyMap<string, ImportChoice>,
  { now, createId }: ImportContext,
): Outcome<"changed" | "prompts"> {
  const fresh = planImport(
    library,
    plan.map(({ prompt }) => prompt),
  );
  const moved = fresh.some(
    (item, index) =>
      item.status !== plan[index]?.status || item.replaceable !== plan[index].replaceable,
  );
  if (moved) return { ok: false, problem: "changed" };
  const result = new Map(library.map((prompt) => [prompt.id, prompt]));
  const titles = new Set(library.map((prompt) => currentVersion(prompt).title));
  for (const { prompt, status, replaceable } of fresh) {
    const choice = choices.get(prompt.id) ?? "skip";
    const local = result.get(prompt.id);
    if (status === "new") result.set(prompt.id, prompt);
    else if (status === "present" && choice === "both") {
      const copy = asCopy(prompt, createId(), titles);
      titles.add(currentVersion(copy).title);
      result.set(copy.id, copy);
    } else if (status === "present" && choice === "replace" && replaceable && local) {
      result.set(prompt.id, { ...local, versions: mergeVersions(local, prompt, now) });
    }
  }
  if (result.size > LIMITS.prompts) return { ok: false, problem: "prompts" };
  return { ok: true, library: [...result.values()] };
}
