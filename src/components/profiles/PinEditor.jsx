import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Input } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { profileService } from "@/services/profileService";
import { MY_PROFILES_KEY } from "@/hooks/useMyProfiles";
import { t } from "@/i18n";

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";
const digits = (value) => value.replace(/\D/g, "").slice(0, 4);

/** Set, change or remove the 4-digit lock on one profile. */
export function PinEditor({ profile }) {
  const [mode, setMode] = useState(null); // "set" | "remove" | null
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");

  const invalidate = [MY_PROFILES_KEY];

  const setter = useServiceMutation(profileService.setPin, {
    successMessageKey: "profiles.pin_set_success",
    invalidateKeys: invalidate,
  });
  const remover = useServiceMutation(profileService.removePin, {
    successMessageKey: "profiles.pin_removed",
    invalidateKeys: invalidate,
  });

  const reset = () => {
    setMode(null);
    setPin("");
    setConfirm("");
    setError("");
  };

  async function save() {
    if (pin.length !== 4) return setError(t("profiles.pin_digits"));
    if (pin !== confirm) return setError(t("profiles.pin_mismatch"));
    setError("");
    await setter.mutateAsync({ id: profile.id, pin });
    reset();
  }

  async function remove() {
    if (pin.length !== 4) return setError(t("profiles.pin_required"));
    setError("");
    await remover.mutateAsync({ id: profile.id, current_pin: pin });
    reset();
  }

  return (
    <div className="space-y-3 rounded-field border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-[15px] font-semibold text-ink">
            {t("profiles.pin_section")}
          </h3>
          <p className="mt-1 text-[13px] text-ink-muted">
            {profile.pin_set ? t("profiles.pin_on_help") : t("profiles.pin_off_help")}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => (setMode(mode === "set" ? null : "set"), setError(""), setPin(""), setConfirm(""))}
          >
            {profile.pin_set ? t("profiles.pin_change") : t("profiles.pin_set")}
          </Button>
          {profile.pin_set ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => (setMode(mode === "remove" ? null : "remove"), setError(""), setPin(""))}
            >
              {t("profiles.pin_remove")}
            </Button>
          ) : null}
        </div>
      </div>

      {mode ? (
        <div className="space-y-3 border-t border-line pt-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <span className={LABEL}>{mode === "remove" ? t("profiles.pin_current") : t("profiles.pin_new")}</span>
              <Input
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(event) => setPin(digits(event.target.value))}
                className="text-center tracking-[0.35em]"
                placeholder="••••"
              />
            </div>
            {mode === "set" ? (
              <div className="space-y-1.5">
                <span className={LABEL}>{t("profiles.pin_confirm")}</span>
                <Input
                  inputMode="numeric"
                  maxLength={4}
                  value={confirm}
                  onChange={(event) => setConfirm(digits(event.target.value))}
                  className="text-center tracking-[0.35em]"
                  placeholder="••••"
                />
              </div>
            ) : null}
          </div>
          {error ? (
            <p role="alert" className="text-[13px] text-danger">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant={mode === "remove" ? "danger" : "primary"}
              loading={setter.isPending || remover.isPending}
              disabled={pin.length !== 4}
              onClick={mode === "remove" ? remove : save}
            >
              {mode === "remove" ? t("profiles.pin_remove") : t("profiles.save_profile")}
            </Button>
            <Button size="sm" variant="ghost" onClick={reset}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default PinEditor;