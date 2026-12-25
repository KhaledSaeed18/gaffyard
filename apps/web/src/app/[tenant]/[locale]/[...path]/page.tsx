import { notFound } from 'next/navigation';

/** There is no page to check for instant navigation. Without this, `next dev` reports every 404. */
export const instant = false;

/** Every path without a page of its own, so that a 404 has the look of the tenant. */
export default function UnknownPage() {
  notFound();
}
