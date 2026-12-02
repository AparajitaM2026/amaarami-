import { adapter } from "@/api/adapter";

/** The homepage builder and banner back office. */
const call = (functionName, payload = {}) => adapter.functions.invoke(functionName, payload);

export const homepageAdminService = {
  listRows: () => call("homepageRows_list"),
  upsertRow: (input) => call("homepageRow_upsert", input),
  reorderRows: (ids) => call("homepageRows_reorder", { ids }),
  deleteRow: (id) => call("homepageRow_delete", { id }),
  setRowItems: ({ row_id, title_ids }) => call("homepageRow_setItems", { row_id, title_ids }),

  listBanners: () => call("banners_list"),
  upsertBanner: (input) => call("banner_upsert", input),
  reorderBanners: (ids) => call("banners_reorder", { ids }),
  deleteBanner: (id) => call("banner_delete", { id }),

  preview: ({ country, profile_type, plan_tier }) =>
    call("homepage_preview", { country, profile_type, plan_tier }),
};

export default homepageAdminService;