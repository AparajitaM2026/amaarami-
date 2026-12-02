import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { notificationAdminService } from "@/services/notificationAdminService";

const KEY = ["notification-admin"];

export function useTemplates() {
  return useQuery({ queryKey: [...KEY, "templates"], queryFn: () => notificationAdminService.templates() });
}

export function useTemplateMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: [...KEY, "templates"] });
  const save = useMutation({ mutationFn: (payload) => notificationAdminService.saveTemplate(payload), onSuccess: invalidate });
  const test = useMutation({ mutationFn: (id) => notificationAdminService.testTemplate(id) });
  const generateTranslation = useMutation({
    mutationFn: (payload) => notificationAdminService.generateTemplateTranslation(payload),
    onSuccess: invalidate,
  });
  return { save, test, generateTranslation };
}

export function useBroadcasts() {
  return useQuery({ queryKey: [...KEY, "broadcasts"], queryFn: () => notificationAdminService.broadcasts() });
}

export function useBroadcastMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: [...KEY, "broadcasts"] });
  return {
    save: useMutation({ mutationFn: (payload) => notificationAdminService.saveBroadcast(payload), onSuccess: invalidate }),
    preview: useMutation({ mutationFn: (payload) => notificationAdminService.preview(payload) }),
    send: useMutation({ mutationFn: (id) => notificationAdminService.sendBroadcast(id), onSuccess: invalidate }),
    test: useMutation({ mutationFn: (payload) => notificationAdminService.testBroadcast(payload) }),
    cancel: useMutation({ mutationFn: (id) => notificationAdminService.cancelBroadcast(id), onSuccess: invalidate }),
  };
}

export function useDeliveryLog() {
  return useQuery({ queryKey: [...KEY, "delivery"], queryFn: () => notificationAdminService.deliveryLog() });
}

/** The "Run daily jobs now" button: one manual pass of every nightly step. */
export function useRunDailyJobs() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationAdminService.runDailyJobs(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useNotificationPreferences() {
  return useQuery({ queryKey: [...KEY, "preferences"], queryFn: () => notificationAdminService.preferences() });
}

export function useSavePreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (preferences) => notificationAdminService.savePreferences(preferences),
    onSuccess: (data) => {
      queryClient.setQueryData([...KEY, "preferences"], data);
    },
  });
}

export default useTemplates;