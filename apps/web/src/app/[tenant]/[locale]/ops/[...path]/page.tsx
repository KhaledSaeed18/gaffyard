import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { notFoundMetadata } from '@/shared/shell/not-found-metadata';

/** There is no page to check for instant navigation. Without this, `next dev` reports every 404. */
export const instant = false;

/** Next.js takes the title of a 404 from the page and not from `not-found.tsx`. */
export function generateMetadata(): Promise<Metadata> {
  return notFoundMetadata();
}

/** Every path of this area without a page of its own, so that its 404 is inside the shell. */
export default function UnknownPage() {
  notFound();
}
