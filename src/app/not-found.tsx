import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <p className="font-mono text-[12px] text-fg-subtle">404</p>
      <h1 className="mt-2 text-[20px] font-semibold tracking-tight">Page not found</h1>
      <p className="mt-2 text-[14px] text-fg-muted">The link may be out of date.</p>
      <ButtonLink href="/skills" className="mt-6" size="sm">
        Go to the library
      </ButtonLink>
    </div>
  );
}
