import { describe, expect, test } from "vitest";
import { NOW, prompt, version } from "../test/fixtures";
import { examplePrompts } from "./examples";
import { type Library, LIMITS, type Prompt } from "./model";
import {
  applyImport,
  choiceFor,
  type ImportChoice,
  planImport,
  readLibraryFile,
  serialize,
} from "./transfer";
import { fillTemplate, parseTemplate, variableNames } from "./variables";

const encode = (text: string) => new TextEncoder().encode(text);
const read = (text: string) => readLibraryFile(encode(text));
const v1 = version("un", 1);
const v2 = version("deux", 2);
const v3 = version("trois", 3);

let copies = 0;
const context = { now: NOW, createId: () => "copy-" + String((copies += 1)) };

function importInto(library: Library, incoming: Prompt[], choice?: ImportChoice) {
  const choices = new Map(choice ? incoming.map(({ id }) => [id, choice]) : []);
  const result = applyImport(library, planImport(library, incoming), choices, context);
  if (!result.ok) throw Error(result.problem);
  return result.library;
}

test("FICHE: export then import gives back the same prompts and versions", () => {
  const awkward = version('Accents é 漢字 🎉 "quotes" \\ </script>\n\t{{nom}} \ud800', 4);
  const library = [{ ...prompt("a", v1, v2, awkward), favorite: true }, prompt("b", v3)];
  const file = read(serialize(library));
  expect(file).toEqual({ ok: true, prompts: library });
  expect(importInto([], library)).toEqual(library);
  expect(planImport(library, library).map(({ status }) => status)).toEqual(["same", "same"]);
});

test("the exported file carries its format number", () => {
  expect(JSON.parse(serialize([]))).toEqual({
    format: "cds-prompt-library",
    version: 1,
    prompts: [],
  });
});

describe("a prompt already present", () => {
  const local = { ...prompt("a", v1, v2), favorite: true };

  test("is ignored by default", () => {
    expect(importInto([local], [prompt("a", v1, v3)])).toEqual([local]);
  });

  test("replaced: local history first, then what the file adds", () => {
    const [merged] = importInto([local], [prompt("a", v1, v3)], "replace");
    expect(merged).toEqual({ ...prompt("a", v1, v2, v3), favorite: true });
  });

  test("replaced by an older state: that state becomes a new version", () => {
    const [merged] = importInto([local], [prompt("a", v1)], "replace");
    expect(merged?.versions).toEqual([v1, v2, { ...v1, savedAt: NOW }]);
    // The same file again has nothing left to bring.
    expect(planImport(merged ? [merged] : [], [prompt("a", v1)])[0]?.status).toBe("same");
  });

  test("kept twice: the copy gets its own identifier and title", () => {
    const [first, second, third] = importInto(
      importInto([local], [prompt("a", v1, v3)], "both"),
      [prompt("a", v1, v3)],
      "both",
    );
    expect(first).toEqual(local);
    expect(second?.versions).toEqual([v1, { ...v3, title: "Titre (2)" }]);
    expect(third?.versions.at(-1)?.title).toBe("Titre (3)");
    expect(new Set([first?.id, second?.id, third?.id]).size).toBe(3);
  });

  test("a copy of a very long title stays within 120 characters", () => {
    const long = prompt("a", version("x", 5, "t".repeat(120)));
    const copy = importInto([long], [prompt("a", version("y", 6, "t".repeat(120)))], "both")[1];
    expect(copy?.versions[0].title).toBe("t".repeat(116) + " (2)");
  });

  test("cannot be replaced beyond 50 versions", () => {
    const [first, ...rest] = Array.from({ length: 49 }, (_, i) => version("t" + String(i)));
    const long = prompt("a", first ?? v1, ...rest);
    expect(planImport([long], [prompt("a", v3)])[0]?.replaceable).toBe(true);
    expect(planImport([long], [prompt("a", v2, v3)])[0]?.replaceable).toBe(false);
    expect(importInto([long], [prompt("a", v2, v3)], "replace")).toEqual([long]);
  });
});

test("asks for a new check when the library changed since the preview", () => {
  const plan = planImport([], [prompt("a", v1)]);
  const result = applyImport([prompt("a", v2)], plan, new Map(), context);
  expect(result).toEqual({ ok: false, problem: "changed" });
});

test("a choice that no longer applies never does something else", () => {
  const item = { prompt: prompt("a", v1), replaceable: true };
  const choose = (status: "new" | "same" | "present", choice: ImportChoice) =>
    choiceFor({ ...item, status }, new Map([["a", choice]]));
  expect(choose("new", "replace")).toBe("add");
  expect(choose("present", "add")).toBe("skip");
  expect(choose("same", "both")).toBe("skip");
});

test("a new prompt can be skipped", () => {
  const incoming = [prompt("a", v1), prompt("b", v2)];
  const choices = new Map([["a", "skip" as const]]);
  const result = applyImport([], planImport([], incoming), choices, context);
  expect(result.ok && result.library).toEqual([incoming[1]]);
});

test("refuses an import that would exceed 500 prompts", () => {
  const many = Array.from({ length: LIMITS.prompts }, (_, i) => prompt("p" + String(i), v1));
  const result = applyImport(many, planImport(many, [prompt("a", v1)]), new Map(), context);
  expect(result).toEqual({ ok: false, problem: "prompts" });
});

describe("file problems", () => {
  const wrap = (prompts: unknown, version: unknown = 1) =>
    JSON.stringify({ format: "cds-prompt-library", version, prompts });
  const base = prompt("a", v1);
  const many = Array.from({ length: 501 }, (_, i) => prompt("p" + String(i), v1));
  test.each([
    ["not json", "json"],
    ["[".repeat(100_000), "json"],
    ["null", "format"],
    ["[]", "format"],
    ['{"format":"other","version":1,"prompts":[]}', "format"],
    ['{"__proto__":{"format":"cds-prompt-library","version":1,"prompts":[]}}', "format"],
    [wrap([], "1"), "format"],
    [wrap({}), "format"],
    [wrap([], 2), "newer"],
    [wrap([]), "empty"],
    [wrap(many), "count"],
  ])("%.60s", (text, code) => {
    expect(read(text)).toEqual({ ok: false, problem: { code } });
  });

  test.each([
    [null, "shape"],
    [{ ...base, id: "a b" }, "id"],
    [{ ...base, id: "" }, "id"],
    [{ ...base, favorite: 1 }, "favorite"],
    [{ ...base, versions: [] }, "versions"],
    [{ ...base, versions: { length: 1 } }, "versions"],
    [{ ...base, versions: Array(51).fill(v1) }, "versions"],
    [{ ...base, versions: ["x"] }, "shape"],
    [{ ...base, versions: [{ ...v1, savedAt: "2026-02-30T10:00:00Z" }] }, "date"],
    [{ ...base, versions: [{ ...v1, savedAt: "hier" }] }, "date"],
    [{ ...base, versions: [{ ...v1, title: "  " }] }, "title"],
    [{ ...base, versions: [{ ...v1, title: "t".repeat(121) }] }, "title"],
    [{ ...base, versions: [{ ...v1, category: null }] }, "category"],
    [{ ...base, versions: [{ ...v1, category: "c".repeat(61) }] }, "category"],
    [{ ...base, versions: [{ ...v1, text: "" }] }, "text"],
    [{ ...base, versions: [{ ...v1, text: "x".repeat(20_001) }] }, "text"],
    [{ ...base, id: "ok" }, "duplicate"],
  ])("names the wrong prompt: %j", (item, reason) => {
    const text = wrap([prompt("ok", v1), item]);
    expect(read(text)).toEqual({ ok: false, problem: { code: "prompt", position: 2, reason } });
  });
});

test("size and encoding are checked before the content", () => {
  const large = readLibraryFile(new Uint8Array(LIMITS.fileBytes + 1));
  expect(large).toEqual({ ok: false, problem: { code: "size" } });
  const latin1 = readLibraryFile(new Uint8Array([0x22, 0xe9, 0x22]));
  expect(latin1).toEqual({ ok: false, problem: { code: "encoding" } });
});

test("a hostile file changes nothing outside its own prompts", () => {
  const text = `\ufeff{"format":"cds-prompt-library","version":1,"__proto__":{"polluted":1},
    "prompts":[{"id":"__proto__","favorite":false,"__proto__":{"polluted":1},"extra":"x",
    "versions":[{"savedAt":"2026-01-01T10:00:00Z","title":" a\\n b ","category":"__proto__",
    "text":"l1\\r\\nl2","__proto__":{"polluted":1}}]}]}`;
  const file = read(text);
  const expected = prompt("__proto__", {
    savedAt: "2026-01-01T10:00:00Z",
    title: "a b",
    category: "__proto__",
    text: "l1\nl2",
  });
  expect(file).toStrictEqual({ ok: true, prompts: [expected] });
  expect(importInto([], [expected])).toStrictEqual([expected]);
  expect("polluted" in {}).toBe(false);
});

test("the examples are valid, in both languages, and use variables", () => {
  for (const language of ["fr", "en"] as const) {
    const prompts = examplePrompts(language);
    expect(prompts).toHaveLength(8);
    expect(read(serialize(prompts))).toEqual({ ok: true, prompts });
    for (const { versions } of prompts) {
      expect(variableNames(parseTemplate(versions[0].text)).length).toBeGreaterThan(0);
    }
  }
  const template = examplePrompts("en")[7]?.versions[0].text ?? "";
  const filled = fillTemplate(parseTemplate(template), new Map([["situation", "a visit"]]));
  expect(filled.map(({ text }) => text).join("")).toContain("{{first name}}, {{date}}, {{link}}");
});
