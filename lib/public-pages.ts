/** Pages whose HTML is served without a Clerk handshake. */
export const PUBLIC_PAGES = ['/', '/daily', '/api/health', '/privacy', '/terms', '/about', '/contact', '/support', '/how-to-play', '/robots.txt', '/sitemap.xml']

/**
 * True when the request can skip `clerkMiddleware`. Only plain page loads of a
 * public page do: a Server Action posts to the page's own URL (with a `Next-Action`
 * header), and `auth()` inside it throws unless the middleware ran, so the daily
 * challenge could never read or save a signed-in player's answer.
 */
export function skipsClerk(pathname: string, method: string, headers: Pick<Headers, 'has'>): boolean {
  if (method !== 'GET' && method !== 'HEAD') return false
  if (headers.has('next-action')) return false
  return PUBLIC_PAGES.includes(pathname.replace(/\/$/, '') || '/')
}
