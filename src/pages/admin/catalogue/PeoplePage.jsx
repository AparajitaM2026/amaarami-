import { useState } from "react";
import { Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { DataTable } from "@/components/ui/DataTable";
import { QueryState } from "@/components/ui/QueryState";
import { PersonDrawer } from "@/components/catalogue/people/PersonDrawer";
import { usePeople } from "@/hooks/usePeople";
import { useAccess } from "@/hooks/useAccess";
import { t } from "@/i18n";

/** /admin/content/people — the people directory. */
export function PeoplePage() {
  const access = useAccess();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const query = usePeople(term);

  const columns = [
    {
      key: "name",
      header: t("catalogue.person.name"),
      render: (row) => (
        <button
          type="button"
          className="text-start text-sm text-ink hover:text-brand"
          onClick={() => {
            setEditing(row);
            setOpen(true);
          }}
        >
          {row.name}
        </button>
      ),
    },
    {
      key: "bio",
      header: t("catalogue.person.bio"),
      render: (row) => <span className="clamp-2 text-[13px] text-ink-muted">{row.bio || "—"}</span>,
    },
    {
      key: "credit_count",
      header: t("catalogue.person.credits"),
      render: (row) => <span className="tabular-nums text-[13px] text-ink-muted">{row.credit_count ?? 0}</span>,
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setEditing(row);
            setOpen(true);
          }}
        >
          {t("common.edit")}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("admin.nav.people")}
        subtitle={t("catalogue.people.subtitle")}
        actions={
          <Button
            disabled={!access.can("people", "create")}
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {t("catalogue.people.new")}
          </Button>
        }
      />

      <form
        className="mt-6 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          setTerm(search);
        }}
      >
        <div className="relative w-full max-w-sm">
          <Search
            className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4 text-ink-subtle"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("catalogue.people.search")}
            className="ps-9"
          />
        </div>
        <Button type="submit" variant="secondary">
          {t("common.search")}
        </Button>
      </form>

      <div className="mt-4">
        <QueryState
          query={query}
          isEmpty={(rows) => rows.length === 0}
          empty={{ title: t("catalogue.people.empty_title"), message: t("catalogue.people.empty_message") }}
        >
          {() => <DataTable columns={columns} rows={query.data.items} />}
        </QueryState>
      </div>

      <PersonDrawer open={open} onOpenChange={setOpen} person={editing} />
    </div>
  );
}

export default PeoplePage;