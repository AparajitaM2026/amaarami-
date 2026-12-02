import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { useGenerateDrafts } from "@/hooks/useTranslations";
import { t } from "@/i18n";

const BATCH = 100;

function chunk(list, size) {
  const output = [];
  for (let index = 0; index < list.length; index += size) output.push(list.slice(index, index + size));
  return output;
}

/**
 * "Generate draft translations": the missing keys of one language, sent to the
 * backend one batch of 100 at a time. A batch that fails is listed and can be
 * retried on its own; everything that succeeded is already saved.
 */
export function GenerateDraftsPanel({ language, languageLabel, entries, brandName, onDone }) {
  const generate = useGenerateDrafts();
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState([]);
  const [error, setError] = useState("");

  const run = async (queue) => {
    setRunning(true);
    setError("");
    setTotal(queue.length);
    setDone(0);
    setFailed([]);
    const failures = [];
    try {
      for (const batch of chunk(queue, BATCH)) {
        const result = await generate.mutateAsync({
          language,
          entries: batch,
          brand_name: brandName,
        });
        failures.push(...(result?.failed ?? []));
        setDone((value) => value + batch.length);
      }
    } catch (runError) {
      setError(runError?.message ?? t("adminI18n.generate.failed"));
    } finally {
      setRunning(false);
      setFailed(failures);
      onDone?.();
    }
  };

  const retry = () => {
    const keys = new Set(failed.map((row) => row.key));
    run(entries.filter((row) => keys.has(row.key)));
  };

  const progress = total ? Math.round((done / total) * 100) : 0;

  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{t("adminI18n.generate.title")}</p>
          <p className="mt-1 text-[12px] text-ink-muted">
            {t("adminI18n.generate.body", { language: languageLabel, count: entries.length })}
          </p>
        </div>
        <Button
          size="sm"
          loading={running}
          disabled={!entries.length || running}
          onClick={() => run(entries)}
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          {t("adminI18n.generate.action")}
        </Button>
      </div>

      {running || done ? (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-brand transition-[width] duration-250" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1.5 text-[12px] text-ink-muted">
            {t("adminI18n.generate.progress", { done, total })}
          </p>
        </div>
      ) : null}

      {error ? <p className="mt-2 text-[12px] text-danger">{error}</p> : null}

      {failed.length ? (
        <div className="mt-3 rounded-field border border-danger/30 bg-danger/10 p-3">
          <p className="text-[12px] font-medium text-danger">
            {t("adminI18n.generate.failed_count", { count: failed.length })}
          </p>
          <ul className="mt-1.5 space-y-0.5">
            {failed.slice(0, 5).map((row) => (
              <li key={row.key} className="text-[12px] text-ink-muted" dir="ltr">
                <code>{row.key}</code> — {row.reason}
              </li>
            ))}
          </ul>
          <Button size="sm" variant="secondary" className="mt-2" disabled={running} onClick={retry}>
            {t("adminI18n.generate.retry")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default GenerateDraftsPanel;