import { useEffect, useState } from "react";

// true / false once mounted; null during server render and the first client
// render, so callers can keep the server markup until the answer is known.
export function useMediaQuery(query) {
  const [matches, setMatches] = useState(null);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return matches;
}
