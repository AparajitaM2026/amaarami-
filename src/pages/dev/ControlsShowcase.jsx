import { useState } from "react";
import { Heart, Plus } from "lucide-react";
import { Button, IconButton } from "@/components/ui/DsButton";
import { Badge, DevBadge } from "@/components/ui/DsBadge";
import { Checkbox, Input, Select, Switch, Textarea } from "@/components/ui/DsFields";
import { Tooltip } from "@/components/ui/DsTooltip";
import { t } from "@/i18n";

const PLAN_OPTIONS = [
  { value: "mobile", label: "Mobile" },
  { value: "standard", label: "Standard" },
  { value: "premium", label: "Premium" },
];

function Block({ label, children }) {
  return (
    <div>
      <p className="mb-2 text-[12px] font-medium uppercase tracking-[0.08em] text-ink-subtle">
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-2.5">{children}</div>
    </div>
  );
}

export function ControlsShowcase() {
  const [plan, setPlan] = useState("standard");
  const [remember, setRemember] = useState(true);
  const [autoplay, setAutoplay] = useState(false);

  return (
    <div className="space-y-8">
      <section className="space-y-5">
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.buttons")}</h2>
        <Block label={`${t("ds.primary")} · sm / md / lg`}>
          <Button size="sm">{t("common.play")}</Button>
          <Button size="md">{t("common.play")}</Button>
          <Button size="lg">{t("common.play")}</Button>
        </Block>
        <Block label={t("ds.secondary")}>
          <Button variant="secondary">{t("common.more_info")}</Button>
          <Button variant="secondary" size="sm">
            {t("common.see_all")}
          </Button>
        </Block>
        <Block label={t("ds.ghost")}>
          <Button variant="ghost">{t("common.cancel")}</Button>
          <Button variant="ghost" size="sm">
            {t("common.close")}
          </Button>
        </Block>
        <Block label={t("ds.danger")}>
          <Button variant="danger">{t("ds.confirm_delete")}</Button>
        </Block>
        <Block label={`${t("ds.loading")} / ${t("ds.disabled")}`}>
          <Button loading>{t("common.save")}</Button>
          <Button disabled>{t("common.save")}</Button>
          <Button variant="secondary" loading>
            {t("common.save")}
          </Button>
        </Block>
        <Block label="Icon buttons">
          <IconButton label={t("common.my_list")} variant="secondary">
            <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
          </IconButton>
          <IconButton label={t("common.my_list")}>
            <Heart className="h-[18px] w-[18px]" aria-hidden="true" />
          </IconButton>
          <Tooltip content={t("ds.tooltip_body")}>
            <Button variant="secondary" size="sm">
              {t("ds.tooltip_label")}
            </Button>
          </Tooltip>
        </Block>
      </section>

      <section className="space-y-5">
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.forms")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ds-email" className="mb-1.5 block text-[13px] font-medium text-ink">
              {t("ds.form_email")}
            </label>
            <Input id="ds-email" placeholder={t("auth.email_placeholder")} />
          </div>
          <div>
            <label htmlFor="ds-plan" className="mb-1.5 block text-[13px] font-medium text-ink">
              {t("ds.form_plan")}
            </label>
            <Select
              id="ds-plan"
              value={plan}
              onValueChange={setPlan}
              options={PLAN_OPTIONS}
              placeholder={t("ds.form_plan")}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="ds-notes" className="mb-1.5 block text-[13px] font-medium text-ink">
              {t("ds.form_notes")}
            </label>
            <Textarea id="ds-notes" placeholder={t("ds.sample_synopsis")} />
          </div>
        </div>
        <Block label="Choice controls">
          <Checkbox label={t("ds.form_remember")} checked={remember} onCheckedChange={setRemember} />
          <Checkbox label={t("ds.form_terms")} />
          <Switch label={t("ds.form_autoplay")} checked={autoplay} onCheckedChange={setAutoplay} />
        </Block>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.badges")}</h2>
        <Block label="Badge variants">
          <Badge>{t("ds.neutral")}</Badge>
          <Badge variant="success">{t("ds.success")}</Badge>
          <Badge variant="warning">{t("ds.warning")}</Badge>
          <Badge variant="danger">{t("ds.danger")}</Badge>
          <Badge variant="info">{t("ds.info")}</Badge>
        </Block>
        <Block label="Dev">
          <DevBadge />
        </Block>
      </section>
    </div>
  );
}

export default ControlsShowcase;