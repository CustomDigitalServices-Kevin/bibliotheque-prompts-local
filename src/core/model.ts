export const LIMITS = {
  title: 120,
  category: 60,
  text: 20_000,
  versions: 50,
  prompts: 500,
  /** Characters of the stored JSON. Browsers keep about 5 MiB for a whole origin. */
  library: 4_000_000,
  /**
   * At worst 3 bytes per character for a full library, plus the one prompt that was refused:
   * every file written by the tool can be read back.
   */
  fileBytes: 20 * 1024 * 1024,
} as const;

export interface Content {
  title: string;
  category: string;
  text: string;
}

export interface Version extends Content {
  /** ISO 8601 date and time, UTC. */
  savedAt: string;
}

export interface Prompt {
  id: string;
  favorite: boolean;
  /** Oldest first and never empty: the last one is the current version. */
  versions: readonly [Version, ...Version[]];
}

export type Library = readonly Prompt[];

export function currentVersion(prompt: Prompt): Version {
  return prompt.versions.at(-1) ?? prompt.versions[0];
}

export function sameContent(first: Content, second: Content): boolean {
  return (
    first.title === second.title && first.category === second.category && first.text === second.text
  );
}

export function sameVersion(first: Version, second: Version): boolean {
  return first.savedAt === second.savedAt && sameContent(first, second);
}
