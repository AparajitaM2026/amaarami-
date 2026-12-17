import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { t } from "@/i18n";

/** "2026-12-17" → "17 Dec" */
const shortDay = (day) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

const AXIS = { stroke: "var(--color-text-subtle)", fontSize: 12 };
const TOOLTIP = {
  contentStyle: {
    background: "var(--color-elevated)",
    border: "1px solid var(--color-border)",
    borderRadius: 8,
    fontSize: 12,
    color: "var(--color-text)",
  },
};

/** A titled panel around one chart, with its own empty and skeleton state. */
export function ChartCard({ title, subtitle, children, height = 240, action }) {
  return (
    <section className="rounded-card border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[16px] font-semibold text-ink">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-[12px] text-ink-muted">{subtitle}</p> : null}
        </div>
        {action}
      </div>
      <div className="mt-4" style={{ height }}>
        {children}
      </div>
    </section>
  );
}

function emptyBlock() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-ink-muted">
      {t("dashboard.no_data")}
    </div>
  );
}

/** One value over time. */
export function TrendChart({ data = [] }) {
  if (!data.length) return emptyBlock();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="day" tickFormatter={shortDay} tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={48} />
        <Tooltip {...TOOLTIP} />
        <Line type="monotone" dataKey="value" stroke="var(--color-accent)" strokeWidth={2} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** New against churned, per day. */
export function GrowthBars({ data = [] }) {
  if (!data.some((row) => row.added || row.churned)) return emptyBlock();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: -12 }}>
        <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="day" tickFormatter={shortDay} tick={AXIS} tickLine={false} axisLine={false} />
        <YAxis allowDecimals={false} tick={AXIS} tickLine={false} axisLine={false} width={48} />
        <Tooltip {...TOOLTIP} />
        <Bar dataKey="added" name={t("dashboard.series.new")} fill="var(--color-success)" radius={[3, 3, 0, 0]} />
        <Bar dataKey="churned" name={t("dashboard.series.churned")} fill="var(--color-danger)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Ranked values as horizontal bars — top titles, revenue by market. */
export function RankedBars({
  data = [],
  labelKey = "label",
  valueKey = "value",
  currency = "",
  integer = false,
  unit = "",
}) {
  if (!data.length) return emptyBlock();
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, bottom: 0, left: 8 }}>
        <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" horizontal={false} />
        <XAxis
          type="number"
          tick={AXIS}
          tickLine={false}
          axisLine={false}
          allowDecimals={!integer}
          domain={integer ? [0, (max) => Math.max(1, Math.ceil(Number(max) || 0))] : undefined}
        />
        <YAxis
          type="category"
          dataKey={labelKey}
          tick={AXIS}
          tickLine={false}
          axisLine={false}
          width={130}
        />
        <Tooltip
          {...TOOLTIP}
          formatter={(value, name, item) =>
            unit
              ? [`${value} ${unit}`, item?.payload?.[labelKey] ?? name]
              : [`${value}${currency ? ` ${currency}` : ""}`, ""]
          }
        />
        <Bar dataKey={valueKey} fill="var(--color-info)" radius={[0, 3, 3, 0]}>
          {data.map((row, index) => (
            <Cell key={row[labelKey] ?? index} fill="var(--color-info)" />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export default ChartCard;