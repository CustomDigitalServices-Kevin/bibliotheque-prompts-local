import { useEffect, useState } from "react";
import type { Outcome } from "../core/library";
import type { Library } from "../core/model";
import { type Change, chooseStorage, LibraryStore } from "../core/store";
import { STORAGE_PREFIX } from "../i18n/messages";

export const LIBRARY_KEY = STORAGE_PREFIX + "library";

function openStore() {
  const { storage, persistent } = chooseStorage(() => localStorage, LIBRARY_KEY);
  return { store: new LibraryStore(storage, LIBRARY_KEY), persistent };
}

export function useLibrary() {
  const [{ store, persistent }] = useState(openStore);
  const [reading, setReading] = useState(() => store.read());
  useEffect(() => {
    // Another tab wrote or cleared the storage: always read again, whatever the key.
    const refresh = () => {
      setReading(store.read());
    };
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
    };
  }, [store]);
  function change<P extends string>(operation: (library: Library) => Outcome<P>): Change<P> {
    const result = store.change(operation);
    setReading(store.read());
    return result;
  }
  function repair() {
    const result = store.repair();
    setReading(store.read());
    return result;
  }
  return { ...reading, persistent, change, repair };
}
