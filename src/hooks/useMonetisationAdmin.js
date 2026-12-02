import { useQuery } from "@tanstack/react-query";
import { monetisationService } from "@/services/monetisationService";

export const ADMIN_PLANS_KEY = ["admin", "billing", "plans"];
export const ADMIN_TAX_KEY = ["admin", "billing", "tax"];
export const ADMIN_SUBS_KEY = ["admin", "billing", "subscriptions"];
export const ADMIN_TX_KEY = ["admin", "billing", "transactions"];
export const ADMIN_INV_KEY = ["admin", "billing", "invoices"];
export const ADMIN_REFUNDS_KEY = ["admin", "billing", "refunds"];

export function useAdminPlans() {
  return useQuery({ queryKey: ADMIN_PLANS_KEY, queryFn: () => monetisationService.listPlans() });
}

export function useAdminTaxRules() {
  return useQuery({ queryKey: ADMIN_TAX_KEY, queryFn: () => monetisationService.listTaxRules() });
}

export function useAdminSubscriptions(filters = {}) {
  return useQuery({
    queryKey: [...ADMIN_SUBS_KEY, filters],
    queryFn: () => monetisationService.listSubscriptions(filters),
  });
}

export function useAdminSubscription(id) {
  return useQuery({
    queryKey: [...ADMIN_SUBS_KEY, "detail", id],
    queryFn: () => monetisationService.getSubscription(id),
    enabled: Boolean(id),
  });
}

export function useAdminTransactions(filters = {}) {
  return useQuery({
    queryKey: [...ADMIN_TX_KEY, filters],
    queryFn: () => monetisationService.listTransactions(filters),
  });
}

export function useAdminInvoices(filters = {}) {
  return useQuery({
    queryKey: [...ADMIN_INV_KEY, filters],
    queryFn: () => monetisationService.listInvoices(filters),
  });
}

export function useAdminRefunds(filters = {}) {
  return useQuery({
    queryKey: [...ADMIN_REFUNDS_KEY, filters],
    queryFn: () => monetisationService.listRefunds(filters),
  });
}