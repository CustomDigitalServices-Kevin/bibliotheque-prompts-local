import { useState } from "react";
import { categoriesOf, type Filter, filterLibrary, findPrompt } from "../core/library";
import type { Library, Prompt } from "../core/model";
import { useLocale } from "../i18n/context";
import { count } from "../i18n/format";
import type { Studio } from "../ui/useStudio";
import { Filters } from "./Filters";
import { PromptCard } from "./PromptCard";

interface Props {
  studio: Studio;
  selection: ReadonlySet<string>;
  setSelection: (selection: ReadonlySet<string>) => void;
}

/** Drafts without a card in the list, so that none becomes unreachable. */
function LooseDrafts({ studio }: { studio: Studio }) {
  const { t } = useLocale();
  const loose = [...studio.drafts.values()].filter(({ id }) => !findPrompt(studio.library, id));
  if (!loose.length) return null;
  return (
    <div className="loose" data-testid="loose-drafts">
      <p>{t.drafts}</p>
      {loose.map(({ id, base, content }) => (
        <button
          key={id}
          onClick={() => {
            studio.open(id, "edit", base === null);
          }}
        >
          {content.title.trim() || t.untitled}
        </button>
      ))}
    </div>
  );
}

function Creation({ studio }: { studio: Studio }) {
  const { t } = useLocale();
  const empty = studio.library.length === 0;
  return (
    <div className="actions">
      <button
        className="primary"
        data-testid="new"
        onClick={() => {
          studio.open(crypto.randomUUID(), "edit", true);
        }}
      >
        {t.newPrompt}
      </button>
      <button data-testid="examples" onClick={studio.loadExamples}>
        {t.loadExamples}
      </button>
      {empty && <p>{t.empty}</p>}
    </div>
  );
}

function useFilter(library: Library) {
  const [wanted, setFilter] = useState<Filter>({
    search: "",
    category: null,
    favoritesOnly: false,
  });
  // The chosen category disappears with its last prompt.
  const known = wanted.category === null || categoriesOf(library).includes(wanted.category);
  const filter = known ? wanted : { ...wanted, category: null };
  function update(change: Partial<Filter>) {
    setFilter({ ...filter, ...change });
  }
  return { filter, update };
}

function Results({ studio, selection, setSelection, shown }: Props & { shown: Prompt[] }) {
  const { t } = useLocale();
  function pick(ids: string[], selected: boolean) {
    const others = [...selection].filter((id) => !ids.includes(id));
    setSelection(new Set(selected ? [...others, ...ids] : others));
  }
  return (
    <>
      <ul className="cards">
        {shown.map((prompt) => (
          <PromptCard
            key={prompt.id}
            prompt={prompt}
            studio={studio}
            selected={selection.has(prompt.id)}
            select={(selected) => {
              pick([prompt.id], selected);
            }}
          />
        ))}
      </ul>
      <div className="actions">
        <button
          data-testid="select-shown"
          disabled={!shown.length}
          onClick={() => {
            pick(
              shown.map(({ id }) => id),
              true,
            );
          }}
        >
          {t.selectShown}
        </button>
        <button
          disabled={!selection.size}
          onClick={() => {
            setSelection(new Set());
          }}
        >
          {t.selectNone}
        </button>
      </div>
    </>
  );
}

export function LibraryList(props: Props) {
  const { t, language } = useLocale();
  const { studio } = props;
  const { library } = studio;
  const { filter, update } = useFilter(library);
  const shown = filterLibrary(library, filter);
  const open = studio.opened && findPrompt(library, studio.opened.id);
  const hidden = open && !shown.includes(open);
  return (
    <section aria-labelledby="library" className="library">
      <h2 id="library" tabIndex={-1}>
        {t.library}
      </h2>
      {/* Until the damage is dealt with, nothing can be saved and prompts may be hidden. */}
      {!studio.damaged && <Creation studio={studio} />}
      <LooseDrafts studio={studio} />
      {library.length > 0 && (
        <>
          <Filters library={library} filter={filter} update={update} />
          <p role="status" data-testid="shown">
            {shown.length ? count(language, t.shown, shown.length) : t.noMatch}
            {hidden && " " + t.hiddenOpen}
          </p>
          <Results {...props} shown={shown} />
        </>
      )}
    </section>
  );
}
