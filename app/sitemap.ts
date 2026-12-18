import type { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://statsmaster.playam.app'

// Only stable, public, indexable pages belong here - game rooms are ephemeral
// and are excluded from the index via robots metadata on the room layout.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: SITE_URL,
      images: [`${SITE_URL}/opengraph-image`],
    },
    // Server-rendered text changes daily (yesterday's answer).
    { url: `${SITE_URL}/daily`, changeFrequency: 'daily' },
    { url: `${SITE_URL}/daily/career`, changeFrequency: 'daily' },
    {
      url: `${SITE_URL}/privacy`,
    },
    { url: `${SITE_URL}/terms` },
  ]
}
