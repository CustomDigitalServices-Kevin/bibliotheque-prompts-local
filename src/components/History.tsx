import { type Prompt, type Version } from "../core/model";
import { useLocale } from "../i18n/context";
import { count, formatDate } from "../i18n/format";
import type { Studio } from "../ui/useStudio";
import { PromptProblem } from "./PromptProblem";

interface RowProps {
  studio: Studio;
  prompt: Prompt;
  version: Version;
  index: number;
}

function Row({ studio, prompt, version, index }: RowProps) {
  const { t, language } = useLocale();
  const current = index === prompt.versions.length - 1;
  const heading = `${String(index + 1)}. ${formatDate(language, version.savedAt)}`;
  return (
    <li className="version" data-testid="version">
      <p className="version-title">
        <strong>{heading}</strong>
        <span>
          {version.title} · {version.category || t.noCategory}
        </span>
      </p>
      {current ? (
        <span className="badge">{t.history.current}</span>
      ) : (
        <button
          aria-label={t.history.restore + " " + heading}
          disabled={studio.drafts.has(prompt.id)}
          onClick={() => {
            studio.restore(prompt.id, version);
          }}
        >
          {t.history.restore}
        </button>
      )}
      <details>
        <summary>{t.history.show}</summary>
        <pre tabIndex={0}>{version.text}</pre>
      </details>
    </li>
  );
}

export function History({ studio, prompt }: { studio: Studio; prompt: Prompt | undefined }) {
  const { t, language } = useLocale();
  if (!prompt) return <p>{t.history.never}</p>;
  const rows = prompt.versions.map((version, index) => ({ version, index })).reverse();
  return (
    <div className="history" data-testid="history">
      <p>
        <strong data-testid="version-count">
          {count(language, t.versions, prompt.versions.length)}.
        </strong>{" "}
        {t.history.hint}
      </p>
      {studio.drafts.has(prompt.id) && <p className="warning">{t.history.draftFirst}</p>}
      <PromptProblem studio={studio} id={prompt.id} />
      <ol className="versions" reversed>
        {rows.map(({ version, index }) => (
          <Row key={index} studio={studio} prompt={prompt} version={version} index={index} />
        ))}
      </ol>
    </div>
  );
}
