import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { IconButton } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

/** The ordered title list of a curated or top 10 row. */
export function CuratedTitlePicker({ value = [], onChange }) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const search = async (text) => {
    setTerm(text);
    if (text.trim().length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    try {
      const data = await catalogueService.listTitles({ search: text.trim(), page_size: 6 });
      setResults(data.items ?? []);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const add = (item) => {
    if (value.some((row) => row.title_id === item.id)) return;
    onChange([...value, { title_id: item.id, name: item.name || item.original_title }]);
    setTerm("");
    setResults([]);
  };

  const move = (index, direction) => {
    const next = [...value];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <Input
        value={term}
        onChange={(event) => search(event.target.value)}
        placeholder={t("homepage.title_search_placeholder")}
      />
      {searching ? <p className="text-[12px] text-ink-subtle">{t("common.loading")}</p> : null}
      {results.length ? (
        <ul className="max-h-40 overflow-y-auto rounded-field border border-line bg-surface">
          {results.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => add(item)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-start text-[13px] text-ink hover:bg-white/5"
              >
                <span>{item.name || item.original_title}</span>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {value.length ? (
        <ol className="divide-y divide-line rounded-field border border-line">
          {value.map((item, index) => (
            <li key={item.title_id} className="flex items-center gap-2 px-3 py-2">
              <span className="w-5 text-[12px] text-ink-subtle">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-ink">{item.name}</span>
              <IconButton
                label={t("homepage.move_up")}
                size="sm"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
              <IconButton
                label={t("homepage.move_down")}
                size="sm"
                disabled={index === value.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
              <IconButton
                label={t("common.remove")}
                size="sm"
                onClick={() => onChange(value.filter((row) => row.title_id !== item.title_id))}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </IconButton>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[12px] text-ink-subtle">{t("homepage.no_titles")}</p>
      )}
    </div>
  );
}

export default CuratedTitlePicker;