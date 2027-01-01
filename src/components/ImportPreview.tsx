import { useMemo, useState } from "react";
import type { Prompt } from "../core/model";
import { applyImport, type ImportChoice, type ImportItem, planImport } from "../core/transfer";
import { useLocale } from "../i18n/context";
import { format } from "../i18n/format";
import type { Studio } from "../ui/useStudio";
import { Choice } from "./Choice";
import { ImportItemCard } from "./ImportItemCard";

interface Props {
  studio: Studio;
  prompts: readonly Prompt[];
  close: () => void;
}

type Choices = ReadonlyMap<string, ImportChoice>;

function chosen(item: ImportItem, choices: Choices): ImportChoice {
  const choice = choices.get(item.prompt.id) ?? (item.status === "new" ? "add" : "skip");
  return choice === "replace" && !item.replaceable ? "skip" : choice;
}

function totals(plan: readonly ImportItem[], choices: Choices) {
  const present = plan.filter(({ status }) => status === "present");
  const both = present.filter((item) => chosen(item, choices) === "both").length;
  const replaced = present.filter((item) => chosen(item, choices) === "replace").length;
  const added =
    plan.filter((item) => item.status === "new" && chosen(item, choices) === "add").length + both;
  return { added, replaced, skipped: plan.length - added - replaced };
}

/** One answer for every prompt already present. */
function ChoiceForAll({
  present,
  choices,
  setChoices,
}: {
  present: ImportItem[];
  choices: Choices;
  setChoices: (choices: Choices) => void;
}) {
  const { t } = useLocale();
  const answers = new Set(present.map((item) => chosen(item, choices)));
  const [first] = answers;
  return (
    <Choice<ImportChoice | "mixed">
      label={t.importAll}
      value={answers.size === 1 && first ? first : "mixed"}
      options={(["skip", "both", "replace"] as const).map((value) => ({
        value,
        label: t.importChoices[value],
      }))}
      testId="choice-all"
      change={(value) => {
        if (value === "mixed") return;
        setChoices(
          new Map([...choices, ...present.map(({ prompt }) => [prompt.id, value] as const)]),
        );
      }}
    />
  );
}

type ImportProblem = keyof ReturnType<typeof useLocale>["t"]["importProblems"];

function useImport({ studio, prompts, close }: Props) {
  const { t } = useLocale();
  const [choices, setChoices] = useState<Choices>(new Map());
  const [problem, setProblem] = useState<ImportProblem | null>(null);
  const plan = useMemo(() => planImport(studio.library, prompts), [studio.library, prompts]);
  const total = totals(plan, choices);
  function apply() {
    const context = { now: new Date().toISOString(), createId: () => crypto.randomUUID() };
    const result = studio.change((library) => applyImport(library, plan, choices, context));
    studio.setNotice(null);
    studio.setFailure(null);
    setProblem(null);
    if (result.ok) {
      const { added, replaced } = total;
      studio.setNotice({ text: format(t.notices.imported, { added, replaced }) });
      close();
    } else if (result.problem.code === "damaged" || result.problem.code === "newer") {
      studio.setFailure(result.problem);
    } else setProblem(result.problem.code);
  }
  return { choices, setChoices, problem, plan, total, apply };
}

export function ImportPreview(props: Props) {
  const { t } = useLocale();
  const { choices, setChoices, problem, plan, total, apply } = useImport(props);
  const present = plan.filter(({ status }) => status === "present");
  return (
    <div data-testid="import-preview">
      <h3 className="preview-title">{t.importPreview}</h3>
      {present.length > 1 && (
        <ChoiceForAll present={present} choices={choices} setChoices={setChoices} />
      )}
      {present.length > 0 && <p>{t.importReplaceHint}</p>}
      <ul className="versions">
        {plan.map((item) => (
          <ImportItemCard
            key={item.prompt.id}
            item={item}
            choice={chosen(item, choices)}
            change={(choice) => {
              setChoices(new Map(choices).set(item.prompt.id, choice));
            }}
          />
        ))}
      </ul>
      <p role="status" data-testid="import-summary">
        {format(t.importSummary, total)}
      </p>
      <p role="alert" className="field-error">
        {problem && t.importProblems[problem]}
      </p>
      <div className="actions">
        <button
          className="primary"
          data-testid="import-apply"
          disabled={total.added + total.replaced === 0}
          onClick={apply}
        >
          {t.importButton}
        </button>
        <button data-testid="import-cancel" onClick={props.close}>
          {t.importCancel}
        </button>
      </div>
    </div>
  );
}
