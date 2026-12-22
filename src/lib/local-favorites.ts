"use client";

import { useSyncExternalStore } from "react";

/**
 * Favorites for a read-only deployment (e.g. Vercel), where the server can't write to skill files.
 * They live in this browser's localStorage as slug -> boolean overrides of the stored flag.
 */
const KEY = "quiver:favorites";
const EVENT = "quiver:favorites";
type Overrides = Record<string, boolean>;

let cachedRaw: string | null | undefined;
let cached: Overrides = {};

function read(): Overrides {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      cached = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Overrides) : {};
    } catch {
      cached = {};
    }
  }
  return cached;
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const EMPTY: Overrides = {};

/** The browser's overrides; empty during server render so the first paint matches the server. */
export function useLocalFavorites(): Overrides {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function setLocalFavorite(slug: string, value: boolean) {
  const next = { ...read(), [slug]: value };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(EVENT));
}

export function isFavorite(slug: string, stored: boolean, overrides: Overrides) {
  return overrides[slug] ?? stored;
}
