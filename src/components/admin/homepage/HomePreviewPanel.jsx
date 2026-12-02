import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Select } from "@/components/ui/DsFields";
import { CountryPicker } from "@/components/catalogue/CountryPicker";
import { Skeleton } from "@/components/ui/DsSkeleton";
import { EmptyState } from "@/components/ui/States";
import { homepageAdminService } from "@/services/homepageAdminService";
import { t } from "@/i18n";

const TIERS = [1, 2, 3].map((tier) => ({ value: String(tier), label: String(tier) }));

/**
 * What a subscriber would actually see, built by the same server logic as the
 * real home page.
 */
export function HomePreviewPanel() {
  const [country, setCountry] = useState("IN");
  const [profileType, setProfileType] = useState("adult");
  const [tier, setTier] = useState("3");

  const query = useQuery({
    queryKey: ["homepage", "preview", country, profileType, tier],
    queryFn: () =>
      homepageAdminService.preview({
        country,
        profile_type: profileType,
        plan_tier: Number(tier),
      }),
    enabled: Boolean(country),
  });

  const data = query.data;

  return (
    <aside className="space-y-4 rounded-card border border-line bg-surface p-4">
      <div>
        <h2 className="font-display text-[16px] font-semibold text-ink">
          {t("homepage.preview_title")}
        </h2>
        <p className="mt-1 text-[12px] text-ink-subtle">{t("homepage.preview_hint")}</p>
      </div>

      <div className="space-y-1.5">
        <span className="text-[12px] text-ink-subtle">{t("homepage.country")}</span>
        <Select
          value={country}
          onValueChange={setCountry}
          options={[
            { value: "IN", label: "IN" },
            { value: "AE", label: "AE" },
            { value: "NG", label: "NG" },
            { value: "GB", label: "GB" },
            { value: "US", label: "US" },
          ]}
        />
      </div>

      <div className="space-y-1.5">
        <span className="text-[12px] text-ink-subtle">{t("homepage.profile_type")}</span>
        <Select
          value={profileType}
          onValueChange={setProfileType}
          options={[
            { value: "adult", label: t("homepage.adults") },
            { value: "kids", label: t("homepage.kids_profile") },
          ]}
        />
      </div>

      <div className="space-y-1.5">
        <span className="text-[12px] text-ink-subtle">{t("homepage.plan_tier")}</span>
        <Select value={tier} onValueChange={setTier} options={TIERS} />
      </div>

      {query.isPending ? <Skeleton className="h-40 w-full" /> : null}

      {data && !data.rows.length && !data.banners.length ? (
        <EmptyState title={t("homepage.preview_empty")} />
      ) : null}

      {data ? (
        <div className="space-y-3">
          {data.banners.map((banner) => (
            <div key={banner.id} className="rounded-field border border-line bg-surface-elevated p-2">
              <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">
                {t("homepage.banner_label")}
              </p>
              <p className="text-[13px] font-medium text-ink">{banner.headline}</p>
            </div>
          ))}
          {data.rows.map((row) => (
            <div key={row.id} className="space-y-1">
              <p className="text-[13px] font-medium text-ink">{row.name}</p>
              <p className="text-[12px] text-ink-subtle">
                {t("homepage.items_count", { count: row.items.length })} ·{" "}
                {row.items
                  .slice(0, 3)
                  .map((item) => item.name)
                  .join(", ")}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </aside>
  );
}

export default HomePreviewPanel;