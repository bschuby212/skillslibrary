import type { Metadata } from "next";
import { AddSkill } from "@/components/add-skill";
import { PageHeader } from "@/components/page-header";
import { ReadOnlyNotice } from "@/components/read-only";
import { getCategories, isWritable } from "@/lib/store";

export const metadata: Metadata = { title: "Add skill" };

type Props = { searchParams: Promise<{ method?: string }> };

const METHODS = ["github", "x", "upload", "paste", "scratch"] as const;

export default async function NewSkillPage({ searchParams }: Props) {
  const { method } = await searchParams;
  const categories = await getCategories();
  const initialMethod = METHODS.find((m) => m === method);

  return (
    <>
      <PageHeader
        eyebrow="Library"
        title="Add a skill"
        description="Import from a source or write your own. Metadata, category and tags are suggested; you review everything before it’s saved."
      />
      <div className="mx-auto max-w-6xl px-4 py-8 lg:px-10">
        {isWritable() ? <AddSkill categories={categories} initialMethod={initialMethod} /> : <ReadOnlyNotice />}
      </div>
    </>
  );
}
