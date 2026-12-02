import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ACCESS_KEY, useAccess } from "@/hooks/useAccess";
import { useEnvironment } from "@/hooks/useEnvironment";
import { accessService } from "@/services/accessService";
import { useToast } from "@/components/ui/use-toast";
import { t } from "@/i18n";

/**
 * Super Admin role testing. The backend stores the chosen role on the user, so
 * permissions, masking and every audited action follow it; it is only offered
 * in a development build.
 */
export function useViewAs() {
  const access = useAccess();
  const { isProduction } = useEnvironment();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const mutation = useMutation({
    mutationFn: (roleId) => accessService.setViewAs(roleId ?? ""),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ACCESS_KEY });
      toast({
        title: t("admin.view_as.label"),
        description: data?.view_as_role
          ? t("admin.view_as.changed", { role: data.view_as_role })
          : t("admin.view_as.cleared"),
      });
    },
  });

  return {
    viewAs: access.viewAs,
    viewAsId: access.viewAsId,
    available: access.isSuperAdmin && !isProduction,
    setViewAs: mutation.mutateAsync,
    busy: mutation.isPending,
  };
}

export default useViewAs;