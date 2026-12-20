// Old unprefixed URL: sends the visitor to /area-converter in their country
// (/in or /ae). The page itself lives in pages/[cc] (Phase 4c).
import { redirectToCountryPage } from "@/lib/countryPage";

export default function CountryRedirect() {
  return null;
}

export const getServerSideProps = redirectToCountryPage("/area-converter");
