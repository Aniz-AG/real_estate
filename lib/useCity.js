// The city for the country a page is in, for every part of the page alike
// (navbar, hero search, home sections, browse).
//
//   city         the visitor's pick for this country, "" = All cities
//   setCity      pick a city in this country ("" goes back to All cities)
//   accountCity  the signed-in account's city, offered as "Your city" only
//                on the account's own country; "" otherwise
//
// The country comes from the URL (/in, /ae), so a page never shows the city
// of the country it just left.
import { useCallback, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { DEFAULT_COUNTRY, normalizeCountryCode } from "@/lib/countries";
import { belongsElsewhere, canonicalCity, rememberCity } from "@/lib/cityPreference";
import { useCurrentCountry } from "@/lib/useCountryRoute";

export function useCity() {
  const dispatch = useDispatch();
  const country = useCurrentCountry();
  const city = useSelector((state) => state.property.cityByCountry?.[country] || "");
  const user = useSelector((state) => state.user.user);

  const accountCity = useMemo(() => {
    if (!user?._id) return "";
    // Accounts made before countries existed are Indian.
    const accountCountry = normalizeCountryCode(user.country) || DEFAULT_COUNTRY;
    if (accountCountry !== country) return "";
    const name = canonicalCity(user.city, country);
    return name && !belongsElsewhere(name, country) ? name : "";
  }, [user?._id, user?.country, user?.city, country]);

  const setCity = useCallback((name) => rememberCity(dispatch, name, country), [dispatch, country]);

  return { country, city, setCity, accountCity };
}
