import { useEffect, useState } from "react";
import { Drawer } from "@/components/ui/DsDrawer";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Switch, Textarea } from "@/components/ui/DsFields";
import { Image } from "@/components/ui/image";
import { MarketMultiSelect } from "@/components/admin/flags/MarketMultiSelect";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { BANNERS_KEY } from "@/hooks/useHomepageAdmin";
import { homepageAdminService } from "@/services/homepageAdminService";
import { catalogueService } from "@/services/catalogueService";
import { storageService } from "@/services/storageService";
import { BANNER_CTA } from "@/domain/enums";
import { readImageDimensions } from "@/domain/images";
import { toLocalInputValue } from "@/domain/dates";
import { t } from "@/i18n";

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const SLOTS = { desktop: 16 / 9, mobile: 4 / 5 };

/** Create or edit one hero banner, with the live desktop and mobile preview. */
export function BannerEditorDrawer({ open, onOpenChange, banner, markets = [] }) {
  const [form, setForm] = useState({});
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");

  const save = useServiceMutation(homepageAdminService.upsertBanner, {
    successMessageKey: "homepage.banner_saved",
    invalidateKeys: [BANNERS_KEY],
  });

  useEffect(() => {
    if (!open) return;
    setForm({
      id: banner?.id,
      title_id: banner?.title_id ?? "",
      title_name: banner?.title_name ?? "",
      headline: banner?.headline ?? "",
      subheadline: banner?.subheadline ?? "",
      cta_label: banner?.cta_label ?? "",
      cta_action: banner?.cta_action ?? "play",
      image_key: banner?.image_key ?? "",
      image_url: banner?.image_url ?? "",
      mobile_image_key: banner?.mobile_image_key ?? "",
      mobile_image_url: banner?.mobile_image_url ?? "",
      target_markets: banner?.target_markets ?? [],
      plan_tiers: banner?.plan_tiers ?? [],
      is_kids_only: Boolean(banner?.is_kids_only),
      active_from: toLocalInputValue(banner?.active_from),
      active_to: toLocalInputValue(banner?.active_to),
      is_active: banner?.is_active !== false,
    });
    setSearch("");
    setResults([]);
    setError("");
  }, [open, banner]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const findTitles = async (text) => {
    setSearch(text);
    if (text.trim().length < 2) {
      setResults([]);
      return;
    }
    const data = await catalogueService.listTitles({ search: text.trim(), page_size: 6 });
    setResults(data.items ?? []);
  };

  const uploadImage = async (event, slot) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const dims = await readImageDimensions(file);
      const ratio = dims.width / dims.height;
      if (Math.abs(ratio - SLOTS[slot]) > 0.03) {
        setError(t(slot === "desktop" ? "homepage.image_ratio_desktop" : "homepage.image_ratio_mobile"));
        return;
      }
      const { file_key, file_url } = await storageService.upload(file, {
        purpose: `banner_${slot}`,
        allowedTypes: IMAGE_TYPES,
      });
      if (slot === "desktop") {
        set("image_key", file_key);
        set("image_url", file_url);
      } else {
        set("mobile_image_key", file_key);
        set("mobile_image_url", file_url);
      }
    } catch (uploadError) {
      setError(uploadError?.message ?? t("errors.generic"));
    }
  };

  const submit = async () => {
    await save.mutateAsync({
      ...form,
      active_from: form.active_from ? new Date(form.active_from).toISOString() : null,
      active_to: form.active_to ? new Date(form.active_to).toISOString() : null,
    });
    onOpenChange(false);
  };

  const desktopImage = form.image_url || banner?.effective_image_url || "";
  const mobileImage = form.mobile_image_url || desktopImage;

  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      title={t(banner ? "homepage.edit_banner" : "homepage.new_banner")}
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={save.isPending} disabled={!form.title_id || !form.headline} onClick={submit}>
            {t("common.save")}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.banner_title")}</span>
          <Input
            value={form.title_name ?? ""}
            placeholder={t("homepage.title_search_placeholder")}
            onChange={(event) => {
              set("title_name", event.target.value);
              set("title_id", "");
              findTitles(event.target.value);
            }}
          />
          {results.length ? (
            <ul className="max-h-40 overflow-y-auto rounded-field border border-line bg-surface">
              {results.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-start text-[13px] text-ink hover:bg-white/5"
                    onClick={() => {
                      set("title_id", item.id);
                      set("title_name", item.name || item.original_title);
                      if (!form.headline) set("headline", item.name || item.original_title);
                      setResults([]);
                    }}
                  >
                    {item.name || item.original_title}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.headline")}</span>
          <Input
            maxLength={160}
            value={form.headline ?? ""}
            onChange={(event) => set("headline", event.target.value)}
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.subheadline")}</span>
          <Textarea
            rows={2}
            maxLength={300}
            value={form.subheadline ?? ""}
            onChange={(event) => set("subheadline", event.target.value)}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.cta_label")}</span>
            <Input
              maxLength={40}
              value={form.cta_label ?? ""}
              onChange={(event) => set("cta_label", event.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.cta")}</span>
            <Select
              value={form.cta_action}
              onValueChange={(value) => set("cta_action", value)}
              options={BANNER_CTA.map((value) => ({ value, label: t(`homepage.cta_${value}`) }))}
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.image_desktop")}</span>
            <Input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => uploadImage(event, "desktop")} />
            <span className="text-[12px] text-ink-subtle">{t("homepage.image_hint_desktop")}</span>
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.image_mobile")}</span>
            <Input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => uploadImage(event, "mobile")} />
            <span className="text-[12px] text-ink-subtle">{t("homepage.image_hint_mobile")}</span>
          </label>
        </div>
        {error ? <p className="text-[12px] text-danger">{error}</p> : null}

        <div className="space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.markets")}</span>
          <MarketMultiSelect
            value={form.target_markets ?? []}
            onChange={(value) => set("target_markets", value)}
            markets={markets}
          />
        </div>

        <div className="space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("homepage.plan_tiers")}</span>
          <div className="flex gap-3">
            {[1, 2, 3].map((tier) => (
              <Switch
                key={tier}
                checked={(form.plan_tiers ?? []).includes(tier)}
                onCheckedChange={(checked) =>
                  set(
                    "plan_tiers",
                    checked
                      ? [...(form.plan_tiers ?? []), tier].sort((left, right) => left - right)
                      : (form.plan_tiers ?? []).filter((value) => value !== tier),
                  )
                }
                label={String(tier)}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.active_from")}</span>
            <Input
              type="datetime-local"
              value={form.active_from ?? ""}
              onChange={(event) => set("active_from", event.target.value)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-[13px] text-ink-muted">{t("homepage.active_to")}</span>
            <Input
              type="datetime-local"
              value={form.active_to ?? ""}
              onChange={(event) => set("active_to", event.target.value)}
            />
          </label>
        </div>

        <Switch
          checked={Boolean(form.is_kids_only)}
          onCheckedChange={(checked) => set("is_kids_only", checked)}
          label={t("homepage.kids_only")}
        />
        <Switch
          checked={form.is_active !== false}
          onCheckedChange={(checked) => set("is_active", checked)}
          label={t("homepage.active")}
        />

        <div className="space-y-2">
          <p className="text-[12px] uppercase tracking-[0.08em] text-ink-subtle">
            {t("homepage.live_preview")}
          </p>
          <div className="relative aspect-video w-full overflow-hidden rounded-field border border-line bg-surface-elevated">
            {desktopImage ? (
              <Image src={desktopImage} alt="" className="h-full w-full object-cover" />
            ) : null}
            <div className="scrim-start absolute inset-0" aria-hidden="true" />
            <div className="absolute inset-x-3 bottom-3">
              <p className="clamp-2 font-display text-[15px] font-semibold text-ink">
                {form.headline || t("homepage.headline")}
              </p>
              <p className="clamp-2 text-[11px] text-ink-muted">{form.subheadline}</p>
            </div>
          </div>
          <div className="relative aspect-[4/5] w-32 overflow-hidden rounded-field border border-line bg-surface-elevated">
            {mobileImage ? (
              <Image src={mobileImage} alt="" className="h-full w-full object-cover" />
            ) : null}
            <div className="scrim-bottom absolute inset-0" aria-hidden="true" />
            <p className="clamp-2 absolute inset-x-2 bottom-2 text-[11px] font-semibold text-ink">
              {form.headline || t("homepage.headline")}
            </p>
          </div>
        </div>
      </div>
    </Drawer>
  );
}

export default BannerEditorDrawer;