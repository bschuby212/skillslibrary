import { toListMeta } from "@/lib/list-item";
import type { Metadata } from "next";
import { Suspense } from "react";
import { LibraryView, type LibraryItem } from "@/components/library-view";
import { libraryScores } from "@/lib/score";
import { getCategories, getCuration, isWritable, listSkills } from "@/lib/store";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage() {
  const [skills, categories, curation] = await Promise.all([listSkills(), getCategories(), getCuration()]);

  // Ship metadata only; SKILL.md bodies stay on the server.
  const scores = libraryScores(skills);
  const items: LibraryItem[] = skills.map((s) => ({ ...toListMeta(s), score: scores.get(s.slug) ?? null }));

  return (
    <Suspense>
      <LibraryView
        skills={items}
        categories={categories.map(({ slug, name, description }) => ({ slug, name, description }))}
        collections={curation.collections}
        writable={isWritable()}
      />
    </Suspense>
  );
}
