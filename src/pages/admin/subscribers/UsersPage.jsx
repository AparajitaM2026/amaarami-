import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck, ShieldOff, Search } from "lucide-react";
import { adapter } from "@/api/adapter";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/DsButton";
import { Badge } from "@/components/ui/DsBadge";
import { Input } from "@/components/ui/input";
import { DataTable } from "@/components/ui/DataTable";
import { useToast } from "@/components/ui/use-toast";
import { formatLocal } from "@/domain/dates";

const fmtDate = (value) =>
  value ? formatLocal(value, { dateStyle: "medium", timeStyle: "short" }) : "Never";

/** /admin/subscribers/users — View all registered users and promote/demote Super Admins. */
export function UsersPage() {
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const query = useQuery({
    queryKey: ["admin", "users", search],
    queryFn: () => adapter.functions.invoke("admin_users_list", { search }),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ userId, makeSuperAdmin }) =>
      adapter.functions.invoke("admin_user_setSuperAdmin", {
        user_id: userId,
        make_super_admin: makeSuperAdmin,
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast({
        title: variables.makeSuperAdmin ? "Super Admin granted" : "Super Admin removed",
        variant: "success",
      });
    },
    onError: (err) => {
      toast({
        title: err?.message || "Failed to update user role",
        variant: "danger",
      });
    },
  });

  const rows = query.data?.items ?? [];

  const columns = [
    {
      key: "email",
      header: "Email",
      render: (row) => <span className="font-medium text-ink">{row.email}</span>,
    },
    {
      key: "role",
      header: "Access Level",
      render: (row) =>
        row.is_primary_super_admin ? (
          <Badge variant="brand">Primary Super Admin</Badge>
        ) : row.is_super_admin ? (
          <Badge variant="success">Super Admin</Badge>
        ) : (
          <Badge variant="neutral">Viewer</Badge>
        ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <Badge variant={row.status === "active" ? "success" : "danger"}>{row.status}</Badge>
      ),
    },
    {
      key: "last_login_at",
      header: "Last Login",
      render: (row) => <span className="text-ink-muted">{fmtDate(row.last_login_at)}</span>,
    },
    {
      key: "created_at",
      header: "Joined",
      render: (row) => <span className="text-ink-muted">{fmtDate(row.created_at)}</span>,
    },
    {
      key: "actions",
      header: "Admin Access",
      render: (row) => {
        if (row.is_primary_super_admin) {
          return <span className="text-xs font-medium text-ink-subtle">Protected</span>;
        }
        const isPending =
          toggleMutation.isPending && toggleMutation.variables?.userId === row.id;
        return row.is_super_admin ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => toggleMutation.mutate({ userId: row.id, makeSuperAdmin: false })}
          >
            <ShieldOff className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Remove Super Admin
          </Button>
        ) : (
          <Button
            size="sm"
            variant="primary"
            disabled={isPending}
            onClick={() => toggleMutation.mutate({ userId: row.id, makeSuperAdmin: true })}
          >
            <ShieldCheck className="me-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Make Super Admin
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin access"
        subtitle="Who can open this admin panel. An admin can change everything on the site, so add only people you trust."
      />

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by email..."
          className="ps-9"
        />
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={query.isPending}
        emptyTitle="No users found"
      />
    </div>
  );
}

export default UsersPage;
