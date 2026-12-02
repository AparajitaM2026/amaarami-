import { useEffect, useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Modal } from "@/components/ui/DsModal";
import { Input, Switch } from "@/components/ui/DsFields";
import { Image } from "@/components/ui/image";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { ADMIN_AVATARS_KEY } from "@/hooks/useAdminAvatars";
import { avatarService } from "@/services/avatarService";
import { storageService } from "@/services/storageService";
import { t } from "@/i18n";

const LABEL = "text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted";
const EMPTY = { name: "", image_url: "", image_key: "", is_kids_safe: false, is_active: true, sort_order: 0 };

/** Create or edit an avatar. The image is uploaded before the record is saved. */
export function AvatarFormModal({ avatar, open, onOpenChange }) {
  const isNew = !avatar?.id;
  const [form, setForm] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const save = useServiceMutation(avatarService.upsert, {
    successMessageKey: "admin.profiles_devices_page.avatar_saved",
    invalidateKeys: [ADMIN_AVATARS_KEY, ["avatars", "all"], ["avatars", "kids"]],
  });

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(
      avatar?.id
        ? {
            name: avatar.name ?? "",
            image_url: avatar.image_url ?? "",
            image_key: avatar.image_key ?? "",
            is_kids_safe: avatar.is_kids_safe === true,
            is_active: avatar.is_active !== false,
            sort_order: avatar.sort_order ?? 0,
          }
        : EMPTY,
    );
  }, [open, avatar]);

  const update = (patch) => setForm((current) => ({ ...current, ...patch }));

  async function upload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const { file_key, file_url } = await storageService.upload(file, { purpose: "avatar" });
      update({ image_key: file_key, image_url: file_url });
    } catch (uploadError) {
      setError(uploadError?.message || t("errors.generic"));
    } finally {
      setUploading(false);
    }
  }

  async function handleSave() {
    if (!form.name.trim()) return setError(t("admin.profiles_devices_page.avatar_name_required"));
    if (isNew && !form.image_url) return setError(t("admin.profiles_devices_page.avatar_image_required"));
    setError("");
    await save.mutateAsync({ ...form, id: avatar?.id });
    onOpenChange(false);
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={isNew ? t("admin.profiles_devices_page.avatar_new") : t("admin.profiles_devices_page.avatar_edit")}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button size="sm" loading={save.isPending} onClick={handleSave}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-4 py-2">
        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.profiles_devices_page.name")}</span>
          <Input
            value={form.name}
            maxLength={60}
            onChange={(event) => update({ name: event.target.value })}
          />
        </div>

        <div className="flex items-center gap-4">
          <div className="h-20 w-20 overflow-hidden rounded-card border border-line bg-surface">
            {form.image_url ? (
              <Image src={form.image_url} alt="" className="h-full w-full" fittingType="fill" />
            ) : null}
          </div>
          <label className="inline-flex h-9 cursor-pointer items-center rounded-field border border-line px-3 text-sm text-ink hover:border-white/30">
            {t("admin.profiles_devices_page.upload_image")}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              disabled={uploading}
              onChange={upload}
            />
          </label>
        </div>

        <div className="space-y-1.5">
          <span className={LABEL}>{t("admin.profiles_devices_page.sort_order")}</span>
          <Input
            type="number"
            value={form.sort_order}
            onChange={(event) => update({ sort_order: Number(event.target.value) })}
          />
        </div>

        <Switch
          checked={form.is_kids_safe}
          onCheckedChange={(checked) => update({ is_kids_safe: checked })}
          label={t("admin.profiles_devices_page.kids_safe")}
        />
        <Switch
          checked={form.is_active}
          onCheckedChange={(checked) => update({ is_active: checked })}
          label={t("admin.profiles_devices_page.is_active")}
        />

        {error ? (
          <p role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export default AvatarFormModal;