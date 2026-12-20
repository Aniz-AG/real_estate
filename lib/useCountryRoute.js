// The country a page is for, and links that stay in it.
//
// On a country page (/in/..., /ae/...) the URL decides, on the server and in
// the browser alike, so server-rendered links are already right. Elsewhere
// (about, login, International) it is the visitor's chosen country.
import { useCallback } from "react";
import { useRouter } from "next/router";
import { useSelector } from "react-redux";
import { countryFromSlug, localizeHref } from "@/lib/countryRoutes";

export function useCurrentCountry() {
  const router = useRouter();
  const selectedCountry = useSelector((state) => state.property.selectedCountry);
  return countryFromSlug(router?.query?.cc) || selectedCountry;
}

// to("/browse?city=Pune") → "/in/browse?city=Pune" in the current country;
// links to pages that aren't per country ("/about") come back unchanged.
export function useCountryHref() {
  const country = useCurrentCountry();
  return useCallback((href = "/") => localizeHref(country, href), [country]);
}
