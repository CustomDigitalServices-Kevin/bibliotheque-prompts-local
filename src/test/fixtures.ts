import type { Prompt, Version } from "../core/model";

export function version(text: string, day = 1, title = "Titre", category = "Test"): Version {
  return {
    savedAt: `2026-01-${String(day).padStart(2, "0")}T10:00:00.000Z`,
    title,
    category,
    text,
  };
}

export function prompt(id: string, first: Version, ...rest: Version[]): Prompt {
  return { id, favorite: false, versions: [first, ...rest] };
}

export const NOW = "2026-02-01T08:00:00.000Z";
