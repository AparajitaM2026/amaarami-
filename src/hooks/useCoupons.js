import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { monetisationService } from "@/services/monetisationService";

export const ADMIN_COUPONS_KEY = ["admin", "coupons"];
export const ADMIN_CAMPAIGNS_KEY = ["admin", "campaigns"];

export function useAdminCoupons(filters = {}) {
  return useQuery({
    queryKey: [...ADMIN_COUPONS_KEY, filters],
    queryFn: () => monetisationService.listCoupons(filters),
  });
}

export function useAdminCampaigns(filters = {}) {
  return useQuery({
    queryKey: [...ADMIN_CAMPAIGNS_KEY, filters],
    queryFn: () => monetisationService.listCampaigns(filters),
  });
}

export function useCouponMutations() {
  const queryClient = useQueryClient();
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ADMIN_COUPONS_KEY });
    await queryClient.invalidateQueries({ queryKey: ADMIN_CAMPAIGNS_KEY });
  };

  const save = useMutation({ mutationFn: (data) => monetisationService.upsertCoupon(data), onSuccess: refresh });
  const deactivate = useMutation({
    mutationFn: (id) => monetisationService.deactivateCoupon(id),
    onSuccess: refresh,
  });
  const bulk = useMutation({
    mutationFn: (payload) => monetisationService.bulkGenerateCoupons(payload),
    onSuccess: refresh,
  });

  return { save, deactivate, bulk };
}

export function useCampaignMutations() {
  const queryClient = useQueryClient();
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ADMIN_CAMPAIGNS_KEY });
    await queryClient.invalidateQueries({ queryKey: ADMIN_COUPONS_KEY });
  };

  const save = useMutation({ mutationFn: (data) => monetisationService.upsertCampaign(data), onSuccess: refresh });
  const changeStatus = useMutation({
    mutationFn: ({ id, status }) => monetisationService.changeCampaignStatus(id, status),
    onSuccess: refresh,
  });

  return { save, changeStatus };
}