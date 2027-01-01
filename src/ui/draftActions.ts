import { findPrompt, freeTitle, saveDraft, titlesOf } from "../core/library";
import { type Content, currentVersion, sameContent } from "../core/model";
import { checkContent } from "../core/validate";
import type { Messages } from "../i18n/messages";
import type { StudioState } from "./studioState";

const blank: Content = { title: "", category: "", text: "" };

export function draftActions(state: StudioState, t: Messages) {
  const { library, drafts, putDraft, returnDraft, dropDraft } = state;

  function edit(id: string, part: Partial<Content>) {
    // Undoing an earlier discard would now replace what is being typed.
    state.dropOffers((offer) => offer.discarded === id);
    const prompt = findPrompt(library, id);
    const draft = drafts.get(id);
    const base = draft ? draft.base : prompt ? currentVersion(prompt) : null;
    const { title, category, text } = { ...(draft?.content ?? base ?? blank), ...part };
    const content = { title, category, text };
    if (sameContent(content, base ?? blank)) dropDraft(id);
    else putDraft({ id, base, content });
  }

  /** Invalid content is left alone: the editor shows what to fix. */
  function save(id: string, force = false) {
    const draft = drafts.get(id);
    if (!draft) return;
    const checked = checkContent({ ...draft.content });
    if (!checked.ok) return;
    const savedAt = new Date().toISOString();
    let added = false as boolean;
    const saved = state.run(id, (current) => {
      const outcome = saveDraft(current, { ...draft, content: checked.value }, savedAt, force);
      added = outcome.ok && outcome.library !== current;
      return outcome;
    });
    if (!saved) return;
    dropDraft(id);
    state.setOpened({ id, isNew: false });
    state.setNotice({ text: added ? t.notices.saved : t.notices.unchanged });
  }

  function discard(id: string) {
    const draft = drafts.get(id);
    if (!draft) return;
    dropDraft(id);
    state.setProblem(null);
    state.setNotice(null);
    state.dropOffers((offer) => offer.discarded === id);
    state.offerUndo({
      text: t.notices.discarded,
      discarded: id,
      undo: () => {
        returnDraft(draft);
        state.setOpened({ id, isNew: draft.base === null });
        return true;
      },
    });
  }

  /** Opens what is on screen as a new prompt, unsaved until the user says so. */
  function duplicate(content: Content) {
    const id = crypto.randomUUID();
    const waiting = [...drafts.values()].map((draft) => draft.content.title.trim());
    const title = freeTitle(content.title.trim(), new Set([...titlesOf(library), ...waiting]));
    putDraft({ id, base: null, content: { ...content, title } });
    state.open(id, "edit", true);
  }

  return { edit, save, discard, duplicate };
}
