// Allowed: the one inline script of the project.
export function InlineScript() {
  return <script dangerouslySetInnerHTML={{ __html: 'x' }} />;
}
