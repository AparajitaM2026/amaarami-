import { brand } from "@/config/brand";

/** Builds the per-route head() payload: "<page> · <app name>". */
export function pageMeta(title, description) {
  return {
    meta: [
      { title: `${title} · ${brand.app_name}` },
      ...(description ? [{ name: "description", content: description }] : []),
    ],
  };
}

export default pageMeta;