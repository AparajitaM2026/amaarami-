import { Checkbox } from "@/components/ui/DsFields";
import { ADMIN_NAV } from "@/config/adminNav";
import { PERMISSION_ACTION } from "@/domain/enums";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

const GROUPS = ADMIN_NAV.filter((section) => section.items.length > 0);

/**
 * The permission matrix: modules grouped as in the sidebar, one column per
 * action, select-all per row and per column.
 *
 * value: { module: [actions] }, onChange(nextValue)
 */
export function PermissionMatrix({ value = {}, onChange, readOnly = false }) {
  const isOn = (module, action) => (value[module] ?? []).includes(action);

  const setCell = (module, action, on) => {
    const next = { ...value };
    const current = new Set(next[module] ?? []);
    if (on) current.add(action);
    else current.delete(action);
    const ordered = PERMISSION_ACTION.filter((item) => current.has(item));
    if (ordered.length) next[module] = ordered;
    else delete next[module];
    onChange?.(next);
  };

  const setRow = (module, on) => {
    const next = { ...value };
    if (on) next[module] = [...PERMISSION_ACTION];
    else delete next[module];
    onChange?.(next);
  };

  const allModules = GROUPS.flatMap((section) => section.items.map((item) => item.key));

  const setColumn = (action, on) => {
    const next = { ...value };
    for (const module of allModules) {
      const current = new Set(next[module] ?? []);
      if (on) current.add(action);
      else current.delete(action);
      const ordered = PERMISSION_ACTION.filter((item) => current.has(item));
      if (ordered.length) next[module] = ordered;
      else delete next[module];
    }
    onChange?.(next);
  };

  const columnState = (action) => {
    const total = allModules.length;
    const on = allModules.filter((module) => isOn(module, action)).length;
    return { checked: total > 0 && on === total };
  };

  return (
    <div className="overflow-x-auto rounded-card border border-line">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-line bg-white/[0.02]">
            <th className="px-3 py-2 text-start text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted">
              {t("admin.roles_page.module")}
            </th>
            {PERMISSION_ACTION.map((action) => (
              <th key={action} className="px-2 py-2 text-center text-[12px] font-medium text-ink-muted">
                <span className="mb-1 block capitalize">{action}</span>
                {readOnly ? null : (
                  <Checkbox
                    checked={columnState(action).checked}
                    onCheckedChange={(checked) => setColumn(action, Boolean(checked))}
                    aria-label={`${t("admin.roles_page.select_all")} · ${action}`}
                    className="justify-center"
                  />
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((section) => (
            <tr key={section.group} className="bg-white/[0.015]">
              <td
                colSpan={PERMISSION_ACTION.length + 1}
                className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-subtle"
              >
                {t(section.labelKey)}
              </td>
            </tr>
          )).flatMap((headerRow, index) => [
            headerRow,
            ...GROUPS[index].items.map((item) => (
              <tr key={item.key} className="border-b border-line/50 last:border-0">
                <td className="px-3 py-2">
                  <div className="flex items-center gap-2">
                    {readOnly ? null : (
                      <Checkbox
                        checked={PERMISSION_ACTION.every((action) => isOn(item.key, action))}
                        onCheckedChange={(checked) => setRow(item.key, Boolean(checked))}
                        aria-label={`${t("admin.roles_page.select_all")} · ${t(item.labelKey)}`}
                      />
                    )}
                    <span className={cn("text-[13px]", readOnly ? "text-ink-muted" : "text-ink")}>
                      {t(item.labelKey)}
                    </span>
                  </div>
                </td>
                {PERMISSION_ACTION.map((action) => (
                  <td key={action} className="px-2 py-2 text-center">
                    {readOnly ? (
                      <span className={isOn(item.key, action) ? "text-success" : "text-ink-subtle"}>
                        {isOn(item.key, action) ? "✓" : "–"}
                      </span>
                    ) : (
                      <Checkbox
                        checked={isOn(item.key, action)}
                        onCheckedChange={(checked) => setCell(item.key, action, Boolean(checked))}
                        aria-label={`${t(item.labelKey)} · ${action}`}
                        className="justify-center"
                      />
                    )}
                  </td>
                ))}
              </tr>
            )),
          ])}
        </tbody>
      </table>
    </div>
  );
}

export default PermissionMatrix;