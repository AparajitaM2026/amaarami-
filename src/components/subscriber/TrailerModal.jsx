import { Modal } from "@/components/ui/DsModal";
import { t } from "@/i18n";

/** The trailer player: a plain HTML5 video over the page. */
export function TrailerModal({ open, onOpenChange, url, title }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title || t("discovery.trailer")} size="xl">
      {url ? (
        <video
          key={url}
          src={url}
          controls
          autoPlay
          playsInline
          className="aspect-video w-full rounded-field bg-black"
        />
      ) : null}
    </Modal>
  );
}

export default TrailerModal;