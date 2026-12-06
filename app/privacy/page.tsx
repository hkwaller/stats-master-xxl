import type { CSSProperties } from 'react'
import type { Metadata } from 'next'
import { RinkBackground } from '@/components/ice/RinkBackground'
import { PlayamPrivacy, PrivacyBack, privacySections, privacyServices, servicesSection } from '@/lib/playam-privacy'

export const metadata: Metadata = { title: 'Privacy policy', alternates: { canonical: 'https://statsmaster.playam.app/privacy' } }

// Center Ice on the phone side: ice ground, white panels, the lamp for the accent.
const theme = {
  '--pp-ink': 'var(--color-text)',
  '--pp-ink-2': 'var(--color-text-2)',
  '--pp-muted': 'var(--color-text-muted)',
  '--pp-line': 'var(--color-line)',
  '--pp-accent': 'var(--color-lamp)',
  '--pp-accent-text': 'var(--color-lamp-text)',
  '--pp-on-accent': 'var(--color-on-lamp)',
  '--pp-link': 'var(--color-blue-text)',
  '--pp-card': 'var(--color-panel)',
  '--pp-card-ink': 'var(--color-text)',
  '--pp-card-line': 'var(--color-line)',
  '--pp-radius': 'var(--radius-panel, 18px)',
  '--pp-display': 'var(--font-display)',
  '--pp-display-weight': '800',
  '--pp-display-case': 'uppercase',
  '--pp-body': 'var(--font-body)',
} as CSSProperties

const s = privacySections('en', { game: 'Stats Master', inPlayamApp: false, umami: false, posthog: true, host: 'Vercel' })

export default function Page() {
  return (
    <div data-theme="ice" data-scheme="auto" className="sm-has-rink relative min-h-dvh">
      <PlayamPrivacy
        game="Stats Master"
        updated="2026-12-04"
        style={theme}
        top={<PrivacyBack>Back to the game</PrivacyBack>}
        lede={<p>You can play without an account. Here is what Stats Master keeps, who else handles it and how long it stays.</p>}
        summary={[
          'Play as a guest. An account is optional.',
          'No ads, ad trackers or purchases.',
          'Rooms are deleted an hour after the game ends.',
          'Cookieless statistics, never sold or used for ads.',
        ]}
        sections={[
          s.responsible,
          {
            id: 'device',
            title: 'On your device',
            body: <p>Your browser keeps a random guest ID, the name you play under, the sweater you built and your settings, so you can reload and rejoin as the same player. Clear this site’s data in your browser to remove them.</p>,
          },
          {
            id: 'rooms',
            title: 'Game rooms',
            body: <p>A room keeps its settings and, for each player, an ID, name, sweater, answers and score, so everyone can play together and reconnect. Everyone in the room sees player names and scores. Rooms run on Cloudflare and are deleted an hour after the game ends, or after 24 hours without activity.</p>,
          },
          {
            id: 'results',
            title: 'Finished games',
            body: <p>When a game ends, we save its settings and each player’s name and score in Supabase, so we can see how the game is played. They are not linked to an account.</p>,
          },
          s.account,
          s.statistics,
          {
            id: 'errors',
            title: 'Error reports',
            body: <p>When something breaks, the game may send an error report to Sentry, stored in the EU, so we can fix it: the error message, where in our code it happened, the page and your browser and device type. Reports carry no name, account or IP address, and Sentry deletes them after 30 days.</p>,
          },
          {
            id: 'ads',
            title: 'Ads',
            body: <p>Stats Master has no ads, no ad trackers and no purchases. If we ever add ads to this website, we will update this page before they appear.</p>,
          },
          servicesSection(
            'en',
            privacyServices('en', ['vercel', 'cloudflare-rooms', 'clerk-own', 'supabase', 'posthog', 'sentry']),
            s.technical.body,
          ),
          s.why,
          s.rights,
          s.changes,
        ]}
      />
      <RinkBackground fixed orient="v" />
    </div>
  )
}
