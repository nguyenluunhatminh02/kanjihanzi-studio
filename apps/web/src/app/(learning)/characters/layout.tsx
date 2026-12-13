/**
 * Layout for /characters routes.
 * Provides a scoped TanStack QueryClient so dictionary and detail pages
 * share one cache without touching the global app layout (owned by Foundation).
 */

import { CharactersQueryProvider } from "@/features/characters/components/CharactersQueryProvider";

export default function CharactersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <CharactersQueryProvider>{children}</CharactersQueryProvider>;
}
