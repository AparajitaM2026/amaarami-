import { Link } from "@tanstack/react-router";
import { Compass } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState } from "@/components/ui/States";
import { t } from "@/i18n";

export function NotFoundPage() {
  return (
    <div className="page-x mx-auto w-full max-w-content pb-16 pt-24">
      <PageHeader title={t("not_found.title")} subtitle={t("not_found.message")} />
      <div className="mt-8">
        <EmptyState
          icon={Compass}
          title={t("not_found.title")}
          message={t("not_found.message")}
          action={
            <Link
              to="/"
              className="inline-flex h-11 items-center rounded-field bg-brand px-5 text-sm font-semibold text-brand-on transition-colors duration-150 hover:bg-brand-hover"
            >
              {t("not_found.home")}
            </Link>
          }
        />
      </div>
    </div>
  );
}

export default NotFoundPage;