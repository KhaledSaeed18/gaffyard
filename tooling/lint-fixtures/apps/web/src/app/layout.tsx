// Only the root layout may import a stylesheet, and that is `[tenant]/[locale]/layout.tsx`.
import './globals.css'; // expect: no-css-import

export default function OtherLayout() {
  return <html lang="en" />;
}
