import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { liveAdminService } from "@/services/liveAdminService";

const KEY = "live-admin";

export function useLiveOptions() {
  return useQuery({
    queryKey: [KEY, "options"],
    queryFn: () => liveAdminService.options(),
    staleTime: 60000,
  });
}

export function useLiveChannels(filters = {}) {
  return useQuery({
    queryKey: [KEY, "list", filters],
    queryFn: () => liveAdminService.list(filters),
  });
}

export function useLiveChannel(channelId) {
  const id = channelId && channelId !== "new" ? channelId : "";
  return useQuery({
    queryKey: [KEY, "channel", id],
    queryFn: () => liveAdminService.get(id),
    enabled: Boolean(id),
  });
}

/** Every mutation refreshes the list, and the channel. */
export function useLiveMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: [KEY] });

  const save = useMutation({
    mutationFn: (input) => liveAdminService.upsert(input),
    onSuccess: invalidate,
  });
  const activate = useMutation({
    mutationFn: (channelId) => liveAdminService.activate(channelId),
    onSuccess: invalidate,
  });
  const suspend = useMutation({
    mutationFn: ({ channelId, reason }) => liveAdminService.suspend(channelId, reason),
    onSuccess: invalidate,
  });
  const testStream = useMutation({ mutationFn: (url) => liveAdminService.testStream(url) });

  return { save, activate, suspend, testStream };
}

export default useLiveMutations;