import { useEffect, useRef, useState } from "react";
import { findPrompt } from "../core/library";
import { currentVersion } from "../core/model";
import { useLocale } from "../i18n/context";
import type { Studio } from "../ui/useStudio";
import { Choice } from "./Choice";
import { Editor } from "./Editor";
import { Fill, type Values } from "./Fill";
import { History } from "./History";

const blank = { title: "", category: "", text: "" };

type SaveState = "draft" | "saved" | "never";

function PanelHeader({
  studio,
  title,
  state,
}: {
  studio: Studio;
  title: string;
  state: SaveState;
}) {
  const { t } = useLocale();
  const heading = useRef<HTMLHeadingElement>(null);
  // Mounted once per opened prompt: the list may be a long way up on a phone.
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const texts = { draft: t.unsaved, saved: t.edit.saved, never: t.history.never };
  return (
    <>
      <button
        className="link back"
        onClick={() => {
          document.getElementById("library")?.focus();
        }}
      >
        {t.backToList}
      </button>
      <h2 id="prompt" ref={heading} tabIndex={-1}>
        {title.trim() || (state === "never" ? t.newPrompt : t.untitled)}
      </h2>
      <p className={state === "draft" ? "unsaved" : "saved"} data-testid="draft-state">
        {texts[state]}
      </p>
      <Choice
        label={t.view}
        value={studio.view}
        options={(["use", "edit", "history"] as const).map((value) => ({
          value,
          label: t.views[value],
        }))}
        testId="view"
        change={studio.setView}
      />
    </>
  );
}

export function PromptPanel({ studio }: { studio: Studio }) {
  const { t } = useLocale();
  // Kept per prompt until the tab closes, and never stored.
  const [values, setValues] = useState<ReadonlyMap<string, Values>>(new Map());
  const { opened, view, drafts, library } = studio;
  const id = opened?.id;
  const prompt = id ? findPrompt(library, id) : undefined;
  const draft = id ? drafts.get(id) : undefined;
  if (!id || !(prompt ?? draft ?? opened.isNew)) {
    return (
      <section className="panel" aria-label={t.view}>
        <p>{t.choosePrompt}</p>
      </section>
    );
  }
  const content = draft?.content ?? (prompt ? currentVersion(prompt) : blank);
  const state = draft ? "draft" : prompt ? "saved" : "never";
  // Two siblings with the same key would leave the previous header on screen.
  return (
    <section className="panel" aria-labelledby="prompt" data-testid="panel">
      <PanelHeader key={"header-" + id} studio={studio} title={content.title} state={state} />
      {view === "use" && (
        <Fill
          text={content.text}
          isDraft={draft !== undefined}
          typed={values.get(id) ?? new Map()}
          setTyped={(next) => {
            setValues(new Map(values).set(id, next));
          }}
        />
      )}
      {view === "edit" && (
        <Editor key={"editor-" + id} studio={studio} id={id} prompt={prompt} content={content} />
      )}
      {view === "history" && <History studio={studio} prompt={prompt} />}
    </section>
  );
}
