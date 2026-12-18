'use client'

import { useRef, useLayoutEffect, useId, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { usePlayerSearch } from '@/hooks/usePlayerSearch'


function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query || query.length < 2) return <>{text}</>
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, idx)}
      <b style={{ color: 'var(--color-blue-text)', fontWeight: 800 }}>{text.slice(idx, idx + query.length)}</b>
      {text.slice(idx + query.length)}
    </>
  )
}

interface PlayerNameInputProps {
  value: string
  setValue: (v: string) => void
  onSubmit: (answer: string) => void
  disabled?: boolean
  placeholder?: string
  submitLabel?: string
  autoFocus?: boolean
  /** 'inline' puts the button beside the field, for a bar docked to the bottom of the page. */
  layout?: 'stacked' | 'inline'
  /** Always open the list above the field, best match nearest the field. */
  openUp?: boolean
}

/**
 * The freetext guess: a 56px field with a blue focus border and an autocomplete
 * list (matched letters bold in blue text), then the lamp button that locks it in.
 * One answer, no changes after this.
 */
export function PlayerNameInput({
  value,
  setValue,
  onSubmit,
  disabled = false,
  placeholder = 'Full name or last name',
  submitLabel = 'Lock in',
  autoFocus = false,
  layout = 'stacked',
  openUp = false,
}: PlayerNameInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const anchorRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()
  const [placement, setPlacement] = useState({ above: false, maxHeight: 320 })

  const {
    suggestions,
    showSuggestions,
    activeIndex,
    handleChange,
    handleKeyDown,
    handleSuggestionPick,
    handleFocus,
    handleBlur,
  } = usePlayerSearch({ value, setValue, onSubmit })

  const isOpen = showSuggestions && suggestions.length > 0 && !disabled
  useLayoutEffect(() => {
    if (!isOpen) return
    function measure() {
      const rect = anchorRef.current?.getBoundingClientRect()
      if (!rect) return
      const viewport = window.visualViewport
      const top = viewport?.offsetTop ?? 0
      const bottom = top + (viewport?.height ?? window.innerHeight)
      const below = Math.max(0, bottom - rect.bottom - 12)
      const above = Math.max(0, rect.top - top - 12)
      const desired = Math.min(320, suggestions.length * 54)
      const openAbove = openUp || (below < desired && above > below)
      const maxHeight = Math.min(320, openAbove ? above : below)
      setPlacement(previous => previous.above === openAbove && previous.maxHeight === maxHeight
        ? previous : { above: openAbove, maxHeight })
    }
    measure()
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    window.visualViewport?.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('scroll', measure)
    const observer = new ResizeObserver(measure)
    if (anchorRef.current) observer.observe(anchorRef.current)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
      window.visualViewport?.removeEventListener('resize', measure)
      window.visualViewport?.removeEventListener('scroll', measure)
      observer.disconnect()
    }
  }, [isOpen, suggestions.length, openUp])

  // Above the field the list runs bottom to top, so the arrow keys swap to match what is seen.
  const flipped = openUp && placement.above
  function onKeyDown(e: React.KeyboardEvent) {
    if (flipped && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      handleKeyDown({ key: e.key === 'ArrowUp' ? 'ArrowDown' : 'ArrowUp', preventDefault: () => e.preventDefault() } as React.KeyboardEvent)
      return
    }
    handleKeyDown(e)
  }
  const inline = layout === 'inline'

  useLayoutEffect(() => {
    if (isOpen && activeIndex >= 0) {
      listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' })
    }
  }, [isOpen, activeIndex])

  function handleSubmit() {
    if (!value.trim()) return
    onSubmit(value.trim())
  }

  return (
    <div ref={anchorRef} className={`relative min-w-0 ${isOpen ? 'z-50' : ''}`}>
      <div className={inline ? 'flex items-stretch gap-2' : 'flex flex-col gap-2.5'}>
        <div className="sm-field" style={inline ? { flex: 1, minWidth: 0, height: 60, borderRadius: 14 } : undefined}>
          <input
            ref={inputRef}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={handleFocus}
            onBlur={handleBlur}
            disabled={disabled}
            placeholder={placeholder}
            autoComplete="off"
            autoCapitalize="words"
            role="combobox"
            aria-label="Player name"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls={isOpen ? listId : undefined}
            aria-activedescendant={isOpen && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
            autoFocus={autoFocus}
          />
        </div>
        <button type="button" onClick={handleSubmit} disabled={disabled || !value.trim()} className={inline ? 'sm-btn sm-btn--primary shrink-0' : 'sm-btn sm-btn--primary sm-btn--block'}>
          {submitLabel}
        </button>
      </div>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Player suggestions"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className={`absolute inset-x-0 z-50 overflow-y-auto overscroll-contain ${flipped ? 'flex flex-col-reverse' : ''}`}
            style={{
              top: placement.above ? undefined : 60,
              bottom: placement.above ? `calc(100% + ${openUp ? 8 : 4}px)` : undefined,
              maxHeight: placement.maxHeight,
              borderRadius: 14,
              background: 'var(--color-panel)',
              border: '1px solid var(--color-line-strong)',
            }}
          >
            {suggestions.map((name, i) => (
              <button
                key={`${name}-${i}`}
                type="button"
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                tabIndex={-1}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => handleSuggestionPick(name)}
                className="block min-h-[52px] w-full shrink-0 px-4 py-3 text-left break-words"
                style={{
                  fontFamily: 'var(--font-body)',
                  fontWeight: 500,
                  fontSize: 18,
                  color: 'var(--color-text)',
                  background: i === activeIndex ? 'var(--color-blue-tint)' : 'transparent',
                  border: 0,
                  borderBottom: '1px solid var(--color-line)',
                  cursor: 'pointer',
                }}
              >
                <HighlightMatch text={name} query={value} />
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
