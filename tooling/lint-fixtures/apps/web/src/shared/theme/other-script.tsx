// Only the file next to this one may contain a script.
import Script from 'next/script'; // expect: noRestrictedImports

export const lazyScript = import('next/script'); // expect: noRestrictedImports

export function OtherScripts({ code }: { code: string }) {
  return (
    <>
      <Script id="x">{code}</Script>
      <script src="/x.js" /> {/* expect: noRestrictedElements */}
      <script>{code}</script> {/* expect: noRestrictedElements */}
      <script dangerouslySetInnerHTML={{ __html: code }} /> {/* expect: noDangerouslySetInnerHtml, noRestrictedElements */}
    </>
  );
}
