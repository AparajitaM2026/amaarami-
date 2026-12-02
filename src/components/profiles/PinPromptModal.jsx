import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { Modal } from "@/components/ui/DsModal";
import { profileService } from "@/services/profileService";
import { t } from "@/i18n";

function lockedMessage(iso) {
  const until = iso ? Date.parse(iso) : Number.NaN;
  if (!Number.isFinite(until)) return "";
  const minutes = Math.max(1, Math.ceil((until - Date.now()) / 60000));
  return t("profiles.pin_locked_for", { minutes });
}

/** Asks a PIN-locked profile for its 4-digit PIN. */
export function PinPromptModal({ profile, open, onOpenChange, onVerified }) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [lockedUntil, setLockedUntil] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPin("");
    setError("");
    setLockedUntil(profile?.pin_locked_until ?? null);
  }, [open, profile]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await profileService.verifyPin({ id: profile.id, pin });
      onVerified?.(profile);
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || t("profiles.pin_wrong"));
      if (err?.details?.locked_until) setLockedUntil(err.details.locked_until);
      setPin("");
    } finally {
      setBusy(false);
    }
  }

  const locked = lockedUntil && Date.parse(lockedUntil) > Date.now();

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("profiles.pin_title", { name: profile?.name ?? "" })}
      description={t("profiles.pin_subtitle")}
      size="sm"
    >
      <form onSubmit={submit} className="mt-4 space-y-4">
        <Input
          id="profile-pin"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
          className="text-center text-d4 tracking-[0.4em]"
          placeholder="••••"
          autoFocus
        />
        {locked ? (
          <p role="alert" className="text-[13px] text-warning">
            {lockedMessage(lockedUntil)}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" type="button" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={busy} disabled={pin.length !== 4}>
            {t("profiles.unlock")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default PinPromptModal;