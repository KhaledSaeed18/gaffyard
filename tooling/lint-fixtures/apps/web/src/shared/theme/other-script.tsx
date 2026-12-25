// Only the file next to this one may contain an inline script.
export function OtherScript({ code }: { code: string }) {
  return <script dangerouslySetInnerHTML={{ __html: code }} />; // expect: noDangerouslySetInnerHtml
}
