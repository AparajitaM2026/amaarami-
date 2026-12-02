import { adapter } from "@/api/adapter";

/**
 * Admin analytics: the dashboard, the snapshot job, the reports and the cohorts.
 * Components never reach the adapter's entity calls.
 */
export const analyticsService = {
  /** → { range, kpis, series, revenue_by_market, top_titles, alerts } */
  dashboard({ days = 30, market_code = "", include_simulated = false } = {}) {
    return adapter.functions.invoke("dashboard_summary", { days, market_code, include_simulated });
  },

  /** Rebuilds DailyMetricSnapshot + TitleDailyStat for the last `days` days. */
  rebuildSnapshots(days = 30) {
    return adapter.functions.invoke("analytics_buildDailySnapshot", { days });
  },

  report({ report, days = 30, market_code = "", include_simulated = false }) {
    return adapter.functions.invoke("reports_run", { report, days, market_code, include_simulated });
  },

  cohorts(months = 6) {
    return adapter.functions.invoke("analytics_cohorts", { months });
  },
};

export default analyticsService;