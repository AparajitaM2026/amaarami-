import { QueryClient } from "@tanstack/react-query";

// One client per router: on the server getRouter() runs per request, so a shared
// client would render one visitor's cached query data into another visitor's page.
/** Two retries, 1 s then 3 s apart, then the error stands: three attempts, never a loop. */
const RETRY_DELAYS = [1_000, 3_000];

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: RETRY_DELAYS.length,
        retryDelay: (failureCount) => RETRY_DELAYS[failureCount - 1] ?? RETRY_DELAYS.at(-1),
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
      mutations: { retry: 0 },
    },
  });