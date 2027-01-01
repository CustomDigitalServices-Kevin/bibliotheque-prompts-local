import { expect, test } from "vitest";
import {
  competingPresets,
  fillTemplate,
  ignoredBraces,
  missingVariables,
  parseTemplate,
  variableNames,
  withPresets,
} from "./variables";

const names = (text: string) => variableNames(parseTemplate(text));
const fill = (text: string, values: Record<string, string> = {}) =>
  fillTemplate(parseTemplate(text), new Map(Object.entries(values)))
    .map((part) => part.text)
    .join("");

test("a straight and a curly apostrophe make one variable", () => {
  expect(names("{{l'âge}} {{l\u2019âge}}")).toEqual(["l'âge"]);
});

test("lists each variable once, in order, with accents and spaces", () => {
  expect(names("{{prénom}} {{ nom  du client }} {{prénom}} {{l'objet}}")).toEqual([
    "prénom",
    "nom du client",
    "l'objet",
  ]);
  // The same letter typed as one or two code points is one variable.
  expect(names("{{pr\u00e9nom}} {{pre\u0301nom}}")).toEqual(["pr\u00e9nom"]);
});

test("FICHE: a missing variable is reported and keeps its marker", () => {
  const parts = parseTemplate("Bonjour {{nom}}, le {{date}} à {{lieu}}");
  const values = new Map([
    ["nom", "Ada"],
    ["date", "   "],
  ]);
  expect(missingVariables(parts, values)).toEqual(["date", "lieu"]);
  expect(fillTemplate(parts, values)).toEqual([
    { text: "Bonjour ", state: "text" },
    { text: "Ada", state: "filled" },
    { text: ", le ", state: "text" },
    { text: "{{date}}", state: "missing" },
    { text: " à ", state: "text" },
    { text: "{{lieu}}", state: "missing" },
  ]);
});

test("a default value fills the variable until something is typed", () => {
  const parts = parseTemplate(
    "{{ton := cordial}} {{ton:=autre}} {{sujet}} {{ton}} {{url:=a=b}} {{x:=}}",
  );
  expect(variableNames(parts)).toEqual(["ton", "sujet", "url", "x"]);
  const text = (typed: [string, string][]) =>
    fillTemplate(parts, withPresets(parts, new Map(typed)))
      .map((part) => part.text)
      .join("");
  expect(text([])).toBe("cordial cordial {{sujet}} cordial a=b {{x:=}}");
  expect(text([["ton", "sec"]])).toBe("sec sec {{sujet}} sec a=b {{x:=}}");
  // An erased field is empty, not back to its default.
  expect(text([["ton", ""]])).toBe("{{ton}} {{ton}} {{sujet}} {{ton}} a=b {{x:=}}");
  expect(missingVariables(parts, withPresets(parts, new Map()))).toEqual(["sujet", "x"]);
  expect(competingPresets(parts)).toEqual(["ton"]);
});

test.each([
  "{{a == b}} {{#if a=b}} {{=x}} {{a = b}}",
  "<input {{input type=text}}> e^{{x=1}} {{t 'key' count=3}} {{item => item.name}}",
  "{{! note }} {{!-- note --}} {{!}} {{ $x := 1 }}",
])("leaves other template languages untouched and says so: %s", (text) => {
  expect(names(text)).toEqual([]);
  expect(fill(text)).toBe(text);
  expect(ignoredBraces(parseTemplate(text)).length).toBeGreaterThan(0);
});

test("an empty variable stays exactly as it was written", () => {
  const text = "{{ user.name }} {{l\u2019objet}}";
  expect(fill(text)).toBe(text);
});

test("writes literal braces with an exclamation mark", () => {
  expect(names("{{!nom}}")).toEqual([]);
  expect(fill("{{!nom}} {{!!nom}} {{!ton:=sec}}")).toBe("{{nom}} {{!nom}} {{ton:=sec}}");
});

test("leaves other braces, JSON and Windows paths untouched", () => {
  const text = 'a { b } {"a":{"b":1}} {{#if x}} {{}} {{ouvert C:\\dir\\ {{a\nb}} }}';
  expect(fill(text)).toBe(text);
  expect(names(text)).toEqual([]);
  expect(ignoredBraces(parseTemplate(text))).toEqual(["{{#if x}}", "{{}}"]);
  expect(fill("C:\\{{dossier}} {{{x}}}", { dossier: "tmp", x: "1" })).toBe("C:\\tmp {1}");
});

test("inserts values once, whatever they contain", () => {
  expect(fill("{{a}}-{{b}}", { a: "{{b}} $& $1", b: "<b>" })).toBe("{{b}} $& $1-<b>");
});

test("treats object property names like any other variable", () => {
  const parts = parseTemplate("{{__proto__}} {{constructor}}");
  expect(missingVariables(parts, new Map())).toEqual(["__proto__", "constructor"]);
  const values = new Map([["__proto__", "x"]]);
  expect(missingVariables(parts, values)).toEqual(["constructor"]);
  expect(Object.hasOwn(Object.prototype, "x")).toBe(false);
});

test("limits a name to 60 characters", () => {
  expect(names("{{" + "a".repeat(60) + "}}")).toHaveLength(1);
  expect(names("{{" + "a".repeat(61) + "}}")).toHaveLength(0);
});

test("stays fast on a text made of braces", () => {
  const start = performance.now();
  parseTemplate("{".repeat(20_000));
  parseTemplate("{{a".repeat(6_600));
  expect(performance.now() - start).toBeLessThan(500);
});
