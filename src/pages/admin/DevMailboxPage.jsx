import { useState } from "react";
import { Send } from "lucide-react";
import { Badge, DevBadge } from "@/components/ui/DsBadge";
import { Button } from "@/components/ui/DsButton";
import { DataTable } from "@/components/ui/DataTable";
import { Input, Select } from "@/components/ui/DsFields";
import { PageHeader } from "@/components/ui/PageHeader";
import { QueryState } from "@/components/ui/QueryState";
import { FilterField } from "@/components/admin/FilterField";
import { MessageDrawer } from "@/components/admin/mailbox/MessageDrawer";
import { SendTestMessageForm } from "@/components/admin/mailbox/SendTestMessageForm";
import { useAccess } from "@/hooks/useAccess";
import { useDevMailbox } from "@/hooks/useDevMailbox";
import { formatLocal } from "@/domain/dates";
import { MESSAGE_CHANNEL } from "@/domain/enums";
import { t } from "@/i18n";

const EMPTY = { channel: "", recipient: "" };

export function DevMailboxPage() {
  const [draft, setDraft] = useState(EMPTY);
  const [filters, setFilters] = useState({});
  const [selected, setSelected] = useState(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const query = useDevMailbox(filters);
  const access = useAccess();
  const canCompose = access.can("dev_mailbox", "create");

  const columns = [
    {
      key: "created_date",
      header: t("admin.mailbox_page.time"),
      render: (row) => (
        <span className="whitespace-nowrap text-[12px] text-ink-muted">
          {formatLocal(row.created_date)}
        </span>
      ),
    },
    {
      key: "channel",
      header: t("admin.mailbox_page.channel"),
      render: (row) => <Badge>{row.channel}</Badge>,
    },
    {
      key: "recipient",
      header: t("admin.mailbox_page.recipient"),
      render: (row) => <span className="text-[13px]">{row.recipient}</span>,
    },
    {
      key: "template_code",
      header: t("admin.mailbox_page.template"),
      render: (row) => <span className="font-mono text-[12px]">{row.template_code || "—"}</span>,
    },
    {
      key: "status",
      header: t("admin.mailbox_page.status"),
      render: (row) => (
        <Badge variant={row.status === "failed" ? "danger" : "info"}>{row.status}</Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "text-end",
      render: (row) => (
        <Button variant="ghost" size="sm" onClick={() => setSelected(row)}>
          {t("common.view")}
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("admin.nav.dev_mailbox")}
        subtitle={t("admin.mailbox_page.subtitle")}
        actions={
          <>
            <DevBadge />
            {canCompose ? (
              <Button size="sm" onClick={() => setComposeOpen(true)}>
                <Send className="h-4 w-4" aria-hidden="true" />
                {t("admin.mailbox_page.compose")}
              </Button>
            ) : null}
          </>
        }
      />

      <form
        className="mt-6 flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          setFilters({
            channel: draft.channel || undefined,
            recipient: draft.recipient || undefined,
          });
        }}
      >
        <FilterField label={t("admin.mailbox_page.channel")} className="w-44 space-y-1">
          <Select
            value={draft.channel}
            onValueChange={(value) => setDraft({ ...draft, channel: value })}
            options={[
              { value: "", label: t("admin.filters.any") },
              ...MESSAGE_CHANNEL.map((value) => ({ value, label: value })),
            ]}
            placeholder={t("admin.filters.any")}
          />
        </FilterField>
        <FilterField label={t("admin.mailbox_page.recipient")} className="w-64 space-y-1">
          <Input
            value={draft.recipient}
            placeholder="dev@example.com"
            onChange={(event) => setDraft({ ...draft, recipient: event.target.value })}
          />
        </FilterField>
        <Button size="sm" type="submit">
          {t("admin.filters.apply")}
        </Button>
        <Button
          size="sm"
          type="button"
          variant="ghost"
          onClick={() => {
            setDraft(EMPTY);
            setFilters({});
          }}
        >
          {t("admin.filters.clear")}
        </Button>
      </form>

      <div className="mt-4">
        <QueryState
          query={query}
          isEmpty={(rows) => rows.length === 0}
          empty={{
            title: t("admin.mailbox_page.empty_title"),
            message: t("admin.mailbox_page.empty_message"),
          }}
        >
          {(data) => <DataTable columns={columns} rows={data.items} />}
        </QueryState>
      </div>

      <SendTestMessageForm open={composeOpen} onOpenChange={setComposeOpen} />

      <MessageDrawer
        message={selected}
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      />
    </div>
  );
}

export default DevMailboxPage;