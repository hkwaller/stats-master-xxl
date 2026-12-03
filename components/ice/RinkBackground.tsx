'use client'

import { useEffect, useRef, useState } from 'react'

// Center Ice "RinkBackground": the real rink markings at low strength, lying down on
// landscape screens and standing up on portrait ones, fitted so the boards stay in
// view. A 2000 × 850 rink, 10 units per foot. Colours come from the color-rink-*
// tokens, which are already faint per theme. Texture only, never information.

const R = 'var(--color-rink-red)'
const B = 'var(--color-rink-blue)'
const K = 'var(--color-rink-boards)'

function viewBox(vert: boolean, w: number, h: number) {
  const W = vert ? 850 : 2000
  const H = vert ? 2000 : 850
  const m = vert ? 24 : 60
  const a = w / h
  const vbW = Math.max(W + 2 * m, (H + 2 * m) * a)
  const vbH = vbW / a
  return [-(vbW - W) / 2, -(vbH - H) / 2, vbW, vbH].map(Math.round).join(' ')
}

export function RinkMarkings({ orient, width, height }: { orient: 'h' | 'v'; width: number; height: number }) {
  const vert = orient === 'v'
  return (
    <svg width="100%" height="100%" viewBox={viewBox(vert, width, height)} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g transform={vert ? 'translate(850 0) rotate(90)' : undefined}>
        <rect x="0" y="0" width="2000" height="850" rx="280" fill="none" stroke={K} strokeWidth="6" />
        <path d="M110 40 V810 M1890 40 V810" stroke={R} strokeWidth="4" />
        <path d="M750 0 V850 M1250 0 V850" stroke={B} strokeWidth="14" />
        <path d="M1000 0 V850" stroke={R} strokeWidth="14" />
        <circle cx="1000" cy="425" r="150" fill="none" stroke={B} strokeWidth="5" />
        <circle cx="1000" cy="425" r="7" fill={B} />
        <g fill="none" stroke={R} strokeWidth="5">
          <circle cx="310" cy="205" r="150" />
          <circle cx="310" cy="645" r="150" />
          <circle cx="1690" cy="205" r="150" />
          <circle cx="1690" cy="645" r="150" />
          <path d="M160 185v-22M160 225v22M460 185v-22M460 225v22M160 625v-22M160 665v22M460 625v-22M460 665v22M1540 185v-22M1540 225v22M1840 185v-22M1840 225v22M1540 625v-22M1540 665v22M1840 625v-22M1840 665v22" />
        </g>
        <g fill={R}>
          <circle cx="310" cy="205" r="11" />
          <circle cx="310" cy="645" r="11" />
          <circle cx="1690" cy="205" r="11" />
          <circle cx="1690" cy="645" r="11" />
          <circle cx="800" cy="205" r="9" />
          <circle cx="800" cy="645" r="9" />
          <circle cx="1200" cy="205" r="9" />
          <circle cx="1200" cy="645" r="9" />
        </g>
        <path d="M110 365 A60 60 0 0 1 110 485 Z M1890 365 A60 60 0 0 0 1890 485 Z" fill="var(--color-rink-crease)" stroke={R} strokeWidth="4" />
        <path d="M110 395 H76 V455 H110 M1890 395 H1924 V455 H1890" fill="none" stroke={K} strokeWidth="5" />
      </g>
    </svg>
  )
}

/**
 * Place as a child of a page root with `sm-has-rink` (position relative, isolation
 * isolate). Pass `orient` to force a direction; by default it follows the box:
 * lying down when wider than tall, standing up otherwise.
 */
export function RinkBackground({
  orient,
  width,
  height,
  fixed = false,
}: {
  orient?: 'h' | 'v'
  width?: number
  height?: number
  /** Pin to the viewport on pages that scroll, so the rink stays in view. */
  fixed?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<{ w: number; h: number }>({ w: width ?? 1920, h: height ?? 1080 })

  useEffect(() => {
    if (width && height) return
    const el = ref.current
    if (!el) return
    const measure = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setBox({ w: r.width, h: r.height })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [width, height])

  const o = orient ?? (box.w >= box.h ? 'h' : 'v')
  return (
    <div ref={ref} className={fixed ? 'sm-rink sm-rink--fixed' : 'sm-rink'} aria-hidden="true">
      <RinkMarkings orient={o} width={box.w} height={box.h} />
    </div>
  )
}
