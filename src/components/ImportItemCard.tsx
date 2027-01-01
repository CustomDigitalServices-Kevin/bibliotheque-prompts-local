import { currentVersion } from "../core/model";
import type { ImportChoice, ImportItem } from "../core/transfer";
import { useLocale } from "../i18n/context";
import { count } from "../i18n/format";
import { Choice } from "./Choice";

interface Props {
  item: ImportItem;
  choice: ImportChoice;
  change: (choice: ImportChoice) => void;
}

/** File content is shown as text only. */
export function ImportItemCard({ item, choice, change }: Props) {
  const { t, language } = useLocale();
  const { prompt, status, replaceable } = item;
  const { title, category, text } = currentVersion(prompt);
  const offered: ImportChoice[] =
    status === "new"
      ? ["add", "skip"]
      : replaceable
        ? ["skip", "both", "replace"]
        : ["skip", "both"];
  return (
    <li className="version" data-testid="import-item">
      <p className="version-title">
        <strong>{title}</strong>
        <span>
          {category || t.noCategory} · {count(language, t.versions, prompt.versions.length)}
        </span>
      </p>
      <span className="badge">{t.importStatus[status]}</span>
      {status !== "same" && (
        <div className="decision">
          <Choice
            label={t.importChoice}
            value={choice}
            options={offered.map((value) => ({ value, label: t.importChoices[value] }))}
            testId="choice"
            change={change}
          />
          {status === "present" && !replaceable && <p>{t.importFull}</p>}
        </div>
      )}
      <details>
        <summary>{t.history.show}</summary>
        <pre tabIndex={0}>{text}</pre>
      </details>
    </li>
  );
}
