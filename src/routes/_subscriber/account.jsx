import { createFileRoute } from "@tanstack/react-router";
import { AccountShell } from "@/pages/subscriber/account/AccountShell";

export const Route = createFileRoute("/_subscriber/account")({
  component: AccountShell,
});