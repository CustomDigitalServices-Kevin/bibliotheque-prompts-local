import { useEffect, useState } from "react";
import type { Draft, EditProblem, Outcome } from "../core/library";
import type { Library } from "../core/model";
import type { StoreProblem } from "../core/store";
import { useLibrary } from "./useLibrary";

export type View = "use" | "edit" | "history";

export interface Notice {
  text: string;
}

/** Waits until it is used or closed: nothing else may take it away. */
export interface UndoOffer {
  text: string;
  /** False when refused: the offer then stays. */
  undo: () => boolean;
  /** Prompt whose discarded draft would come back. */
  discarded?: string;
  /** The button that was used is gone: the keyboard moves to the offer. */
  takesFocus?: true;
}

/** Unsaved edits stay here, one per prompt, so that opening another prompt loses nothing. */
function useDrafts() {
  const [drafts, setDrafts] = useState<ReadonlyMap<string, Draft>>(new Map());
  function putDraft(draft: Draft) {
    setDrafts((current) => new Map(current).set(draft.id, draft));
  }
  /** Never replaces what was typed since. */
  function returnDraft(draft: Draft) {
    setDrafts((current) =>
      current.has(draft.id) ? current : new Map(current).set(draft.id, draft),
    );
  }
  function dropDraft(id: string) {
    setDrafts((current) => new Map([...current].filter(([key]) => key !== id)));
  }
  return { drafts, putDraft, returnDraft, dropDraft };
}

function useCloseWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
    };
  }, [active]);
}

function useNotice() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [offers, setOffers] = useState<readonly UndoOffer[]>([]);
  function offerUndo(offer: UndoOffer) {
    setOffers((current) => [...current, offer]);
  }
  function dropOffers(unwanted: (offer: UndoOffer) => boolean) {
    setOffers((current) => current.filter((offer) => !unwanted(offer)));
  }
  return { notice, setNotice, offers, offerUndo, dropOffers };
}

export function useStudioState() {
  const stored = useLibrary();
  const drafting = useDrafts();
  const [opened, setOpened] = useState<{ id: string; isNew: boolean } | null>(null);
  const [view, setView] = useState<View>("use");
  const notices = useNotice();
  const { setNotice } = notices;
  const [failure, setFailure] = useState<StoreProblem | null>(null);
  const [problem, setProblem] = useState<{ id: string; code: EditProblem } | null>(null);
  useCloseWarning(drafting.drafts.size > 0 || (!stored.persistent && stored.library.length > 0));

  /** Runs a change and reports the outcome in one place. */
  function run(id: string, operation: (library: Library) => Outcome<EditProblem>): boolean {
    const result = stored.change(operation);
    const refusal = result.ok ? null : result.problem;
    const blocked =
      refusal && ("library" in refusal || refusal.code === "damaged" || refusal.code === "newer");
    setNotice(null);
    setFailure(blocked ? refusal : null);
    setProblem(refusal && !blocked ? { id, code: refusal.code } : null);
    return result.ok;
  }

  function open(id: string, next: View, isNew = false) {
    setNotice(null);
    setOpened({ id, isNew });
    setView(next);
    setProblem(null);
  }

  return {
    ...stored,
    ...drafting,
    ...notices,
    opened,
    view,
    failure,
    problem,
    setOpened,
    setView,
    setFailure,
    setProblem,
    run,
    open,
  };
}

export type StudioState = ReturnType<typeof useStudioState>;
