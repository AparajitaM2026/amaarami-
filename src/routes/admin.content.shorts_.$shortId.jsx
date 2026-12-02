import { createFileRoute } from "@tanstack/react-router";
import { ShortEditorPage } from "@/pages/admin/shorts/ShortEditorPage";
import { pageMeta } from "@/lib/pageMeta";
import { t } from "@/i18n";

function EditorRoute() {
  const { shortId } = Route.useParams();
  return <ShortEditorPage shortId={shortId} />;
}

export const Route = createFileRoute("/admin/content/shorts_/$shortId")({
  head: () => pageMeta(t("admin.shorts.editor_title")),
  component: EditorRoute,
});