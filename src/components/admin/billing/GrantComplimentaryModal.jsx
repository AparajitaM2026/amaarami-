import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input } from "@/components/ui/DsFields";
import { useToast } from "@/components/ui/use-toast";
import { ADMIN_SUBS_KEY } from "@/hooks/useMonetisationAdmin";
import { MY_ACCOUNT_KEY } from "@/hooks/useMyAccount";
import { monetisationService } from "@/services/monetisationService";
import { t } from "@/i18n";

const EMPTY = { email: "", days: "30" };

/** Gives one account ad-free viewing for a number of days, without a payment. */
export function GrantComplimentaryModal({ open, onOpenChange }) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [form, setForm] = useState(EMPTY);

  const grant = useMutation({
    mutationFn: () => monetisationService.grantComplimentary({ email: form.email.trim(), days: Number(form.days) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ADMIN_SUBS_KEY });
      await queryClient.invalidateQueries({ queryKey: MY_ACCOUNT_KEY });
      toast({ title: t("adfree.given") });
      setForm(EMPTY);
      onOpenChange(false);
    },
  });

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("adfree.give")}
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={grant.isPending} disabled={!form.email.trim()} onClick={() => grant.mutate()}>
            {t("adfree.give")}
          </Button>
        </>
      }
    >
      <div className="mt-4 space-y-3">
        <p className="text-sm text-ink-muted">{t("adfree.give_help")}</p>
        <label className="block text-sm text-ink-muted">
          {t("adfree.email")}
          <Input
            type="email"
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            className="mt-1"
          />
        </label>
        <label className="block text-sm text-ink-muted">
          {t("adfree.days")}
          <Input
            type="number"
            min={1}
            value={form.days}
            onChange={(event) => setForm((current) => ({ ...current, days: event.target.value }))}
            className="mt-1 w-28"
          />
        </label>
        {grant.isError ? (
          <p role="alert" className="text-sm text-danger">
            {grant.error?.message ?? t("errors.unknown")}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export default GrantComplimentaryModal;
