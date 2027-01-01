import { examplePrompts } from "../core/examples";
import {
  addMissing,
  done,
  dropOldestVersions,
  findPrompt,
  putBack,
  removePrompt,
  restoreVersion,
  setFavorite,
} from "../core/library";
import { currentVersion, type Prompt, type Version } from "../core/model";
import { count, format } from "../i18n/format";
import type { Language } from "../i18n/language";
import type { Messages } from "../i18n/messages";
import type { StudioState } from "./studioState";

function removal(state: StudioState, t: Messages) {
  return (prompt: Prompt) => {
    const { id } = prompt;
    const draft = state.drafts.get(id);
    let latest = prompt;
    const removed = state.run(id, (current) => {
      // Another tab may have added a version: undo must bring it back too.
      latest = findPrompt(current, id) ?? prompt;
      return done(removePrompt(current, id));
    });
    if (!removed) return;
    state.dropDraft(id);
    state.setOpened(null);
    state.offerUndo({
      text: format(t.notices.removed, { title: currentVersion(latest).title }),
      takesFocus: true,
      undo: () => {
        const copyId = crypto.randomUUID();
        let copy: Prompt | undefined;
        const restored = state.run(id, (current) => {
          const outcome = putBack(current, latest, copyId);
          copy = outcome.ok ? findPrompt(outcome.library, copyId) : undefined;
          return outcome;
        });
        if (!restored) return false;
        if (draft)
          state.returnDraft(copy ? { ...draft, id: copyId, base: currentVersion(copy) } : draft);
        state.open(copy ? copyId : id, "use");
        return true;
      },
    });
  };
}

export function libraryActions(state: StudioState, t: Messages, language: Language) {
  return {
    remove: removal(state, t),
    restore: (id: string, version: Version) => {
      const savedAt = new Date().toISOString();
      let added = false as boolean;
      const restored = state.run(id, (current) => {
        const outcome = restoreVersion(current, id, version, savedAt);
        added = outcome.ok && outcome.library !== current;
        return outcome;
      });
      if (restored) state.setNotice({ text: added ? t.notices.restored : t.notices.unchanged });
    },
    dropOldest: (id: string) => {
      const dropped = state.run(id, (current) => done(dropOldestVersions(current, id, 10)));
      if (dropped) state.setNotice({ text: t.notices.dropped });
    },
    toggleFavorite: (id: string, favorite: boolean) => {
      state.run(id, (current) => done(setFavorite(current, id, favorite)));
    },
    loadExamples: () => {
      let added = 0;
      const loaded = state.run("", (current) => {
        const outcome = addMissing(current, examplePrompts(language));
        if (outcome.ok) added = outcome.library.length - current.length;
        return outcome;
      });
      if (!loaded) return;
      const text = added ? count(language, t.notices.examples, added) : t.notices.noExamples;
      state.setNotice({ text });
    },
    repairStorage: () => {
      const result = state.repair();
      if (result.ok) state.setNotice({ text: t.notices.repaired });
      else state.setFailure(result.problem);
    },
  };
}
