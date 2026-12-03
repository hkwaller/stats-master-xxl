import { headers } from 'next/headers'
import type { Metadata, Viewport } from 'next'
import { Barlow_Condensed, Inter } from 'next/font/google'
import './globals.css'
import { ClerkProvider } from '@clerk/nextjs'
import { Providers } from './providers'
import { NativeBoot } from '@/components/native/NativeBoot'

/** Center Ice: Barlow Condensed for anything read from the sofa, Inter for running text and tables. */
const barlow = Barlow_Condensed({
  weight: ['600', '700', '800'],
  subsets: ['latin'],
  variable: '--font-barlow',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://statsmaster.playam.app'

const DESCRIPTION =
  'Free NHL trivia with Classic, Career, Head-to-Head and Higher / Lower modes. Play with 2–8 players on your phones or try the daily challenge solo.'

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' }

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Stats Master - Multiplayer NHL Stats Trivia',
    template: '%s | Stats Master',
  },
  description: DESCRIPTION,
  applicationName: 'Stats Master',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    siteName: 'Stats Master',
    locale: 'en_US',
    url: '/',
    title: 'Stats Master - Multiplayer NHL Stats Trivia',
    description: DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Stats Master - Multiplayer NHL Stats Trivia',
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: '/favicon.png',
  },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: 'Stats Master',
      description: DESCRIPTION,
    },
    {
      '@type': 'VideoGame',
      '@id': `${SITE_URL}/#game`,
      name: 'Stats Master',
      url: SITE_URL,
      description: DESCRIPTION,
      applicationCategory: 'GameApplication',
      genre: 'Trivia',
      gamePlatform: 'Web browser',
      operatingSystem: 'Any',
      playMode: 'MultiPlayer',
      numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 8 },
      inLanguage: 'en',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      publisher: { '@type': 'Organization', name: 'Amalies Utviklingsfabrikk' },
    },
  ],
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nativeRequest = (await headers()).get('user-agent')?.includes('StatsMasterNative/') ?? false
  return (
    <html
      lang="en"
      className={`${barlow.variable} ${inter.variable}`}
    >
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <ClerkProvider
          appearance={{
            variables: {
              colorPrimary: '#e8333a',
              colorForeground: '#0a1622',
              colorMutedForeground: '#4d6274',
              colorBackground: '#ffffff',
              colorInput: '#ffffff',
              colorInputForeground: '#0a1622',
              colorDanger: '#c21f2a',
              borderRadius: '12px',
              fontFamily: 'var(--font-body)',
            },
            elements: {
              cardBox: { borderRadius: 18, border: '1px solid #c3d0db', boxShadow: 'none' },
              card: { boxShadow: 'none' },
              headerTitle: {
                fontFamily: 'var(--font-display)',
                fontSize: '2rem',
                fontWeight: 800,
                textTransform: 'uppercase',
              },
              formFieldInput: { minHeight: '44px' },
              formButtonPrimary: {
                minHeight: '52px',
                borderRadius: 14,
                fontFamily: 'var(--font-display)',
                fontWeight: 800,
                fontSize: '1.3rem',
                letterSpacing: '0.02em',
                textTransform: 'uppercase',
              },
              footer: { background: '#f2f6f9' },
              footerActionLink: { fontWeight: 700, color: '#1f5fd0' },
            },
          }}
        >
          <Providers><NativeBoot nativeRequest={nativeRequest}>{children}</NativeBoot></Providers>
        </ClerkProvider>
      </body>
    </html>
  )
}
