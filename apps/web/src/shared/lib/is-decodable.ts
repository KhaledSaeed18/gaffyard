/** A path such as `/en/%zz` is no valid URL. Next.js would answer it with a status of 500. */
export function isDecodable(pathname: string): boolean {
  try {
    decodeURIComponent(pathname);
    return true;
  } catch {
    return false;
  }
}
