import { createFileRoute } from "@tanstack/react-router";
import { AdminRoute } from "@/components/admin/AdminRoute";

export const Route = createFileRoute("/admin")({
  component: AdminRoute,
});