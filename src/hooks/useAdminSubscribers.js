import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { subscriberAdminService } from "@/services/subscriberAdminService";

const SUBSCRIBERS_KEY = ["admin", "subscribers"];

export function useAdminSubscribers(filters = {}) {
  return useQuery({
    queryKey: [...SUBSCRIBERS_KEY, filters],
    queryFn: () => subscriberAdminService.list(filters),
  });
}

export function useAdminSubscriber(accountId) {
  return useQuery({
    queryKey: [...SUBSCRIBERS_KEY, "detail", accountId],
    queryFn: () => subscriberAdminService.get({ account_id: accountId }),
    enabled: Boolean(accountId),
  });
}

export function useSubscriberReveal(accountId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reason) => subscriberAdminService.get({ account_id: accountId, reveal: true, reason }),
    onSuccess: (data) => {
      queryClient.setQueryData([...SUBSCRIBERS_KEY, "detail", accountId], data);
    },
  });
}

export function useSubscriberAction(accountId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => subscriberAdminService.act({ account_id: accountId, ...payload }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SUBSCRIBERS_KEY });
    },
  });
}

export function useAddAccountNote(accountId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body) => subscriberAdminService.addNote({ account_id: accountId, body }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [...SUBSCRIBERS_KEY, "detail", accountId] });
    },
  });
}