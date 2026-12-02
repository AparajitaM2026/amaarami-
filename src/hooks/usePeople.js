import { useQuery } from "@tanstack/react-query";
import { catalogueService } from "@/services/catalogueService";

export const PEOPLE_KEY = ["catalogue", "people"];
export const peopleKey = (search) => ["catalogue", "people", search ?? ""];

/** The people directory, filtered by a search term. */
export function usePeople(search = "") {
  return useQuery({
    queryKey: peopleKey(search),
    queryFn: () => catalogueService.listPeople({ search }),
    staleTime: 30_000,
  });
}

/** One person with their credits. */
export function usePerson(id) {
  return useQuery({
    queryKey: ["catalogue", "person", id],
    queryFn: () => catalogueService.getPerson(id),
    enabled: Boolean(id),
  });
}

export default usePeople;