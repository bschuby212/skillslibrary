import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "./code-block";

type Props = {
  children: string;
  /** Base URL for resolving relative links (e.g. the skill folder on GitHub). */
  baseUrl?: string;
};

export function Markdown({ children, baseUrl }: Props) {
  // The page already has an h1; shift SKILL.md headings down one level.
  const components: Components = {
    h1: ({ children }) => <h2>{children}</h2>,
    h2: ({ children }) => <h3>{children}</h3>,
    h3: ({ children }) => <h4>{children}</h4>,
    h4: ({ children }) => <h5>{children}</h5>,
    pre: ({ children }) => <>{children}</>,
    code: ({ className, children }) => {
      const lang = /language-([\w-]+)/.exec(className ?? "")?.[1];
      const code = String(children ?? "");
      // Fenced blocks have a language class or contain newlines; the rest are inline.
      if (!lang && !code.includes("\n")) return <code>{children}</code>;
      return <CodeBlock code={code} lang={lang} className="not-prose my-5" />;
    },
    a: ({ href = "", children }) => {
      const resolved = resolveHref(href, baseUrl);
      const external = /^https?:/.test(resolved);
      return (
        <a href={resolved} {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}>
          {children}
        </a>
      );
    },
    // Remote images in untrusted SKILL.md files could track readers, so only
    // GitHub-hosted images render inline; anything else becomes a link.
    img: ({ src, alt }) => {
      const resolved = typeof src === "string" ? resolveHref(src, baseUrl?.replace("/blob/", "/raw/")) : "";
      let host = "";
      try {
        host = new URL(resolved).host;
      } catch {}
      if (/^(github\.com|raw\.githubusercontent\.com|user-images\.githubusercontent\.com)$/.test(host)) {
        // eslint-disable-next-line @next/next/no-img-element
        return <img src={resolved} alt={alt ?? ""} loading="lazy" referrerPolicy="no-referrer" className="my-4 max-w-full rounded-lg border border-border" />;
      }
      return resolved ? (
        <a href={resolved} target="_blank" rel="noreferrer noopener">
          Image: {alt || "untitled"}
        </a>
      ) : null;
    },
  };

  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} skipHtml>
        {children}
      </ReactMarkdown>
    </div>
  );
}

function resolveHref(href: string, baseUrl?: string): string {
  if (!baseUrl || /^(https?:|mailto:|#)/.test(href)) return href;
  try {
    return new URL(href, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`).toString();
  } catch {
    return href;
  }
}
