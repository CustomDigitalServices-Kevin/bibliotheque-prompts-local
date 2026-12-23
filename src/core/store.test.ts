import { expect, test } from "vitest";
import { NOW, prompt, version } from "../test/fixtures";
import { done, saveDraft } from "./library";
import { LIMITS } from "./model";
import { chooseStorage, type KeyValue, LibraryStore, memoryStorage } from "./store";
import { serialize } from "./transfer";

const KEY = "library";
const a = prompt("a", version("un"));
const b = prompt("b", version("deux"));

function stored(raw: string | null) {
  const storage = memoryStorage();
  if (raw !== null) storage.setItem(KEY, raw);
  return { storage, store: new LibraryStore(storage, KEY) };
}

const refusing = (raw: string | null): KeyValue => ({
  getItem: () => raw,
  setItem: () => {
    throw new DOMException("full", "QuotaExceededError");
  },
});

test("starts empty, then reads what it wrote", () => {
  const { store } = stored(null);
  expect(store.read()).toEqual({ library: [], damaged: null });
  expect(store.change(() => done([a]))).toEqual({ ok: true, library: [a] });
  expect(store.read()).toEqual({ library: [a], damaged: null });
});

test("two tabs: a change starts from what the other tab stored", () => {
  const { storage, store } = stored(serialize([a]));
  store.read();
  const other = new LibraryStore(storage, KEY);
  other.change((library) => done([...library, b]));
  const content = { title: "Titre", category: "", text: "nouveau" };
  store.change((library) => saveDraft(library, { id: "a", base: a.versions[0], content }, NOW));
  const { library } = store.read();
  expect(library.map(({ id, versions }) => [id, versions.length])).toEqual([
    ["a", 2],
    ["b", 1],
  ]);
});

test("a refused operation writes nothing", () => {
  const { store } = stored(serialize([a]));
  const result = store.change(() => ({ ok: false, problem: "conflict" }));
  expect(result).toEqual({ ok: false, problem: { code: "conflict" } });
  expect(store.read().library).toEqual([a]);
});

test("a full storage keeps the library and hands back the change", () => {
  const store = new LibraryStore(refusing(serialize([a])), KEY);
  const result = store.change((library) => done([...library, b]));
  expect(result).toEqual({ ok: false, problem: { code: "write", library: [a, b] } });
  expect(store.read().library).toEqual([a]);
});

test("refuses a library above the announced size", () => {
  const { store } = stored(null);
  const [first, ...rest] = Array.from({ length: 50 }, () => version("x".repeat(LIMITS.text)));
  const large = ["a", "b", "c", "d"].map((id) => prompt(id, first ?? version("x"), ...rest));
  // 4 prompts of 50 versions of 20,000 characters: 4 million, plus titles and dates.
  const result = store.change(() => done(large));
  expect(result.ok ? null : result.problem.code).toBe("size");
  expect(store.change(() => done(large.slice(1))).ok).toBe(true);
});

test("unreadable content blocks every write until the user decides", () => {
  const { storage, store } = stored("{oops");
  expect(store.read()).toEqual({ library: [], damaged: { raw: "{oops", lost: null } });
  expect(store.change(() => done([a]))).toEqual({ ok: false, problem: { code: "damaged" } });
  expect(storage.getItem(KEY)).toBe("{oops");
  expect(store.repair()).toEqual({ ok: true, library: [] });
  expect(store.change(() => done([a])).ok).toBe(true);
});

test("content of a newer version is never replaced", () => {
  const raw = JSON.stringify({ format: "cds-prompt-library", version: 2, prompts: [a] });
  const { storage, store } = stored(raw);
  expect(store.read().damaged).toEqual({ raw, lost: null, isNewer: true });
  const refused = { ok: false, problem: { code: "newer" } };
  expect(store.change(() => done([a]))).toEqual(refused);
  expect(store.repair()).toEqual(refused);
  expect(storage.getItem(KEY)).toBe(raw);
});

test("one damaged prompt does not hide the others", () => {
  const raw = JSON.stringify({ format: "cds-prompt-library", version: 1, prompts: [a, { id: 1 }] });
  const { store } = stored(raw);
  expect(store.read()).toEqual({ library: [a], damaged: { raw, lost: 1 } });
  store.repair();
  expect(store.read()).toEqual({ library: [a], damaged: null });
});

test("works in memory when the browser forbids storage", () => {
  const { storage, persistent } = chooseStorage(() => {
    throw new DOMException("denied", "SecurityError");
  }, KEY);
  expect(persistent).toBe(false);
  const store = new LibraryStore(storage, KEY);
  store.change(() => done([a]));
  expect(store.read().library).toEqual([a]);
  expect(chooseStorage(memoryStorage, KEY).persistent).toBe(true);
});

test("keeps the known library when access is withdrawn later", () => {
  const storage = memoryStorage();
  let open = true;
  const guarded: KeyValue = {
    getItem: (key) => {
      if (!open) throw new DOMException("denied", "SecurityError");
      return storage.getItem(key);
    },
    setItem: (key, value) => {
      if (!open) throw new DOMException("denied", "SecurityError");
      storage.setItem(key, value);
    },
  };
  const store = new LibraryStore(guarded, KEY);
  store.change(() => done([a]));
  open = false;
  const result = store.change((library) => done([...library, b]));
  expect(result).toEqual({ ok: false, problem: { code: "write", library: [a, b] } });
});
