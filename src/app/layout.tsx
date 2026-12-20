import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Shell, type ShellData } from "@/components/shell";
import { ThemeProvider } from "@/components/theme";
import { getCategories, isWritable, listDiscovery, listSkills } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Quiver", template: "%s · Quiver" },
  description: "Better skills. Better outcomes. A curated library of agent skills for designers and developers.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

// Reads the working tree on every request so local edits show up immediately.
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [skills, discovery, categories] = await Promise.all([listSkills(), listDiscovery(), getCategories()]);
  const categoryName = new Map(categories.map((c) => [c.slug, c.name]));

  const data: ShellData = {
    total: skills.length,
    discovery: discovery.length,
    palette: skills.map((s) => ({ slug: s.slug, name: s.name, description: s.description, category: categoryName.get(s.category) ?? s.category })),
    writable: isWritable(),
  };

  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <body className="font-sans">
        <ThemeProvider>
          <Shell data={data}>{children}</Shell>
        </ThemeProvider>
      </body>
    </html>
  );
}
