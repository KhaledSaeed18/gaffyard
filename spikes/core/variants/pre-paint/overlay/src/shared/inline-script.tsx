"use client";

/** From the Next.js guide "How to prevent flash before hydration": executable on the server, inert when React renders it in the browser. */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
