import { currentVersion, type Prompt } from "../core/model";
import { parseTemplate, variableNames } from "../core/variables";
import { useLocale } from "../i18n/context";
import { count, format } from "../i18n/format";
import type { Studio } from "../ui/useStudio";

interface Props {
  prompt: Prompt;
  studio: Studio;
  selected: boolean;
  select: (selected: boolean) => void;
}

export function PromptCard({ prompt, studio, selected, select }: Props) {
  const { t, language } = useLocale();
  const { id, favorite, versions } = prompt;
  const { title, category, text } = currentVersion(prompt);
  const variables = variableNames(parseTemplate(text)).length;
  return (
    <li className="card" data-testid="card" data-open={studio.opened?.id === id}>
      <button
        className="card-title"
        aria-current={studio.opened?.id === id}
        onClick={() => {
          studio.open(id, "use");
        }}
      >
        {title}
      </button>
      <button
        className="star"
        aria-pressed={favorite}
        aria-label={format(t.favorite, { title })}
        onClick={() => {
          studio.toggleFavorite(id, !favorite);
        }}
      >
        <span aria-hidden="true">{favorite ? "★" : "☆"}</span>
      </button>
      <p className="card-facts">
        <span>{category || t.noCategory}</span>
        <span>{count(language, t.variables, variables)}</span>
        <span>{count(language, t.versions, versions.length)}</span>
      </p>
      <label className="pick">
        <input
          type="checkbox"
          checked={selected}
          aria-label={format(t.selectForExport, { title })}
          onChange={(event) => {
            select(event.target.checked);
          }}
        />
        {t.exportTitle}
      </label>
      {studio.drafts.has(id) && <p className="unsaved">{t.unsaved}</p>}
    </li>
  );
}
