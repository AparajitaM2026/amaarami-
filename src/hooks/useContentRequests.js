import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { contentRequestService } from "@/services/contentRequestService";

const KEY = ["content-requests"];

export function useMyRequests() {
  return useQuery({ queryKey: [...KEY, "mine"], queryFn: () => contentRequestService.mine() });
}

export function useRequestTitle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => contentRequestService.create(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [...KEY, "mine"] });
    },
  });
}

export function useAdminContentRequests(filters = {}) {
  return useQuery({
    queryKey: [...KEY, "admin", filters],
    queryFn: () => contentRequestService.adminList(filters),
    placeholderData: (previous) => previous,
  });
}

export function useContentRequestUpdate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => contentRequestService.adminUpdate(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [...KEY, "admin"] });
    },
  });
}

export default useMyRequests;