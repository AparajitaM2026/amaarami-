import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Drawer } from "@/components/ui/DsDrawer";
import { Modal } from "@/components/ui/DsModal";
import { Tabs, TabPanel } from "@/components/ui/DsTabs";
import { Tooltip } from "@/components/ui/DsTooltip";
import { toast } from "@/components/ui/ToastProvider";
import { t } from "@/i18n";

export function OverlaysShowcase() {
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.overlays")}</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            {t("ds.open_modal")}
          </Button>
          <Button variant="secondary" onClick={() => setDrawerOpen(true)}>
            {t("ds.open_drawer")}
          </Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            {t("ds.confirm_delete")}
          </Button>
          <Tooltip content={t("ds.tooltip_body")}>
            <Button variant="ghost">{t("ds.tooltip_label")}</Button>
          </Tooltip>
          <Button
            variant="secondary"
            onClick={() =>
              toast({ title: t("ds.toast_title"), description: t("ds.toast_message") })
            }
          >
            {t("ds.show_toast")}
          </Button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-[20px] font-semibold text-ink">{t("ds.navigation")}</h2>
        <Tabs
          defaultValue="overview"
          items={[
            { value: "overview", label: t("ds.tab_overview") },
            { value: "details", label: t("ds.tab_details") },
          ]}
        >
          <TabPanel value="overview">{t("ds.sample_synopsis")}</TabPanel>
          <TabPanel value="details">{t("ds.sample_synopsis")}</TabPanel>
        </Tabs>
      </section>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={t("ds.open_modal")}
        description={t("ds.sample_synopsis")}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" onClick={() => setModalOpen(false)}>
              {t("common.confirm")}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">{t("ds.sample_synopsis")}</p>
      </Modal>

      <Drawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={t("ds.open_drawer")}
        description={t("ds.sample_synopsis")}
      >
        <p className="text-sm text-ink-muted">{t("ds.sample_synopsis")}</p>
      </Drawer>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t("ds.confirm_delete")}
        description={t("ds.confirm_message")}
        confirmLabel={t("ds.delete")}
        onConfirm={() => undefined}
      />
    </div>
  );
}

export default OverlaysShowcase;