'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * A centred panel over the `color-scrim`. Escape and a scrim click close it; focus
 * moves into the panel on open and returns on close.
 */
export function IceModal({
  open,
  onClose,
  label,
  children,
  width = 520,
}: {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
  width?: number
}) {
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" style={{ background: 'var(--color-scrim)' }} onClick={onClose}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full flex-col gap-5 overflow-auto outline-none"
        style={{
          maxWidth: width,
          padding: 24,
          borderRadius: 'var(--radius-panel)',
          background: 'var(--color-panel)',
          color: 'var(--color-text)',
          border: '1px solid var(--color-line-strong)',
        }}
      >
        {children}
      </div>
    </div>
  )
}
