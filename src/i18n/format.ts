import type { Language } from "./language";

/** Replaces `{key}` markers. A value is inserted as is, whatever it contains. */
export function format(template: string, values: Readonly<Record<string, string | number>>) {
  return template.replace(/\{(\w+)\}/g, (marker, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : marker,
  );
}

export interface Plural {
  readonly one: string;
  readonly other: string;
}

export function count(language: Language, forms: Plural, n: number) {
  const form = new Intl.PluralRules(language).select(n) === "one" ? forms.one : forms.other;
  return format(form, { n: n.toLocaleString(language) });
}

export function formatDate(language: Language, iso: string) {
  return new Date(iso).toLocaleString(language === "fr" ? "fr-FR" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}
