import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/DsFields";
import { Button, IconButton } from "@/components/ui/DsButton";
import { AvatarArt } from "@/components/profiles/AvatarArt";
import { usePeople } from "@/hooks/usePeople";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { catalogueService } from "@/services/catalogueService";
import { t } from "@/i18n";

const MAX_ROWS = 8;

/**
 * One searchable person field: typing lists matching people, and when nobody
 * matches, the first row creates that person in the directory and selects them.
 */
export function PersonPicker({ value, onSelect, disabled = false }) {
  const [term, setTerm] = useState("");
  const people = usePeople(term.trim());
  const create = useServiceMutation(catalogueService.upsertPerson, {
    successMessageKey: "catalogue.credits.person_created",
    invalidateKeys: [["catalogue", "people"]],
  });

  const clean = term.trim();
  const rows = (people.data?.items ?? []).slice(0, MAX_ROWS);
  const exact = rows.some((row) => String(row.name).trim().toLowerCase() === clean.toLowerCase());
  const showCreate = clean.length > 0 && !exact;

  const pick = (person) => {
    onSelect({ person_id: person.id, name: person.name, photo_url: person.photo_url ?? "" });
    setTerm("");
  };

  if (value) {
    return (
      <div className="flex h-11 items-center gap-2 rounded-field border border-line bg-surface px-3">
        <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-white/10">
          <AvatarArt url={value.photo_url} name={value.name} />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-ink">{value.name}</span>
        <IconButton
          label={t("catalogue.credits.choose_person")}
          size="sm"
          disabled={disabled}
          onClick={() => onSelect(null)}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </IconButton>
      </div>
    );
  }

  return (
    <div className="relative">
      <Input
        value={term}
        disabled={disabled}
        placeholder={t("catalogue.credits.person_search")}
        aria-label={t("catalogue.credits.person_label")}
        onChange={(event) => setTerm(event.target.value)}
      />
      {clean ? (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-field border border-line bg-surface-elevated p-1 shadow-xl">
          {showCreate ? (
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start"
              loading={create.isPending}
              onClick={() => create.mutate({ name: clean }, { onSuccess: (person) => pick(person) })}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("catalogue.credits.create_person", { name: clean })}
            </Button>
          ) : null}
          {rows.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => pick(person)}
              className="flex w-full items-center gap-2 rounded-field px-2.5 py-2 text-start text-sm text-ink hover:bg-white/10"
            >
              <span className="h-7 w-7 shrink-0 overflow-hidden rounded-full bg-white/10">
                <AvatarArt url={person.photo_url} name={person.name} />
              </span>
              <span className="min-w-0 truncate">{person.name}</span>
            </button>
          ))}
          {!rows.length && !showCreate ? (
            <p className="px-2.5 py-2 text-[12px] text-ink-subtle">
              {t("catalogue.credits.no_match")}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default PersonPicker;