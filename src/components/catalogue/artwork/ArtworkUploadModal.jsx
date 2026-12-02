import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import { Modal } from "@/components/ui/DsModal";
import { Button } from "@/components/ui/DsButton";
import { Checkbox, Input } from "@/components/ui/DsFields";
import { useToast } from "@/components/ui/use-toast";
import { artworkService } from "@/services/artworkService";
import {
  ARTWORK_ACCEPT,
  ARTWORK_MAX_MB,
  artworkFileError,
  artworkSizeError,
  artworkSlot,
} from "@/domain/artwork";
import { readImageDimensions } from "@/domain/images";
import { t } from "@/i18n";

/** Uploads one image into one slot; the size is checked before anything is sent. */
export function ArtworkUploadModal({ open, onOpenChange, ownerType, ownerId, artworkType }) {
  const slot = artworkSlot(artworkType);
  const [file, setFile] = useState(null);
  const [dims, setDims] = useState(null);
  const [language, setLanguage] = useState("");
  const [makePrimary, setMakePrimary] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  useEffect(() => {
    if (!open) return;
    setFile(null);
    setDims(null);
    setLanguage("");
    setMakePrimary(false);
    setError(null);
    setBusy(false);
  }, [open, artworkType]);

  const pick = async (event) => {
    const chosen = event.target.files?.[0] ?? null;
    setFile(chosen);
    setDims(null);
    setError(null);
    if (!chosen) return;
    // The MIME type decides, never the file name.
    const fileProblem = artworkFileError(chosen);
    if (fileProblem) {
      setError(t(fileProblem.key, fileProblem.params));
      return;
    }
    let measured;
    try {
      measured = await readImageDimensions(chosen);
    } catch (caught) {
      setError(caught?.message || t("catalogue.artwork.only_images"));
      return;
    }
    setDims(measured);
    const problem = artworkSizeError({ artwork_type: artworkType, ...measured });
    if (problem) setError(t(problem.key, problem.params));
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await artworkService.upload({
        owner_type: ownerType,
        owner_id: ownerId,
        artwork_type: artworkType,
        language_code: language.trim(),
        is_primary: makePrimary,
        file,
      });
      await queryClient.invalidateQueries({ queryKey: ["catalogue", "artwork", ownerType, ownerId] });
      toast({ title: t("catalogue.artwork.uploaded") });
      onOpenChange(false);
    } catch (caught) {
      setError(caught?.message || t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t(slot?.labelKey ?? "catalogue.artwork.title")}
      description={slot ? `${slot.ratioLabel ? `${slot.ratioLabel} · ` : ""}${slot.minWidth}${
        slot.minHeight ? ` × ${slot.minHeight}` : "+"
      } px` : undefined}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button loading={busy} disabled={!file || Boolean(error)} onClick={submit}>
            {t("catalogue.artwork.upload")}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.artwork.pick_file")}</span>
          <input
            type="file"
            accept={ARTWORK_ACCEPT.join(",")}
            onChange={pick}
            className="block w-full cursor-pointer rounded-field border border-line bg-surface px-3 py-2.5 text-[13px] text-ink file:me-3 file:rounded-field file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-[13px] file:text-ink"
          />
          <span className="block text-[12px] text-ink-subtle">{t("catalogue.artwork.only_images")}</span>
        </label>

        <label className="block space-y-1.5">
          <span className="text-[13px] text-ink-muted">{t("catalogue.artwork.language")}</span>
          <Input
            value={language}
            maxLength={8}
            placeholder={t("catalogue.artwork.language_all")}
            onChange={(event) => setLanguage(event.target.value)}
          />
        </label>

        <Checkbox
          label={t("catalogue.artwork.make_primary")}
          checked={makePrimary}
          onCheckedChange={(value) => setMakePrimary(Boolean(value))}
        />

        {dims && !error ? (
          <p className="flex items-center gap-1.5 text-[12px] text-success">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {t("catalogue.artwork.dimensions", { width: dims.width, height: dims.height })}
          </p>
        ) : null}
        {error ? (
          <p className="flex items-start gap-1.5 text-[12px] text-danger">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export default ArtworkUploadModal;