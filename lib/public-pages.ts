/** Pages whose HTML is served without a Clerk handshake. */
export const PUBLIC_PAGES = [
  '/',
  '/daily',
  '/daily/career',
  '/api/health',
  '/privacy',
  '/terms',
  '/about',
  '/contact',
  '/support',
  '/how-to-play',
  '/robots.txt',
  '/sitemap.xml',
]

/**
 * True when the request can skip `clerkMiddleware`. Only page loads (GET/HEAD) of a
 * public page do: a Server Action POSTs to the page's own URL, and `auth()` inside it
 * throws unless the middleware ran, so the daily challenge could never read or save a
 * signed-in player's answer.
 */
export function skipsClerk(pathname: string, method: string): boolean {
  if (method !== 'GET' && method !== 'HEAD') return false
  return PUBLIC_PAGES.includes(pathname.replace(/\/$/, '') || '/')
}
