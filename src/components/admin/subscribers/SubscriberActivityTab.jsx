import { useState } from "react";
import { Button } from "@/components/ui/DsButton";
import { Textarea } from "@/components/ui/DsFields";
import { formatLocal } from "@/domain/dates";
import { t } from "@/i18n";

const day = (value) => (value ? formatLocal(value, { dateStyle: "medium", timeStyle: "short" }) : "—");

/** What the account's profiles have watched. */
export function ActivityPanel({ activity }) {
  return (
    <div className="space-y-4">
      <dl className="grid gap-3 sm:grid-cols-3">
        <div>
          <dt className="text-ink-muted">{t("subscribers.detail.titles_30d")}</dt>
          <dd className="font-display text-d4 text-ink">{activity.titles_30d}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("subscribers.detail.watch_hours_total")}</dt>
          <dd className="font-display text-d4 text-ink">{activity.watch_hours} h</dd>
        </div>
        <div>
          <dt className="text-ink-muted">{t("subscribers.detail.last_watched")}</dt>
          <dd className="text-ink">{day(activity.last_watched_at)}</dd>
        </div>
      </dl>
      {activity.titles?.length ? (
        <ul className="divide-y divide-line/60">
          {activity.titles.map((row) => (
            <li key={row.title_id} className="flex items-center justify-between gap-3 py-2">
              <span className="text-ink">{row.name}</span>
              <span className="text-[12px] text-ink-muted">
                {row.minutes} min · {day(row.last_watched_at)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-muted">{t("subscribers.detail.no_activity")}</p>
      )}
    </div>
  );
}

/** Internal notes with an add form. */
export function NotesPanel({ notes = [], onAdd, busy, canEdit }) {
  const [body, setBody] = useState("");

  return (
    <div className="space-y-4">
      {canEdit ? (
        <div>
          <Textarea
            rows={3}
            value={body}
            maxLength={2000}
            placeholder={t("subscribers.detail.note_placeholder")}
            onChange={(event) => setBody(event.target.value)}
          />
          <Button
            size="sm"
            className="mt-2"
            loading={busy}
            disabled={body.trim().length < 2}
            onClick={async () => {
              await onAdd(body.trim());
              setBody("");
            }}
          >
            {t("subscribers.detail.add_note")}
          </Button>
        </div>
      ) : null}

      {notes.length ? (
        <ul className="divide-y divide-line/60">
          {notes.map((row) => (
            <li key={row.id} className="py-2.5">
              <p className="whitespace-pre-line text-ink">{row.body}</p>
              <p className="mt-1 text-[12px] text-ink-muted">
                {row.author_name || t("subscribers.detail.unknown_staff")} · {day(row.created_date)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-ink-muted">{t("subscribers.detail.no_notes")}</p>
      )}
    </div>
  );
}

export default ActivityPanel;