import { createFileRoute } from "@tanstack/react-router";
import { UsersPage } from "@/pages/admin/subscribers/UsersPage";
import { pageMeta } from "@/lib/pageMeta";

export const Route = createFileRoute("/admin/subscribers/users")({
  head: () => pageMeta("Users"),
  component: UsersPage,
});
