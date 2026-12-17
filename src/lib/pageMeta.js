import { brand } from "@/config/brand";

/** Builds the per-route head() payload: "<page> · <app name>". */
export function pageMeta(title, description) {
  const suffix = ` · ${brand.app_name}`;
  const fullTitle = title && title.endsWith(suffix) ? title : `${title}${suffix}`;
  return {
    meta: [
      { title: fullTitle },
      ...(description ? [{ name: "description", content: description }] : []),
    ],
  };
}

export default pageMeta;
