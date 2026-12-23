import { categoriesOf, type Filter } from "../core/library";
import type { Library } from "../core/model";
import { useLocale } from "../i18n/context";
import { Choice } from "./Choice";

interface Props {
  library: Library;
  filter: Filter;
  update: (change: Partial<Filter>) => void;
}

const ALL = "all";
// The prefix keeps a category named "all" apart from the "all" option.
const toValue = (category: string | null) => (category === null ? ALL : "=" + category);
const toCategory = (value: string) => (value === ALL ? null : value.slice(1));

function CategoryFilter({ library, filter, update }: Props) {
  const { t } = useLocale();
  const options = [null, ...categoriesOf(library)].map((category) => ({
    value: toValue(category),
    label: category === null ? t.allCategories : category || t.noCategory,
  }));
  const change = (value: string) => {
    update({ category: toCategory(value) });
  };
  if (options.length <= 3) {
    return (
      <Choice
        label={t.category}
        value={toValue(filter.category)}
        options={options}
        testId="category"
        change={change}
      />
    );
  }
  return (
    <label>
      {t.category}
      <select
        data-testid="category"
        value={toValue(filter.category)}
        onChange={(event) => {
          change(event.target.value);
        }}
      >
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Filters(props: Props) {
  const { t } = useLocale();
  const { filter, update } = props;
  return (
    <div className="filters">
      <label>
        {t.search}
        <input
          type="search"
          data-testid="search"
          value={filter.search}
          onChange={(event) => {
            update({ search: event.target.value });
          }}
        />
      </label>
      <CategoryFilter {...props} />
      <button
        data-testid="favorites-only"
        aria-pressed={filter.favoritesOnly}
        onClick={() => {
          update({ favoritesOnly: !filter.favoritesOnly });
        }}
      >
        {t.favoritesOnly}
      </button>
    </div>
  );
}
