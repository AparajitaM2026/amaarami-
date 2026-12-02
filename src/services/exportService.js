import { adapter } from "@/api/adapter";

/**
 * CSV exports. The backend builds the file and hands it back; the browser saves
 * it as a Blob, so no public file is ever stored.
 */
export const exportService = {
  list({ page = 1, page_size = 25 } = {}) {
    return adapter.functions.invoke("exports_list", { page, page_size });
  },

  create({ entity_name, filters = {} }) {
    return adapter.functions.invoke("export_create", { entity_name, filters });
  },

  /** Downloads the CSV the backend built. */
  download({ filename, csv }) {
    const blob = new Blob(["\uFEFF" + String(csv ?? "")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || "export.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  /** A CSV of rows already on screen (a report table); no personal data. */
  downloadRows({ filename, columns, rows }) {
    const cell = (value) => {
      const text = value === null || value === undefined ? "" : String(value);
      return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const csv = [
      columns.map((column) => cell(column.header)).join(","),
      ...(rows ?? []).map((row) => columns.map((column) => cell(row[column.key])).join(",")),
    ].join("\n");
    exportService.download({ filename, csv });
  },
};

export default exportService;