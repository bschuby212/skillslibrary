"use client";

import { Star } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toggleFavorite } from "@/app/actions";
import { buttonClass, cx } from "./ui";

type Props = {
  slug: string;
  favorite: boolean;
  disabled?: boolean;
  /** "icon" for list rows, "button" for the detail page toolbar. */
  variant?: "icon" | "button";
};

export function FavoriteButton({ slug, favorite, disabled, variant = "icon" }: Props) {
  const [optimistic, setOptimistic] = useOptimistic(favorite);
  const [, startTransition] = useTransition();

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      setOptimistic(!optimistic);
      await toggleFavorite(slug);
    });
  }

  const label = optimistic ? "Remove from favorites" : "Add to favorites";

  if (variant === "button") {
    return (
      <button type="button" onClick={toggle} disabled={disabled} aria-pressed={optimistic} className={buttonClass("secondary", "sm")}>
        <Star className={cx(optimistic && "fill-accent text-accent")} />
        {optimistic ? "Favorited" : "Favorite"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled}
      aria-pressed={optimistic}
      aria-label={label}
      title={label}
      className={cx(
        "relative z-10 inline-flex size-9 items-center justify-center rounded-md transition-colors hover:bg-bg-muted disabled:opacity-40",
        optimistic ? "text-accent" : "text-fg-subtle hover:text-fg",
      )}
    >
      <Star className={cx("size-4", optimistic && "fill-current")} />
    </button>
  );
}
