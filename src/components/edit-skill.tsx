"use client";

import { updateSkill } from "@/app/actions";
import type { SkillFormValues } from "@/lib/form";
import type { Category } from "@/lib/types";
import { SkillForm } from "./skill-form";

export function EditSkill({ slug, initial, categories }: { slug: string; initial: SkillFormValues; categories: Category[] }) {
  return (
    <SkillForm
      initial={initial}
      categories={categories}
      submitLabel="Save changes"
      cancelHref={`/skills/${slug}`}
      onSubmit={(values) => updateSkill(slug, values)}
    />
  );
}
