import type { Metadata } from "next";
import { Suspense } from "react";
import { LibraryView, type LibraryItem } from "@/components/library-view";
import { getCategories, isWritable, listSkills } from "@/lib/store";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage() {
  const [skills, categories] = await Promise.all([listSkills(), getCategories()]);

  // Ship metadata only; SKILL.md bodies stay on the server.
  const items: LibraryItem[] = skills.map(({ content: _content, ...meta }) => meta);

  return (
    <Suspense>
      <LibraryView
        skills={items}
        categories={categories.map(({ slug, name, description }) => ({ slug, name, description }))}
        writable={isWritable()}
      />
    </Suspense>
  );
}
