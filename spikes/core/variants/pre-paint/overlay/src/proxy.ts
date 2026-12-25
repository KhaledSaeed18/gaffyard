import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Locale routing only: no look rewrite, no Next.js-internal headers.
export default createMiddleware(routing);

export const config = { matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)" };
