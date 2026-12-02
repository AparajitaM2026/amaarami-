import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/components/ui/use-toast";
import { supportService } from "@/services/supportService";
import { t } from "@/i18n";

const KEY = ["support"];

export function useMyTickets() {
  return useQuery({ queryKey: [...KEY, "mine"], queryFn: () => supportService.mine() });
}

/** The customer's own conversation — internal notes never leave the backend. */
export function useMyTicket(id) {
  return useQuery({
    queryKey: [...KEY, "ticket-mine", id],
    queryFn: () => supportService.getMine(id),
    enabled: Boolean(id),
    retry: false,
  });
}

export function useCreateTicket({ publicForm = false } = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => (publicForm ? supportService.createPublic(payload) : supportService.create(payload)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [...KEY, "mine"] });
    },
  });
}

export function useTicketMutations(ticketId) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const onActError = (error) =>
    toast({ title: error?.message || t("support.action_failed") });
  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: [...KEY, "ticket", ticketId] }),
      queryClient.invalidateQueries({ queryKey: [...KEY, "ticket-mine", ticketId] }),
      queryClient.invalidateQueries({ queryKey: [...KEY, "mine"] }),
      queryClient.invalidateQueries({ queryKey: [...KEY, "admin"] }),
    ]);
  };
  const reply = useMutation({
    mutationFn: (payload) => supportService.reply({ ticket_id: ticketId, ...payload }),
    onSuccess: invalidate,
  });
  const act = useMutation({
    mutationFn: (payload) => supportService.act({ ticket_id: ticketId, ...payload }),
    onSuccess: invalidate,
    onError: onActError,
  });
  return { reply, act, invalidate };
}

export function useAdminTickets(filters = {}) {
  return useQuery({
    queryKey: [...KEY, "admin", filters],
    queryFn: () => supportService.adminList(filters),
    placeholderData: (previous) => previous,
  });
}

export function useAdminTicket(id) {
  return useQuery({
    queryKey: [...KEY, "ticket", id],
    queryFn: () => supportService.get(id),
    enabled: Boolean(id),
    retry: false,
  });
}

/** Every ticket an account has raised — the Support tab of a subscriber. */
export function useAccountTickets(accountId) {
  return useQuery({
    queryKey: [...KEY, "account", accountId],
    queryFn: () => supportService.accountTickets(accountId),
    enabled: Boolean(accountId),
  });
}

export function useCannedReplies() {
  return useQuery({ queryKey: [...KEY, "canned"], queryFn: () => supportService.cannedList() });
}

export function useCannedMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: [...KEY, "canned"] });
  const upsert = useMutation({ mutationFn: (payload) => supportService.cannedUpsert(payload), onSuccess: invalidate });
  const deactivate = useMutation({ mutationFn: (id) => supportService.cannedDeactivate(id), onSuccess: invalidate });
  return { upsert, deactivate };
}

export default useMyTickets;