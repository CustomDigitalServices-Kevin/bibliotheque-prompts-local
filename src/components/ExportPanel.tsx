import { useLocale } from "../i18n/context";
import { count } from "../i18n/format";
import { exportPrompts } from "../ui/exportFile";
import type { Studio } from "../ui/useStudio";

export function ExportPanel({
  studio,
  selection,
}: {
  studio: Studio;
  selection: ReadonlySet<string>;
}) {
  const { t, language } = useLocale();
  const chosen = studio.library.filter(({ id }) => selection.has(id));
  const unsaved = chosen.some(({ id }) => studio.drafts.has(id));
  return (
    <section aria-labelledby="export">
      <h2 id="export">{t.exportTitle}</h2>
      <p>{t.exportHint}</p>
      {unsaved && <p className="warning">{t.exportDrafts}</p>}
      <button
        data-testid="export"
        disabled={!chosen.length}
        onClick={() => {
          exportPrompts(t.fileName, chosen);
        }}
      >
        {count(language, t.exportButton, chosen.length)}
      </button>
      <p>{t.limits}</p>
    </section>
  );
}
