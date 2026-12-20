"use client";

/** Last resort when the root layout itself fails. Keeps to plain HTML: no app styles load here. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div role="alert" style={{ maxWidth: 420, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 20, margin: 0 }}>Quiver couldn’t load</h1>
          <p style={{ color: "#555", fontSize: 14, lineHeight: 1.6 }}>
            Run <code>npm run validate</code> to find the file that no longer parses. Nothing was changed.
          </p>
          <button type="button" onClick={reset} style={{ marginTop: 8, padding: "6px 14px", fontSize: 14 }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
