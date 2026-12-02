import { useState } from "react";
import { Tag, X } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { t } from "@/i18n";

/** "20% off" / "₹50 off" / "7 free days" in the visitor's language. */
export function couponLabel(coupon) {
  if (!coupon) return "";
  if (coupon.coupon_type === "percent") {
    return t("coupons.label.percent", { value: coupon.value });
  }
  if (coupon.coupon_type === "fixed") {
    return t("coupons.label.fixed", { value: Number(coupon.value) / 100, currency: coupon.currency });
  }
  return t("coupons.label.free_period", { value: coupon.value });
}

/** How many payments a discount covers. */
export function coverageLabel(coupon) {
  if (!coupon) return "";
  if (coupon.coupon_type === "free_period") {
    return t("coupons.coverage.free_period", { count: coupon.value });
  }
  if (Number(coupon.duration_cycles) === 0) return t("coupons.coverage.every_payment");
  if (Number(coupon.duration_cycles) <= 1) return t("coupons.coverage.first_payment");
  return t("coupons.coverage.payments", { count: coupon.duration_cycles });
}

/** A translated reason for a rejected code. Never shows a raw key. */
export function couponReason(code, fallback) {
  if (!code) return fallback || t("errors.unknown");
  const key = `coupons.reason.${code}`;
  const text = t(key);
  return text === key ? fallback || text : text;
}

/**
 * The promo code field on checkout: type, Apply, see the reason or the applied
 * discount, and remove it again.
 */
export function PromoCodeField({ applied, busy, error, onApply, onRemove }) {
  const [code, setCode] = useState("");

  if (applied) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-success/30 bg-success/5 px-3 py-2.5">
        <div className="flex items-center gap-2 text-sm text-ink">
          <Tag className="h-4 w-4 text-success" aria-hidden="true" />
          <span className="font-medium">{applied.code}</span>
          <span className="text-ink-muted">{couponLabel(applied)}</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onRemove}>
          <X className="h-3.5 w-3.5" aria-hidden="true" />
          {t("billing.checkout.promo_remove")}
        </Button>
      </div>
    );
  }

  return (
    <div>
      <label htmlFor="promo-code" className="text-sm font-medium text-ink">
        {t("billing.checkout.promo_label")}
      </label>
      <div className="mt-1.5 flex gap-2">
        <Input
          id="promo-code"
          value={code}
          autoComplete="off"
          placeholder={t("billing.checkout.promo_placeholder")}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              if (code.trim()) onApply(code.trim());
            }
          }}
        />
        <Button
          variant="secondary"
          loading={busy}
          disabled={!code.trim()}
          onClick={() => onApply(code.trim())}
        >
          {t("billing.checkout.promo_apply")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : (
        <p className="mt-2 text-[12px] text-ink-muted">{t("billing.checkout.promo_hint")}</p>
      )}
    </div>
  );
}

export default PromoCodeField;