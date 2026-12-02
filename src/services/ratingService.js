import { adapter } from "@/api/adapter";

/** The maturity ladder a profile can be limited to. */
export const ratingService = {
  /** → ListResult<MaturityRating>, lowest age first */
  list() {
    return adapter.functions.invoke("ratings_list", {});
  },
};

export default ratingService;