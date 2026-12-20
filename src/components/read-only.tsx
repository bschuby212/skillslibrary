import { CodeBlock } from "./code-block";

export function ReadOnlyNotice() {
  return (
    <div className="max-w-2xl space-y-4 rounded-lg border border-border p-5">
      <p className="text-[14px] font-medium">This deployment is read-only</p>
      <p className="text-[13.5px] leading-6 text-fg-muted">
        Skills are stored as files in the repository, so changes are made locally and shipped with git. Run the library on your machine to add, edit or
        delete skills, then commit.
      </p>
      <CodeBlock code={"npm install\nnpm run dev"} lang="bash" title="Terminal" prompt />
    </div>
  );
}
