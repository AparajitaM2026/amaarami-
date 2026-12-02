import { useEffect, useState } from "react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Input, Select } from "@/components/ui/DsFields";
import { useServiceMutation } from "@/hooks/useServiceMutation";
import { videoService } from "@/services/videoService";
import { playbackRefErrorKey } from "@/domain/video";
import { t } from "@/i18n";

const ROLES = [
  { value: "main", label: t("catalogue.video.role_main") },
  { value: "trailer", label: t("catalogue.video.role_trailer") },
  { value: "extra", label: t("catalogue.video.role_extra") },
];

/** Adds a simulated asset: the stream URL is stored as the playback reference. */
export function AddVideoAssetModal({ open, onOpenChange, ownerType, ownerId, defaultRole = "main" }) {
  const [role, setRole] = useState(defaultRole);
  const [url, setUrl] = useState("");

  const save = useServiceMutation(videoService.create, {
    successMessageKey: "catalogue.video.created",
    invalidateKeys: [["catalogue", "video-assets"]],
  });

  useEffect(() => {
    if (!open) return;
    setRole(defaultRole);
    setUrl("");
  }, [open, defaultRole]);

  const errorKey = url.trim() ? playbackRefErrorKey(url) : null;

  const submit = async () => {
    await save.mutateAsync({
      owner_type: ownerType,
      owner_id: ownerId,
      asset_role: role,
      playback_ref: url.trim(),
    });
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(role === "main" ? "catalogue.video.add" : "catalogue.video.add_other")}
      description={t("catalogue.video.stream_help")}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            loading={save.isPending}
            disabled={!url.trim() || Boolean(errorKey) || !/^https?:\/\//.test(url.trim())}
            onClick={submit}
          >
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.video.stream_url")}</span>
          <Input
            value={url}
            placeholder="https://example.com/stream/master.m3u8"
            onChange={(event) => setUrl(event.target.value)}
          />
          {errorKey ? <span className="block text-[12px] text-danger">{t(errorKey)}</span> : null}
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.video.role")}</span>
          <Select value={role} onValueChange={setRole} options={ROLES} />
        </label>
      </div>
    </Modal>
  );
}

export default AddVideoAssetModal;