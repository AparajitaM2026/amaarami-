import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { I18N_KEY, i18nService } from "@/services/i18nService";

export const TRANSLATIONS_KEY = [...I18N_KEY, "admin"];

/** Every stored string of one language. */
export function useTranslationRows(language, { enabled = true } = {}) {
  return useQuery({
    queryKey: [...TRANSLATIONS_KEY, "rows", language],
    queryFn: () => i18nService.rows({ language }),
    enabled: Boolean(language) && enabled,
    retry: 2,
    staleTime: 30_000,
  });
}

/** Counts per language, for the cards. */
export function useTranslationStats({ enabled = true } = {}) {
  return useQuery({
    queryKey: [...TRANSLATIONS_KEY, "stats"],
    queryFn: () => i18nService.stats(),
    enabled,
    retry: 2,
    staleTime: 30_000,
  });
}

export function useTranslationMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: TRANSLATIONS_KEY });
  return {
    save: useMutation({
      mutationFn: (payload) => i18nService.save(payload),
      onSuccess: invalidate,
    }),
    review: useMutation({
      mutationFn: (payload) => i18nService.review(payload),
      onSuccess: invalidate,
    }),
    importPreview: useMutation({ mutationFn: (payload) => i18nService.importPreview(payload) }),
    importApply: useMutation({
      mutationFn: (payload) => i18nService.importApply(payload),
      onSuccess: invalidate,
    }),
    invalidate,
  };
}

export function useGenerateDrafts() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => i18nService.generate(payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TRANSLATIONS_KEY }),
  });
}