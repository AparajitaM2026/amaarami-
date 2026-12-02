import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { t } from "@/i18n";

/**
 * The standard write hook: run a service method, toast the outcome, refresh the
 * affected queries.
 *
 * useServiceMutation(systemService.doThing, {
 *   successMessageKey: "billing.saved",
 *   invalidateKeys: [["billing", "invoices"]],
 * })
 */
export function useServiceMutation(mutationFn, { successMessageKey, invalidateKeys = [] } = {}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn,
    onSuccess: () => {
      if (successMessageKey) toast({ title: t(successMessageKey) });
      invalidateKeys.forEach((key) => {
        queryClient.invalidateQueries({ queryKey: Array.isArray(key) ? key : [key] });
      });
    },
    onError: (error) => {
      toast({
        variant: "destructive",
        title: t(`errors.${error?.code || "unknown"}`),
        description: error?.message || t("errors.generic"),
      });
    },
  });
}

export default useServiceMutation;