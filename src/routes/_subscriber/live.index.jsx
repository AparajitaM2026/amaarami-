import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_subscriber/live/")({
  beforeLoad: () => {
    throw redirect({ to: "/" });
  },
  component: () => null,
});
