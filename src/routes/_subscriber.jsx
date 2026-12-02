import { createFileRoute } from "@tanstack/react-router";
import { SubscriberLayout } from "@/components/layout/SubscriberLayout";

export const Route = createFileRoute("/_subscriber")({
  component: SubscriberLayout,
});