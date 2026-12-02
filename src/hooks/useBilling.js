import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/AuthContext";
import { useCountry } from "@/hooks/useCountry";
import { billingService } from "@/services/billingService";

export const MY_SUBSCRIPTION_KEY = ["me", "subscription"];
export const PLANS_KEY = ["billing", "plans"];
export const BILLING_HISTORY_KEY = ["billing", "history"];

/** The signed-in account's subscription, entitlement and saved method. */
export function useMySubscription() {
  const { isAuthenticated, isLoadingAuth } = useAuth();
  return useQuery({
    queryKey: MY_SUBSCRIPTION_KEY,
    queryFn: () => billingService.subscription(),
    enabled: Boolean(isAuthenticated) && !isLoadingAuth,
    retry: false,
  });
}

/** Plans for the caller's market — works signed out and reacts dynamically to country changes. */
export function usePlans() {
  const { country } = useCountry();
  return useQuery({
    queryKey: [...PLANS_KEY, country],
    queryFn: () => billingService.plans(country),
  });
}

export function useBillingHistory() {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: BILLING_HISTORY_KEY,
    queryFn: () => billingService.history(),
    enabled: Boolean(isAuthenticated),
  });
}

export function useInvoice(id) {
  return useQuery({
    queryKey: ["billing", "invoice", id],
    queryFn: () => billingService.invoice(id),
    enabled: Boolean(id),
  });
}