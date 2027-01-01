import { useState } from "react";
import { categoriesOf } from "../core/library";
import { type Content, LIMITS, type Prompt } from "../core/model";
import { checkContent } from "../core/validate";
import { useLocale } from "../i18n/context";
import { format } from "../i18n/format";
import type { Studio } from "../ui/useStudio";
import { PromptProblem } from "./PromptProblem";

interface Props {
  studio: Studio;
  id: string;
  prompt: Prompt | undefined;
  content: Content;
}

function Fields({ studio, id, content, invalid }: Props & { invalid: string | null }) {
  const { t, language } = useLocale();
  const bind = (key: keyof Content) => ({
    "data-testid": "edit-" + key,
    value: content[key],
    "aria-invalid": invalid === key,
    "aria-describedby": invalid === key ? "edit-problem" : undefined,
    onChange: (event: { target: { value: string } }) => {
      studio.edit(id, { [key]: event.target.value });
    },
  });
  return (
    <>
      <div className="fields">
        <label>
          {t.edit.title}
          <input type="text" {...bind("title")} />
        </label>
        <label>
          {t.edit.category}
          <input type="text" list="categories" {...bind("category")} />
        </label>
        <datalist id="categories">
          {categoriesOf(studio.library)
            .filter(Boolean)
            .map((name) => (
              <option key={name} value={name} />
            ))}
        </datalist>
      </div>
      <label className="text">
        {t.edit.text}
        <textarea {...bind("text")} />
      </label>
      <p className="counter">
        {format(t.edit.length, {
          n: content.text.length.toLocaleString(language),
          max: LIMITS.text.toLocaleString(language),
        })}
      </p>
    </>
  );
}

/** `aria-disabled` keeps the focus on a button that has just done its work. Its action then does nothing. */
function Actions({ studio, id, prompt, content, save }: Props & { save: () => void }) {
  const { t } = useLocale();
  const dirty = studio.drafts.has(id);
  return (
    <div className="actions">
      <button
        className="primary"
        data-testid="save"
        aria-disabled={!dirty && prompt !== undefined}
        onClick={save}
      >
        {t.edit.save}
      </button>
      <button
        data-testid="discard"
        aria-disabled={!dirty}
        onClick={() => {
          studio.discard(id);
        }}
      >
        {t.edit.discard}
      </button>
      {prompt && (
        <button
          data-testid="duplicate"
          onClick={() => {
            studio.duplicate(content);
          }}
        >
          {t.edit.duplicate}
        </button>
      )}
      {prompt && (
        <button
          data-testid="remove"
          onClick={() => {
            studio.remove(prompt);
          }}
        >
          {t.edit.remove}
        </button>
      )}
    </div>
  );
}

export function Editor(props: Props) {
  const { t } = useLocale();
  const { studio, id, content } = props;
  const [attempted, setAttempted] = useState(false);
  const checked = checkContent({ ...content });
  const reason = checked.ok ? null : checked.reason;
  const field = reason === "title" || reason === "category" || reason === "text" ? reason : null;
  const invalid = attempted ? field : null;
  return (
    <div data-testid="editor">
      <Fields {...props} invalid={invalid} />
      <p>{t.edit.syntax}</p>
      <p>{t.edit.literal}</p>
      <p role="alert" id="edit-problem" className="field-error">
        {invalid && t.edit.problems[invalid]}
      </p>
      <Actions
        {...props}
        save={() => {
          setAttempted(field !== null);
          studio.save(id);
        }}
      />
      <PromptProblem studio={studio} id={id} />
    </div>
  );
}
