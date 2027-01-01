import { useRef, useState } from "react";
import {
  competingPresets,
  fillTemplate,
  ignoredBraces,
  missingVariables,
  parseTemplate,
  type Part,
  variableNames,
  withPresets,
} from "../core/variables";
import { useLocale } from "../i18n/context";
import { count, format } from "../i18n/format";
import { CopyButton } from "../ui/CopyButton";

export type Values = ReadonlyMap<string, string>;

interface Props {
  text: string;
  isDraft: boolean;
  /** What was typed: a default value is not part of it. */
  typed: Values;
  setTyped: (values: Values) => void;
}

function VariableForm({
  names,
  values,
  typed,
  setTyped,
}: { names: string[]; values: Values } & Pick<Props, "typed" | "setTyped">) {
  const { t } = useLocale();
  if (!names.length) return <p data-testid="no-variable">{t.use.none}</p>;
  return (
    <fieldset data-testid="variables">
      <legend>{t.use.variables}</legend>
      <div className="variables">
        {names.map((name) => (
          <label key={name}>
            {name}
            <textarea
              rows={1}
              value={values.get(name) ?? ""}
              onChange={(event) => {
                setTyped(new Map(typed).set(name, event.target.value));
              }}
            />
          </label>
        ))}
      </div>
      {typed.size > 0 && (
        <button
          data-testid="reset-values"
          onClick={(event) => {
            setTyped(new Map());
            // This button goes away: keep the keyboard in the form.
            event.currentTarget.closest("fieldset")?.querySelector("textarea")?.focus();
          }}
        >
          {t.use.reset}
        </button>
      )}
    </fieldset>
  );
}

/** An empty variable never leaves without a decision. */
function CopyResult({
  text,
  missing,
  complete,
}: {
  text: string;
  missing: string[];
  complete: () => void;
}) {
  const { t, language } = useLocale();
  // The question concerns one text: any change asks it again.
  const [asked, setAsked] = useState<string | null>(null);
  if (!missing.length) return <CopyButton text={text} testId="copy" label={t.use.copy} />;
  return (
    <>
      <button
        data-testid="copy"
        onClick={() => {
          setAsked(text);
        }}
      >
        {t.use.copy}
      </button>
      <div role="alert">
        {asked === text && (
          <div className="warning" data-testid="missing-decision">
            <p>
              {count(language, t.use.missing, missing.length)}
              <strong>{missing.join(", ")}</strong>. {t.use.keptMarkers}
            </p>
            <div className="actions">
              <button data-testid="complete" onClick={complete}>
                {t.use.complete}
              </button>
              <CopyButton text={text} testId="copy-anyway" label={t.use.copyAnyway} />
            </div>
          </div>
        )}
      </div>
    </>
  );
}

function FinalText({ parts, values }: { parts: Part[]; values: Values }) {
  const { t } = useLocale();
  return (
    <pre
      className="code final"
      tabIndex={0}
      role="region"
      aria-label={t.use.result}
      data-testid="final"
    >
      {fillTemplate(parts, values).map(({ text, state }, index) =>
        state === "text" ? (
          text
        ) : (
          <mark key={index} className={state}>
            {text}
          </mark>
        ),
      )}
    </pre>
  );
}

export function Fill({ text, isDraft, typed, setTyped }: Props) {
  const { t, language } = useLocale();
  const form = useRef<HTMLDivElement>(null);
  const parts = parseTemplate(text);
  const values = withPresets(parts, typed);
  const names = variableNames(parts);
  const missing = missingVariables(parts, values);
  const ignored = ignoredBraces(parts);
  const competing = competingPresets(parts);
  const final = fillTemplate(parts, values)
    .map((part) => part.text)
    .join("");
  function complete() {
    const fields = form.current?.querySelectorAll("textarea") ?? [];
    [...fields].find((field) => !field.value.trim())?.focus();
  }
  return (
    <div ref={form} data-testid="fill">
      <VariableForm names={names} values={values} typed={typed} setTyped={setTyped} />
      <h3>{t.use.result}</h3>
      {isDraft && <p className="unsaved">{t.use.fromDraft}</p>}
      {missing.length > 0 && (
        <p className="field-error" data-testid="missing">
          {count(language, t.use.missing, missing.length)}
          {missing.join(", ")}
        </p>
      )}
      {ignored.length > 0 && (
        <p data-testid="ignored">{format(t.use.ignored, { list: ignored.join(" ") })}</p>
      )}
      {competing.length > 0 && (
        <p data-testid="competing">{format(t.use.competing, { list: competing.join(", ") })}</p>
      )}
      <FinalText parts={parts} values={values} />
      <CopyResult text={final} missing={missing} complete={complete} />
    </div>
  );
}
