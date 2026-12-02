import { adapter } from "@/api/adapter";

/** Platform health and environment, for the status cards and the dev tools. */
export const systemService = {
  /** → { status, server_time, environment } */
  getHealth() {
    return adapter.functions.invoke("system_health", {});
  },
};

export default systemService;