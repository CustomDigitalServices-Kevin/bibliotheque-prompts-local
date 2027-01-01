/**
 * `{{name}}` is a variable, `{{name:=value}}` one with a default value, `{{!other}}` writes `{{other}}`.
 * Any other pair of braces is left untouched, so JSON and other template languages survive.
 */
const BRACES = /\{\{([^{}\n]*)\}\}/g;
const NAME = /^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_ .'’-]*$/u;
export const MAX_VARIABLE_NAME = 60;

export type Part =
  | { kind: "text"; text: string }
  | { kind: "ignored"; text: string }
  | { kind: "variable"; name: string; preset: string; raw: string };

function variableName(content: string): string | null {
  // Word processors turn a straight apostrophe into a curly one: both name the same variable.
  const name = content.trim().replace(/\s+/g, " ").replaceAll("\u2019", "'").normalize("NFC");
  return name.length <= MAX_VARIABLE_NAME && NAME.test(name) ? name : null;
}

/** A plain `=` belongs to other template languages: `{{a = b}}`, `{{t 'key' count=3}}`, `e^{{x=1}}`. */
function splitPreset(content: string): { name: string; preset: string } {
  const equal = content.indexOf(":=");
  if (equal < 0) return { name: content, preset: "" };
  return { name: content.slice(0, equal), preset: content.slice(equal + 2).trim() };
}

/** `{{! note }}` and `{{!-- note --}}` are comments of other template languages. */
const LITERAL = /^![^\s-]/;

export function parseTemplate(template: string): Part[] {
  const parts: Part[] = [];
  let position = 0;
  for (const match of template.matchAll(BRACES)) {
    if (match.index > position) {
      parts.push({ kind: "text", text: template.slice(position, match.index) });
    }
    position = match.index + match[0].length;
    const content = match[1] ?? "";
    const { name: written, preset } = splitPreset(content);
    const name = variableName(written);
    if (LITERAL.test(content)) {
      parts.push({ kind: "text", text: "{{" + content.slice(1) + "}}" });
    } else if (name === null) parts.push({ kind: "ignored", text: match[0] });
    else parts.push({ kind: "variable", name, preset, raw: match[0] });
  }
  if (position < template.length) parts.push({ kind: "text", text: template.slice(position) });
  return parts;
}

/** Each name once, in order of appearance. */
export function variableNames(parts: readonly Part[]): string[] {
  return [...new Set(parts.flatMap((part) => (part.kind === "variable" ? [part.name] : [])))];
}

/** The default values, replaced by what was typed. An erased field stays empty. */
export function withPresets(
  parts: readonly Part[],
  typed: ReadonlyMap<string, string>,
): ReadonlyMap<string, string> {
  const values = new Map<string, string>();
  for (const part of parts) {
    // The first default of a name wins.
    if (part.kind === "variable" && part.preset && !values.has(part.name)) {
      values.set(part.name, part.preset);
    }
  }
  for (const [name, value] of typed) values.set(name, value);
  return values;
}

/** Names written with several default values, of which only the first counts. */
export function competingPresets(parts: readonly Part[]): string[] {
  const first = withPresets(parts, new Map());
  const names = parts.flatMap((part) =>
    part.kind === "variable" && part.preset && part.preset !== first.get(part.name)
      ? [part.name]
      : [],
  );
  return [...new Set(names)];
}

const counts = new WeakMap<object, number>();

/** Remembered per version: a full library holds millions of characters. */
export function countVariables(version: { text: string }): number {
  const known = counts.get(version);
  if (known !== undefined) return known;
  const counted = variableNames(parseTemplate(version.text)).length;
  counts.set(version, counted);
  return counted;
}

/** Braces that look like a variable but hold no valid name. */
export function ignoredBraces(parts: readonly Part[]): string[] {
  return [...new Set(parts.flatMap((part) => (part.kind === "ignored" ? [part.text] : [])))];
}

export interface FilledPart {
  text: string;
  state: "text" | "filled" | "missing";
}

/** Values are inserted once and never read again as a template. A blank one keeps its marker. */
export function fillTemplate(
  parts: readonly Part[],
  values: ReadonlyMap<string, string>,
): FilledPart[] {
  return parts.map((part) => {
    if (part.kind !== "variable") return { text: part.text, state: "text" };
    const value = values.get(part.name) ?? "";
    return value.trim()
      ? { text: value, state: "filled" }
      : { text: part.preset ? "{{" + part.name + "}}" : part.raw, state: "missing" };
  });
}

export function missingVariables(
  parts: readonly Part[],
  values: ReadonlyMap<string, string>,
): string[] {
  return variableNames(parts).filter((name) => !values.get(name)?.trim());
}
