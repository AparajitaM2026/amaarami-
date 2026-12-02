import { useQuery } from "@tanstack/react-query";
import { legalService } from "@/services/legalService";

export const LEGAL_DOCUMENT_KEY = ["legal", "document"];
export const ADMIN_LEGAL_KEY = ["admin", "legal"];

/** The latest published version for a document type and market. */
export function useLegalDocument(docType, market) {
  return useQuery({
    queryKey: [...LEGAL_DOCUMENT_KEY, docType, market],
    queryFn: () => legalService.getDocument({ doc_type: docType, market, language_code: "en" }),
    enabled: Boolean(docType && market),
    retry: false,
  });
}

/** Admin: every version of every document. */
export function useAdminLegalDocuments() {
  return useQuery({ queryKey: ADMIN_LEGAL_KEY, queryFn: () => legalService.listForAdmin() });
}

export default useLegalDocument;