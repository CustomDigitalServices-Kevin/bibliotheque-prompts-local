import {
  type Content,
  currentVersion,
  type Library,
  LIMITS,
  type Prompt,
  sameContent,
  sameVersion,
  type Version,
} from "./model";

export type EditProblem =
  /** The prompt changed since the draft was started. */
  | "conflict"
  /** The prompt was deleted since the draft was started. */
  | "gone"
  | "versions"
  | "prompts";

export type Outcome<P extends string> = { ok: true; library: Library } | { ok: false; problem: P };

export const done = (library: Library) => ({ ok: true, library }) as const;
const refused = <P extends string>(problem: P) => ({ ok: false, problem }) as const;

export function findPrompt(library: Library, id: string): Prompt | undefined {
  return library.find((prompt) => prompt.id === id);
}

function replacePrompt(library: Library, next: Prompt): Library {
  return library.map((prompt) => (prompt.id === next.id ? next : prompt));
}

function append(library: Library, prompt: Prompt, version: Version): Outcome<EditProblem> {
  if (prompt.versions.length >= LIMITS.versions) return refused("versions");
  const versions = [...prompt.versions, version] as const;
  return done(replacePrompt(library, { ...prompt, versions }));
}

export interface Draft {
  id: string;
  /** The version the edit started from, null for a new prompt. */
  base: Version | null;
  content: Content;
}

/**
 * Adds a version and never rewrites one. `force` answers a conflict: the other version stays in
 * the history, and a prompt deleted elsewhere is created again.
 */
export function saveDraft(
  library: Library,
  draft: Draft,
  savedAt: string,
  force = false,
): Outcome<EditProblem> {
  const { id, base, content } = draft;
  const prompt = findPrompt(library, id);
  const version = { savedAt, ...content };
  if (!prompt) {
    if (base && !force) return refused("gone");
    if (library.length >= LIMITS.prompts) return refused("prompts");
    return done([...library, { id, favorite: false, versions: [version] }]);
  }
  const current = currentVersion(prompt);
  if (sameContent(current, content)) return done(library);
  if (!force && (!base || !sameVersion(current, base))) return refused("conflict");
  return append(library, prompt, version);
}

/** Adds " (2)", " (3)"... until the title is free. */
export function freeTitle(title: string, taken: ReadonlySet<string>): string {
  let free = title;
  for (let number = 2; taken.has(free); number += 1) {
    const suffix = " (" + String(number) + ")";
    free = title.slice(0, LIMITS.title - suffix.length).trimEnd() + suffix;
  }
  return free;
}

export const titlesOf = (library: Library): Set<string> =>
  new Set(library.map((prompt) => currentVersion(prompt).title));

/** Copies an old version to the end of the history. */
export function restoreVersion(
  library: Library,
  id: string,
  { title, category, text }: Version,
  savedAt: string,
): Outcome<EditProblem> {
  const prompt = findPrompt(library, id);
  if (!prompt) return refused("gone");
  if (sameContent(currentVersion(prompt), { title, category, text })) return done(library);
  return append(library, prompt, { savedAt, title, category, text });
}

/** The current version always stays. */
export function dropOldestVersions(library: Library, id: string, count: number): Library {
  const prompt = findPrompt(library, id);
  if (!prompt) return library;
  const [first, ...rest] = prompt.versions.slice(Math.min(count, prompt.versions.length - 1));
  return first ? replacePrompt(library, { ...prompt, versions: [first, ...rest] }) : library;
}

export function setFavorite(library: Library, id: string, favorite: boolean): Library {
  return library.map((prompt) => (prompt.id === id ? { ...prompt, favorite } : prompt));
}

export function removePrompt(library: Library, id: string): Library {
  return library.filter((prompt) => prompt.id !== id);
}

/** Renames the current version so that both prompts can be told apart. */
export function asCopy(prompt: Prompt, id: string, titles: ReadonlySet<string>): Prompt {
  const current = currentVersion(prompt);
  const renamed = { ...current, title: freeTitle(current.title, titles) };
  const [first, ...rest] = prompt.versions;
  const versions = rest.length
    ? ([first, ...rest.slice(0, -1), renamed] as const)
    : ([renamed] as const);
  return { ...prompt, id, versions };
}

/**
 * Undoes a deletion. A prompt saved again in the meantime keeps its text and gets its history back.
 * Beyond the limit of versions, the deleted prompt comes back as a copy instead.
 */
export function putBack(library: Library, removed: Prompt, copyId: string): Outcome<"prompts"> {
  const prompt = findPrompt(library, removed.id);
  if (!prompt) return addMissing(library, [removed]);
  const known = (version: Version) => prompt.versions.some((item) => sameVersion(item, version));
  const [first, ...rest] = [
    ...removed.versions.filter((version) => !known(version)),
    ...prompt.versions,
  ];
  if (!first || rest.length >= LIMITS.versions) {
    return addMissing(library, [asCopy(removed, copyId, titlesOf(library))]);
  }
  const favorite = prompt.favorite || removed.favorite;
  return done(replacePrompt(library, { ...prompt, favorite, versions: [first, ...rest] }));
}

/** Adds the prompts whose id is absent. */
export function addMissing(library: Library, prompts: readonly Prompt[]): Outcome<"prompts"> {
  const added = prompts.filter(({ id }) => !findPrompt(library, id));
  if (library.length + added.length > LIMITS.prompts) return refused("prompts");
  return done([...library, ...added]);
}

export function categoriesOf(library: Library): string[] {
  const names = new Set(library.map((prompt) => currentVersion(prompt).category));
  return [...names].sort((first, second) => first.localeCompare(second));
}

export interface Filter {
  search: string;
  /** Null shows every category. */
  category: string | null;
  favoritesOnly: boolean;
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Favorites first, then by title. */
export function filterLibrary(library: Library, filter: Filter): Prompt[] {
  const wanted = fold(filter.search.trim());
  return library
    .map((prompt) => ({ prompt, current: currentVersion(prompt) }))
    .filter(
      ({ prompt, current }) =>
        (filter.category === null || current.category === filter.category) &&
        (!filter.favoritesOnly || prompt.favorite) &&
        (!wanted ||
          fold([current.title, current.category, current.text].join("\n")).includes(wanted)),
    )
    .sort(
      (first, second) =>
        Number(second.prompt.favorite) - Number(first.prompt.favorite) ||
        first.current.title.localeCompare(second.current.title),
    )
    .map(({ prompt }) => prompt);
}
