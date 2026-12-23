import type { Outcome } from "./library";
import { type Library, LIMITS } from "./model";
import { openLibrary, serialize } from "./transfer";

export type KeyValue = Pick<Storage, "getItem" | "setItem">;

export interface Reading {
  library: Library;
  /** Content that cannot be read in full. It stays untouched until the user decides. */
  damaged: {
    raw: string;
    lost: number | null;
    /** Written by a newer version of the tool: this one must never replace it. */
    isNewer?: true;
  } | null;
}

export type StoreProblem =
  | { code: "damaged" }
  | { code: "newer" }
  /** `library` is the refused change, so that it can still be exported. */
  | { code: "size" | "write"; library: Library };

export type Change<P extends string> =
  { ok: true; library: Library } | { ok: false; problem: { code: P } | StoreProblem };

export function memoryStorage(): KeyValue {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
}

/** Falls back to memory when the browser forbids storage. `open` may throw. */
export function chooseStorage(
  open: () => KeyValue,
  key: string,
): { storage: KeyValue; persistent: boolean } {
  try {
    const storage = open();
    storage.getItem(key);
    return { storage, persistent: true };
  } catch {
    return { storage: memoryStorage(), persistent: false };
  }
}

/**
 * One key holds the whole library, so an import is written entirely or not at all.
 * Every change starts from what is stored now, never from what this tab remembers.
 */
export class LibraryStore {
  private last: Reading = { library: [], damaged: null };

  constructor(
    private readonly storage: KeyValue,
    private readonly key: string,
  ) {}

  read(): Reading {
    try {
      this.last = this.parse(this.storage.getItem(this.key));
    } catch {
      // Access was withdrawn while the page was open: keep what this tab knows.
    }
    return this.last;
  }

  private parse(raw: string | null): Reading {
    if (raw === null) return { library: [], damaged: null };
    const opened = openLibrary(raw);
    if (!opened.ok) {
      const isNewer = opened.problem.code === "newer";
      return { library: [], damaged: { raw, lost: null, ...(isNewer && { isNewer }) } };
    }
    const lost = opened.invalid.length;
    return { library: opened.prompts, damaged: lost ? { raw, lost } : null };
  }

  change<P extends string>(operation: (library: Library) => Outcome<P>): Change<P> {
    const { library, damaged } = this.read();
    if (damaged?.isNewer) return { ok: false, problem: { code: "newer" } };
    if (damaged) return { ok: false, problem: { code: "damaged" } };
    const outcome = operation(library);
    if (!outcome.ok) return { ok: false, problem: { code: outcome.problem } };
    return outcome.library === library ? outcome : this.write(outcome.library);
  }

  /** Replaces damaged content with the prompts that can be read. */
  repair(): Change<never> {
    const { library, damaged } = this.read();
    if (damaged?.isNewer) return { ok: false, problem: { code: "newer" } };
    return this.write(library);
  }

  private write(library: Library): Change<never> {
    const text = serialize(library);
    if (text.length > LIMITS.library) return { ok: false, problem: { code: "size", library } };
    try {
      this.storage.setItem(this.key, text);
    } catch {
      return { ok: false, problem: { code: "write", library } };
    }
    this.last = { library, damaged: null };
    return { ok: true, library };
  }
}
