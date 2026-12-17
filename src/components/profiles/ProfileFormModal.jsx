import { useEffect, useState } from "react";
import { Camera, Trash2 } from "lucide-react";
import { AvatarArt } from "@/components/profiles/AvatarArt";
import { Button } from "@/components/ui/DsButton";
import { Input, Select, Switch } from "@/components/ui/DsFields";
import { Modal } from "@/components/ui/DsModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AvatarPicker } from "@/components/profiles/AvatarPicker";
import { PinEditor } from "@/components/profiles/PinEditor";
import { useMaturityRatings } from "@/hooks/useMaturityRatings";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { MY_PROFILES_KEY } from "@/hooks/useMyProfiles";
import { profileService } from "@/services/profileService";
import { t } from "@/i18n";

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";
const KIDS_MAX_AGE = 7;
const EMPTY = {
  name: "",
  avatar_id: "",
  avatar_url: "",
  is_kids: false,
  maturity_rating_id: "",
  autoplay_next: true,
  autoplay_previews: true,
};

/** Add a profile, or edit one with its maturity, autoplay, PIN and delete. */
export function ProfileFormModal({ open, onOpenChange, profile }) {
  const isNew = !profile?.id;
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const ratings = useMaturityRatings();
  const allowedRatings = (ratings.data?.items ?? []).filter(
    (rating) => !form.is_kids || Number(rating.min_age ?? 0) <= KIDS_MAX_AGE,
  );

  const save = useServiceMutation(isNew ? profileService.create : profileService.update, {
    successMessageKey: isNew ? "profiles.created" : "profiles.updated",
    invalidateKeys: [MY_PROFILES_KEY],
  });
  const remove = useServiceMutation(profileService.remove, {
    successMessageKey: "profiles.deleted",
    invalidateKeys: [MY_PROFILES_KEY],
  });

  useEffect(() => {
    if (!open) return;
    setError("");
    setConfirmDelete(false);
    setForm(
      profile?.id
        ? {
            name: profile.name ?? "",
            avatar_id: profile.avatar?.id ?? profile.avatar_id ?? "",
            avatar_url: profile.avatar?.image_url ?? profile.avatar_url ?? "",
            is_kids: Boolean(profile.is_kids),
            maturity_rating_id: profile.maturity_rating?.id ?? profile.maturity_rating_id ?? "",
            autoplay_next: profile.autoplay_next !== false,
            autoplay_previews: profile.autoplay_previews !== false,
          }
        : EMPTY,
    );
  }, [open, profile]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  function setKids(next) {
    update({
      is_kids: next,
      avatar_id: next ? "" : form.avatar_id,
      maturity_rating_id: next
        ? allowedRatings[0]?.id ?? ""
        : ratings.data?.items?.at(-1)?.id ?? form.maturity_rating_id,
    });
  }

  async function handleSave() {
    if (!form.name.trim()) return setError(t("profiles.name_required"));
    if (!form.avatar_id && !form.avatar_url) return setError(t("profiles.avatar_required"));
    setError("");
    const payload = {
      name: form.name.trim(),
      avatar_id: form.avatar_id,
      avatar_url: form.avatar_url || undefined,
      is_kids: form.is_kids,
      maturity_rating_id: form.maturity_rating_id,
      autoplay_next: form.autoplay_next,
      autoplay_previews: form.autoplay_previews,
    };
    await save.mutateAsync(isNew ? payload : { id: profile.id, ...payload });
    onOpenChange(false);
  }

  async function handleDelete() {
    await remove.mutateAsync(profile.id);
    onOpenChange(false);
  }

  return (
    <>
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title={isNew ? t("profiles.add_title") : t("profiles.edit_title", { name: profile?.name ?? "" })}
        description={isNew ? t("profiles.add_help") : profile?.is_primary ? t("profiles.primary_help") : undefined}
        size="lg"
        footer={
          <>
            {!isNew && !profile?.is_primary ? (
              <Button
                variant="ghost"
                size="sm"
                className="me-auto text-danger"
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {t("profiles.delete_profile")}
              </Button>
            ) : null}
            <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={save.isPending} onClick={handleSave}>
              {t("profiles.save_profile")}
            </Button>
          </>
        }
      >
        <div className="max-h-[70vh] space-y-5 overflow-y-auto py-2 pe-1">
          <div className="space-y-1.5">
            <span className={LABEL}>{t("profiles.name_label")}</span>
            <Input
              value={form.name}
              maxLength={30}
              placeholder={t("profiles.name_placeholder")}
              onChange={(event) => update({ name: event.target.value })}
            />
          </div>

          <div className="space-y-2">
            <span className={LABEL}>{t("profiles.avatar_label")}</span>
            <div className="flex items-center gap-4 pb-2">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-card border border-line bg-surface">
                <AvatarArt url={form.avatar_url} name={form.name || "P"} className="text-xl" />
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-surface-elevated px-4 py-2 text-xs font-medium text-ink transition hover:border-brand/60 hover:text-brand">
                <Camera className="h-4 w-4" />
                <span>{uploadingPhoto ? "Uploading..." : "Upload Photo"}</span>
                <input type="file" accept="image/*" className="hidden" disabled={uploadingPhoto} onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; setUploadingPhoto(true); setError(""); try { const res = await profileService.uploadAvatar(file); if (res?.file_url) update({ avatar_url: res.file_url }); } catch (err) { setError(err?.message || "Photo upload failed"); } finally { setUploadingPhoto(false); } }} />
              </label>
            </div>
            <AvatarPicker
              value={form.avatar_id}
              onChange={(avatarId, imageUrl) => update({ avatar_id: avatarId, avatar_url: imageUrl || form.avatar_url })}
              kidsOnly={form.is_kids}
            />
          </div>

          <Switch
            checked={form.is_kids}
            disabled={Boolean(profile?.is_kids)}
            onCheckedChange={setKids}
            label={t("profiles.kids_label")}
          />
          {form.is_kids ? <p className="text-[13px] text-ink-muted">{t("profiles.kids_help")}</p> : null}

          <div className="space-y-1.5">
            <span className={LABEL}>{t("profiles.maturity_label")}</span>
            <Select
              value={form.maturity_rating_id || undefined}
              onValueChange={(value) => update({ maturity_rating_id: value })}
              placeholder={t("profiles.maturity_placeholder")}
              options={allowedRatings.map((rating) => ({
                value: rating.id,
                label: `${rating.code}${rating.description ? ` — ${rating.description}` : ""}`,
              }))}
            />
            {form.is_kids ? (
              <p className="text-[13px] text-ink-muted">{t("profiles.maturity_kids_hint")}</p>
            ) : null}
          </div>

          {!isNew ? (
            <div className="space-y-3 rounded-field border border-line p-4">
              <h3 className="font-display text-[15px] font-semibold text-ink">
                {t("profiles.playback")}
              </h3>
              <Switch
                checked={form.autoplay_next}
                onCheckedChange={(checked) => update({ autoplay_next: checked })}
                label={t("profiles.autoplay_next")}
              />
              <Switch
                checked={form.autoplay_previews}
                onCheckedChange={(checked) => update({ autoplay_previews: checked })}
                label={t("profiles.autoplay_previews")}
              />
            </div>
          ) : null}

          {!isNew ? <PinEditor profile={profile} /> : null}

          {error ? (
            <p role="alert" className="text-[13px] text-danger">
              {error}
            </p>
          ) : null}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("profiles.delete_title", { name: profile?.name ?? "" })}
        description={t("profiles.delete_message")}
        confirmLabel={t("profiles.delete_profile")}
        onConfirm={handleDelete}
      />
    </>
  );
}

export default ProfileFormModal;