import type { NextFetchEvent, NextRequest as PublicNextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { clerkMiddleware } from '@clerk/nextjs/server'
import { skipsClerk } from './lib/public-pages'

const clerkProxy = clerkMiddleware()


// Public HTML must not depend on a Clerk handshake. Server Actions posted from those
// pages, and account/game routes, keep going through Clerk.
export default function publicProxy(request: PublicNextRequest, event: NextFetchEvent) {
  if (skipsClerk(request.nextUrl.pathname, request.method, request.headers)) {
    return NextResponse.next()
  }
  return clerkProxy(request, event)
}

export const config = {
  matcher: [
    '/((?!_next|ingest|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
}
