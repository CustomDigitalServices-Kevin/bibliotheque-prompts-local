/**
 * `{{name}}` is a variable, `{{!anything}}` writes `{{anything}}` as is.
 * Any other pair of braces is left untouched, so JSON and other template languages survive.
 */
const BRACES = /\{\{([^{}\n]*)\}\}/g;
const NAME = /^[\p{L}\p{N}_][\p{L}\p{M}\p{N}_ .'’-]*$/u;
export const MAX_VARIABLE_NAME = 60;

export type Part =
  | { kind: "text"; text: string }
  | { kind: "ignored"; text: string }
  | { kind: "variable"; name: string };

function variableName(content: string): string | null {
  // Word processors turn a straight apostrophe into a curly one: both name the same variable.
  const name = content.trim().replace(/\s+/g, " ").replaceAll("\u2019", "'").normalize("NFC");
  return name.length <= MAX_VARIABLE_NAME && NAME.test(name) ? name : null;
}

export function parseTemplate(template: string): Part[] {
  const parts: Part[] = [];
  let position = 0;
  for (const match of template.matchAll(BRACES)) {
    if (match.index > position) {
      parts.push({ kind: "text", text: template.slice(position, match.index) });
    }
    position = match.index + match[0].length;
    const content = match[1] ?? "";
    const name = variableName(content);
    if (content.startsWith("!")) {
      parts.push({ kind: "text", text: "{{" + content.slice(1) + "}}" });
    } else if (name === null) parts.push({ kind: "ignored", text: match[0] });
    else parts.push({ kind: "variable", name });
  }
  if (position < template.length) parts.push({ kind: "text", text: template.slice(position) });
  return parts;
}

/** Each name once, in order of appearance. */
export function variableNames(parts: readonly Part[]): string[] {
  return [...new Set(parts.flatMap((part) => (part.kind === "variable" ? [part.name] : [])))];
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
      : { text: "{{" + part.name + "}}", state: "missing" };
  });
}

export function missingVariables(
  parts: readonly Part[],
  values: ReadonlyMap<string, string>,
): string[] {
  return variableNames(parts).filter((name) => !values.get(name)?.trim());
}
