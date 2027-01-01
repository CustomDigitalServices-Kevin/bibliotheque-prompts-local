import { expect, test } from "vitest";
import { NOW, prompt, version } from "../test/fixtures";
import {
  addMissing,
  categoriesOf,
  done,
  dropOldestVersions,
  filterLibrary,
  putBack,
  removePrompt,
  restoreVersion,
  saveDraft,
  setFavorite,
} from "./library";
import { currentVersion, type Library, LIMITS, type Prompt } from "./model";

const v1 = version("un", 1);
const v2 = version("deux", 2);
const library: Library = [prompt("a", v1, v2), prompt("b", version("autre", 3, "Zoé", ""))];
const content = { title: "Titre", category: "Test", text: "trois" };

function full(): Prompt {
  const [first, ...rest] = Array.from({ length: 50 }, (_, index) => version("t" + String(index)));
  return prompt("full", first ?? v1, ...rest);
}

test("saving adds a version at the end and keeps the others", () => {
  const result = saveDraft(library, { id: "a", base: v2, content }, NOW);
  expect(result).toEqual(
    done([prompt("a", v1, v2, { savedAt: NOW, ...content }), library[1] as Prompt]),
  );
});

test("saving the same content adds nothing", () => {
  const same = { title: "Titre", category: "Test", text: "deux" };
  const result = saveDraft(library, { id: "a", base: v2, content: same }, NOW);
  expect(result.ok && result.library).toBe(library);
});

test("FICHE: restoring an old version creates a new one and erases nothing", () => {
  const result = restoreVersion(library, "a", v1, NOW);
  expect(result.ok && result.library[0]?.versions).toEqual([v1, v2, { ...v1, savedAt: NOW }]);
  expect(restoreVersion(library, "missing", v1, NOW)).toEqual({ ok: false, problem: "gone" });
});

test("a change made in another tab is never overwritten silently", () => {
  const draft = { id: "a", base: v1, content };
  expect(saveDraft(library, draft, NOW)).toEqual({ ok: false, problem: "conflict" });
  const forced = saveDraft(library, draft, NOW, true);
  expect(forced.ok && forced.library[0]?.versions).toEqual([v1, v2, { savedAt: NOW, ...content }]);
});

test("a prompt deleted in another tab is only created again on request", () => {
  const draft = { id: "gone", base: v1, content };
  expect(saveDraft(library, draft, NOW)).toEqual({ ok: false, problem: "gone" });
  const forced = saveDraft(library, draft, NOW, true);
  expect(forced.ok && forced.library.at(-1)).toEqual(prompt("gone", { savedAt: NOW, ...content }));
});

test("refuses a 51st version until the oldest ones are deleted on request", () => {
  const prompts = [full()];
  const draft = { id: "full", base: version("t49"), content };
  expect(saveDraft(prompts, draft, NOW)).toEqual({ ok: false, problem: "versions" });
  expect(restoreVersion(prompts, "full", v1, NOW)).toEqual({ ok: false, problem: "versions" });
  const lighter = dropOldestVersions(prompts, "full", 10);
  expect(lighter[0]?.versions).toHaveLength(40);
  expect(lighter[0]?.versions[0].text).toBe("t10");
  expect(saveDraft(lighter, draft, NOW).ok).toBe(true);
});

test("dropping versions always keeps the current one", () => {
  expect(dropOldestVersions(library, "a", 10)[0]?.versions).toEqual([v2]);
  expect(dropOldestVersions(library, "missing", 10)).toBe(library);
});

test("refuses more than 500 prompts", () => {
  const many = Array.from({ length: LIMITS.prompts }, (_, i) => prompt("p" + String(i), v1));
  const draft = { id: "new", base: null, content };
  expect(saveDraft(many, draft, NOW)).toEqual({ ok: false, problem: "prompts" });
  expect(addMissing(many, library)).toEqual({ ok: false, problem: "prompts" });
  expect(saveDraft(many.slice(1), draft, NOW).ok).toBe(true);
});

test("deletes, undoes and never adds the same prompt twice", () => {
  const removed = removePrompt(library, "a");
  expect(removed.map(({ id }) => id)).toEqual(["b"]);
  const undone = addMissing(removed, [library[0] as Prompt]);
  expect(undone.ok && undone.library.map(({ id }) => id)).toEqual(["b", "a"]);
  expect(addMissing(library, library)).toEqual(done(library));
});

test("filters by text without accents, category and favorite", () => {
  const all = { search: "", category: null, favoritesOnly: false };
  const ids = (list: Prompt[]) => list.map(({ id }) => id);
  expect(ids(filterLibrary(library, all))).toEqual(["a", "b"]);
  expect(ids(filterLibrary(library, { ...all, search: " ZOE " }))).toEqual(["b"]);
  expect(ids(filterLibrary(library, { ...all, search: "deux" }))).toEqual(["a"]);
  // Only the current version is searched.
  expect(ids(filterLibrary(library, { ...all, search: "un" }))).toEqual([]);
  expect(ids(filterLibrary(library, { ...all, category: "" }))).toEqual(["b"]);
  const marked = setFavorite(library, "b", true);
  expect(ids(filterLibrary(marked, all))).toEqual(["b", "a"]);
  expect(ids(filterLibrary(marked, { ...all, favoritesOnly: true }))).toEqual(["b"]);
  expect(categoriesOf(library)).toEqual(["", "Test"]);
});

test("the current version is the last one", () => {
  expect(currentVersion(library[0] as Prompt)).toBe(v2);
});

test("restoring what is already current adds nothing", () => {
  const result = restoreVersion(library, "a", v2, NOW);
  expect(result.ok && result.library).toBe(library);
});

test("undoing a deletion joins the history of a prompt saved again meanwhile", () => {
  const again = version("encore", 4);
  const restored = putBack(
    [prompt("a", again)],
    { ...prompt("a", v1, v2), favorite: true },
    "copy",
  );
  expect(restored).toEqual(done([{ ...prompt("a", v1, v2, again), favorite: true }]));
  const both = putBack([prompt("full", again)], full(), "copy");
  expect(both.ok && both.library.map(({ id, versions }) => [id, versions.length])).toEqual([
    ["full", 1],
    ["copy", 50],
  ]);
  expect(both.ok && both.library[1]?.versions.at(-1)?.title).toBe("Titre (2)");
  expect(putBack([], prompt("a", v1), "copy")).toEqual(done([prompt("a", v1)]));
});
