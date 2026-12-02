import { createFileRoute } from "@tanstack/react-router";
import { SubscriberLayout } from "@/components/layout/SubscriberLayout";
import { NotFoundPage } from "@/pages/subscriber/NotFoundPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function CatchAll() {
  return (
    <SubscriberLayout>
      <NotFoundPage />
    </SubscriberLayout>
  );
}

export const Route = createFileRoute("/$")({
  head: () => pageMeta(t("not_found.title")),
  component: CatchAll,
});