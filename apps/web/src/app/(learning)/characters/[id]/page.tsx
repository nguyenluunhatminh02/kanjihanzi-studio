/**
 * Character detail page (PRD 10.4, E03-03).
 *
 * Route: /characters/[id]
 * Shows big glyph, meaning, readings, stroke count, radical, vocabulary,
 * and action buttons to watch animation or practice writing.
 */

"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CharacterDetail } from "@/features/characters/components/CharacterDetail";

export default function CharacterDetailPage() {
  const params = useParams<{ id: string }>();
  const characterId = params?.id ?? "";

  return (
    <div className="container mx-auto px-4 py-8 md:py-12">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex items-center gap-2 text-sm text-muted-foreground">
          <li>
            <Link
              href="/characters"
              className="transition-colors hover:text-foreground"
            >
              Characters
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li className="font-medium text-foreground">
            {characterId ? `Character ${characterId.slice(0, 8)}…` : "Character"}
          </li>
        </ol>
      </nav>

      {/* Detail */}
      {characterId ? (
        <CharacterDetail characterId={characterId} />
      ) : (
        <div className="rounded-xl border border-border bg-muted/40 px-4 py-12 text-center">
          <p className="font-medium">No character specified.</p>
          <Link
            href="/characters"
            className={cn(buttonVariants.outline, "mt-4")}
          >
            Back to dictionary
          </Link>
        </div>
      )}
    </div>
  );
}
