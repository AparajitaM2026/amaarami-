import { useCallback, useEffect, useState } from "react";
import { geoService } from "@/services/geoService";

/**
 * The country this visitor is treated as being in, from the GeoProvider
 * simulator. Null until the client has read storage, so server and first render
 * agree.
 */
export function useCountry() {
  const [country, setCountry] = useState(null);

  useEffect(() => {
    setCountry(geoService.getCountry());
    return geoService.subscribe((next) => setCountry(next));
  }, []);

  const changeCountry = useCallback((next) => geoService.setCountry(next), []);

  return { country, setCountry: changeCountry };
}

export default useCountry;