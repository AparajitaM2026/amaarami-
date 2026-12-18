import { Link } from "@tanstack/react-router";
import { useActiveProfile } from "@/components/profile/ActiveProfileContext";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { InfoRow as Row } from "@/components/account/InfoRow";
import { LanguageRow } from "@/components/account/LanguageRow";
import { IdentityEditor } from "@/components/account/IdentityEditor";
import { FREE_ACCESS } from "@/config/access";
import { useAuth } from "@/lib/AuthContext";
import { formatLocal } from "@/domain/dates";
import { countryName } from "@/domain/countries";
import { t } from "@/i18n";

/** /account — the account holder's details at a glance. */
export function OverviewTab() {
  const { user } = useAuth();
  const { accountDetails, profiles, maxProfiles, isLoading } = useActiveProfile();

  if (isLoading || !accountDetails) return <Skeleton className="h-64 w-full" />;

  return (
    <div className="max-w-2xl">
      <dl>
        <Row label={t("account.overview.email")} value={user?.email} />
        <LanguageRow />
        <IdentityEditor />
        <Row
          label={t("account.overview.country")}
          value={
            accountDetails.country
              ? countryName(accountDetails.country)
              : t("account.overview.country_not_detected")
          }
        />
        <Row
          label={t("account.overview.market")}
          value={accountDetails.market_name ?? accountDetails.market_code}
        />
        {FREE_ACCESS ? null : (
          <>
            <Row label={t("account.overview.currency")} value={accountDetails.currency} />
            <Row label={t("account.overview.billed_by")} value={accountDetails.billing_entity_name} />
          </>
        )}
        <Row
          label={t("account.overview.ads")}
          value={
            accountDetails.ad_free_until
              ? t("account.overview.ads_off", {
                  date: formatLocal(accountDetails.ad_free_until, { dateStyle: "long", timeStyle: null }),
                })
              : (
                  <>
                    {t("account.overview.ads_on")} ·{" "}
                    <Link to="/plans" className="text-brand underline underline-offset-2">
                      {t("account.overview.go_ad_free")}
                    </Link>
                  </>
                )
          }
        />
        <Row
          label={t("account.overview.member_since")}
          value={formatLocal(accountDetails.member_since, { timeStyle: undefined })}
        />
        <Row
          label={t("account.overview.profiles")}
          value={t("account.overview.used_of", { used: profiles.length, max: maxProfiles })}
        />
        {FREE_ACCESS ? null : (
          <Row
            label={t("account.overview.devices")}
            value={t("account.overview.used_of", {
              used: accountDetails.device_count ?? 0,
              max: accountDetails.max_devices ?? 0,
            })}
          />
        )}
        <Row
          label={t("account.overview.status")}
          value={t(`account.status.${accountDetails.account?.status ?? "unknown"}`)}
        />
      </dl>
    </div>
  );
}

export default OverviewTab;