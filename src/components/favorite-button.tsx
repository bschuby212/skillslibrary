"use client";

import { Star } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toggleFavorite } from "@/app/actions";
import { isFavorite, setLocalFavorite, useLocalFavorites } from "@/lib/local-favorites";
import { buttonClass, cx } from "./ui";

type Props = {
  slug: string;
  favorite: boolean;
  /** When the server can't save, favorites are kept in this browser instead. */
  local?: boolean;
  /** "icon" for list rows, "button" for the detail page toolbar. */
  variant?: "icon" | "button";
};

export function FavoriteButton({ slug, favorite, local = false, variant = "icon" }: Props) {
  const overrides = useLocalFavorites();
  const [serverOptimistic, setOptimistic] = useOptimistic(favorite);
  const optimistic = local ? isFavorite(slug, favorite, overrides) : serverOptimistic;
  const [, startTransition] = useTransition();

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (local) return setLocalFavorite(slug, !optimistic);
    startTransition(async () => {
      setOptimistic(!optimistic);
      await toggleFavorite(slug);
    });
  }

  const label = optimistic ? "Remove from favorites" : "Add to favorites";

  if (variant === "button") {
    return (
      <button type="button" onClick={toggle} aria-pressed={optimistic} className={buttonClass("secondary", "sm")}>
        <Star className={cx(optimistic && "fill-accent text-accent")} />
        {optimistic ? "Favorited" : "Favorite"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
     
      aria-pressed={optimistic}
      aria-label={label}
      title={label}
      className={cx(
        "relative z-10 inline-flex size-9 items-center justify-center rounded-md transition-colors hover:bg-bg-muted",
        // An unfavorited star only shows on hover or focus on desktop, to keep rows quiet.
        optimistic ? "text-accent" : "text-fg-subtle hover:text-fg lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 lg:focus-visible:opacity-100",
      )}
    >
      <Star className={cx("size-4", optimistic && "fill-current")} />
    </button>
  );
}
