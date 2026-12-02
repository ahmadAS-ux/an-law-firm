"use client";
import * as React from "react";

// AN-05: one search box. On desktop the header search drives the page (it sends "header-search" and
// puts ?search= in the URL); the page's own box is shown only on phones, where the header box is hidden.
export function useHeaderSearch(): [string, (value: string) => void] {
  const [query, setQuery] = React.useState("");
  React.useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("search");
    if (initial) setQuery(initial);
    const on = (e: Event) => setQuery(String((e as CustomEvent).detail ?? ""));
    window.addEventListener("header-search", on);
    return () => window.removeEventListener("header-search", on);
  }, []);
  return [query, setQuery];
}
