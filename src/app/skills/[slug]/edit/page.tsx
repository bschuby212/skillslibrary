import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { EditSkill } from "@/components/edit-skill";
import { ReadOnlyNotice } from "@/components/read-only";
import { skillToForm } from "@/lib/form";
import { getCategories, getSkill, isWritable } from "@/lib/store";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const skill = await getSkill((await params).slug);
  return { title: skill ? `Edit ${skill.name}` : "Not found" };
}

export default async function EditSkillPage({ params }: Params) {
  const { slug } = await params;
  const [skill, categories] = await Promise.all([getSkill(slug), getCategories()]);
  if (!skill) notFound();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 lg:px-10 lg:py-10">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-[13px] text-fg-subtle">
        <Link href="/skills" className="hover:text-fg">Library</Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <Link href={`/skills/${slug}`} className="hover:text-fg">{skill.name}</Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="text-fg-muted">Edit</span>
      </nav>
      <header className="mb-10">
        <h1 className="text-2xl font-semibold tracking-tight">Edit {skill.name}</h1>
        <p className="mt-1.5 font-mono text-[12.5px] text-fg-subtle">skills/{slug}/</p>
      </header>
      {isWritable() ? <EditSkill slug={slug} initial={skillToForm(skill)} categories={categories} /> : <ReadOnlyNotice />}
    </div>
  );
}
