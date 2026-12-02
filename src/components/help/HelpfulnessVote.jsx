import { useEffect, useState } from "react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { useHelpVote } from "@/hooks/useHelp";
import { t } from "@/i18n";

const keyFor = (slug) => `cv:help-vote:${slug}`;

/** "Was this helpful?" — one vote per article in this browser. */
export function HelpfulnessVote({ slug }) {
  const mutation = useHelpVote(slug);
  const [voted, setVoted] = useState("");

  // Read the browser's stored vote after mount: the server has no such state.
  useEffect(() => {
    try {
      setVoted(window.localStorage.getItem(keyFor(slug)) ?? "");
    } catch {
      setVoted("");
    }
  }, [slug]);

  const cast = async (value) => {
    await mutation.mutateAsync(value);
    try {
      window.localStorage.setItem(keyFor(slug), value);
    } catch {
      /* storage is optional */
    }
    setVoted(value);
  };

  return (
    <div className="mt-8 rounded-card border border-line bg-surface p-4">
      {voted ? (
        <p className="text-sm text-ink">{t("help.vote.thanks")}</p>
      ) : (
        <>
          <p className="text-sm font-medium text-ink">{t("help.vote.question")}</p>
          <div className="mt-3 flex gap-2">
            <Button variant="secondary" size="sm" loading={mutation.isPending} onClick={() => cast("yes")}>
              <ThumbsUp className="h-4 w-4" aria-hidden="true" /> {t("help.vote.yes")}
            </Button>
            <Button variant="secondary" size="sm" loading={mutation.isPending} onClick={() => cast("no")}>
              <ThumbsDown className="h-4 w-4" aria-hidden="true" /> {t("help.vote.no")}
            </Button>
          </div>
        </>
      )}
      {mutation.isError ? <p className="mt-2 text-sm text-danger">{mutation.error?.message}</p> : null}
    </div>
  );
}

export default HelpfulnessVote;