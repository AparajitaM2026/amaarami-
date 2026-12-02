import { Link } from "@tanstack/react-router";
import { Globe2, ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/ui/States";
import { t } from "@/i18n";

/**
 * The friendly page for a title this profile cannot see.
 * reason: not_available_in_country | maturity | not_published | not_found
 */
export function TitleUnavailable({ reason }) {
  const byCountry = reason === "not_available_in_country" || reason === "not_published";
  return (
    <div className="page-x page-top mx-auto max-w-3xl pb-16">
      <EmptyState
        icon={byCountry ? Globe2 : ShieldAlert}
        title={
          byCountry
            ? t("discovery.not_in_region_title")
            : t("discovery.not_on_profile_title")
        }
        message={
          byCountry
            ? t("discovery.not_in_region_message")
            : t("discovery.not_on_profile_message")
        }
        action={
          <Link
            to="/"
            className="inline-flex h-9 items-center rounded-field border border-line bg-surface-elevated px-4 text-sm font-medium text-ink hover:bg-white/10"
          >
            {t("common.back_home")}
          </Link>
        }
      />
    </div>
  );
}

export default TitleUnavailable;