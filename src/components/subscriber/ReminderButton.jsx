import { Bell, BellRing } from "lucide-react";
import { Button } from "@/components/ui/DsButton";
import { useDiscoveryContext } from "@/hooks/useDiscoveryContext";
import { useReminders } from "@/hooks/useEngagement";
import { t } from "@/i18n";

/** "Remind me" on an upcoming title; a filled bell once the reminder is set. */
export function ReminderButton({ titleId, className, size = "sm" }) {
  const { profileId, country, ready } = useDiscoveryContext();
  const { isSet, mutation } = useReminders(ready ? profileId : "", country);
  const set = ready && isSet(titleId);

  return (
    <Button
      variant={set ? "primary" : "secondary"}
      size={size}
      className={className}
      loading={mutation.isPending}
      onClick={() => mutation.mutate(titleId)}
      aria-pressed={set}
    >
      {set ? (
        <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {set ? t("discovery.reminder_set") : t("discovery.remind_me")}
    </Button>
  );
}

export default ReminderButton;