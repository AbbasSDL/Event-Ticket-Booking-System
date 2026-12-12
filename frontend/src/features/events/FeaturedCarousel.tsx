import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { formatDateTime } from '../../utils/format'
import BookTicketsButton from './BookTicketsButton'
import { eventCardStyle, getEventAccent, trackEventHover } from './eventAppearance'
import EventMedia from './EventMedia'
import type { EventItem } from './types'

const SLIDE_DURATION_MS = 6000

interface FeaturedCarouselProps {
  events: EventItem[]
  busy: boolean
  now: number
  checkoutOpen: boolean
  onBook: (event: EventItem) => void
}

export default function FeaturedCarousel({
  events,
  busy,
  checkoutOpen,
  now,
  onBook,
}: FeaturedCarouselProps) {
  const [activeId, setActiveId] = useState(events[0]?.id)
  const [rotation, setRotation] = useState<'default' | 'playing' | 'paused'>('default')
  const [hovered, setHovered] = useState(false)
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const rotationControl = useRef<HTMLButtonElement>(null)
  const activeIndex = Math.max(
    0,
    events.findIndex((event) => event.id === activeId),
  )
  const activeEvent = events[activeIndex]
  const rotationEnabled = rotation === 'playing' || (rotation === 'default' && !reducedMotion)
  const rotating = rotationEnabled && !hovered && !checkoutOpen && events.length > 1

  useEffect(() => {
    if (!rotating) return
    const timer = window.setTimeout(
      () => setActiveId(events[(activeIndex + 1) % events.length]?.id),
      SLIDE_DURATION_MS,
    )
    return () => window.clearTimeout(timer)
  }, [activeIndex, events, rotating])

  if (!activeEvent) return null

  function select(index: number) {
    const event = events[index]
    if (event) setActiveId(event.id)
    setRotation('paused')
  }

  function move(direction: -1 | 1) {
    select((activeIndex + direction + events.length) % events.length)
  }

  function handleKey(event: KeyboardEvent) {
    if (events.length < 2) return
    if (event.key === 'ArrowLeft') move(-1)
    else if (event.key === 'ArrowRight') move(1)
    else if (event.key === 'Home') select(0)
    else if (event.key === 'End') select(events.length - 1)
    else return
    event.preventDefault()
  }

  const accent = getEventAccent(activeEvent)
  const accentShadow = accent.secondaryGlow
    ? `0 18px 48px -30px ${accent.glow}, 0 0 24px ${accent.secondaryGlow}`
    : `0 18px 48px -30px ${accent.glow}`

  return (
    <section
      aria-label="Featured events"
      aria-roledescription="carousel"
      onFocus={(event) => {
        if (
          !event.currentTarget.contains(event.relatedTarget) &&
          (event.target !== rotationControl.current || event.target.matches(':focus-visible'))
        ) {
          setRotation('paused')
        }
      }}
      onKeyDown={handleKey}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setHovered(true)
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <p aria-live={rotating ? 'off' : 'polite'} className="sr-only">
        Featured event {activeIndex + 1} of {events.length}: {activeEvent.name}
      </p>
      <section
        aria-label="Featured event"
        aria-roledescription="slide"
        className="eventide-hover-card glass-card featured-slide-in relative isolate min-h-[420px] overflow-hidden rounded-[2rem]"
        key={activeEvent.id}
        onPointerMove={trackEventHover}
        role="group"
        style={eventCardStyle(accentShadow)}
      >
        <EventMedia
          accentColor={accent.rimColor}
          event={activeEvent}
          featured
          priority={activeIndex === 0}
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-r from-canvas via-canvas/84 to-transparent dark:from-canvas dark:via-canvas/75 dark:to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-black/20 via-transparent to-white/5 dark:from-black/30 dark:to-black/5"
        />
        <div className="relative z-10 flex min-h-[420px] items-center p-6 sm:p-10 lg:p-12">
          <div className="w-full max-w-2xl wrap-anywhere lg:max-w-[68%]">
            <span
              className="inline-flex max-w-full rounded-full border border-accent/30 px-3 py-1 text-xs font-semibold"
              style={{ backgroundColor: accent.badgeBackground, color: accent.badgeText }}
            >
              {activeEvent.category}
            </span>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">
              Featured event
            </p>
            <h2 className="mt-2 text-3xl leading-tight font-semibold tracking-tight sm:text-4xl lg:text-5xl">
              {activeEvent.name}
            </h2>
            <p className="mt-4 text-sm text-ink-muted sm:text-base">
              {activeEvent.venue} <span aria-hidden="true">·</span>{' '}
              <time dateTime={activeEvent.starts_at}>{formatDateTime(activeEvent.starts_at)}</time>
            </p>
            <p className="mt-3 max-w-xl leading-7 text-ink-muted">
              Find your next memorable moment at this featured event.
            </p>
            <BookTicketsButton busy={busy} event={activeEvent} featured now={now} onBook={onBook} />
          </div>
        </div>
      </section>
      {events.length > 1 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div aria-label="Choose featured event" className="flex items-center gap-1" role="group">
            {events.map((event, index) => (
              <button
                aria-label={`Show featured event ${index + 1}: ${event.name}`}
                aria-pressed={index === activeIndex}
                className="grid h-8 min-w-7 place-items-center rounded-full px-1"
                key={event.id}
                onClick={() => select(index)}
                type="button"
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 rounded-full transition-all ${index === activeIndex ? 'w-7 bg-primary' : 'w-2.5 bg-ink-muted/55'}`}
                />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              aria-label="Previous featured event"
              className="glass-pill grid h-10 w-10 place-items-center rounded-full transition hover:border-primary hover:text-primary"
              onClick={() => move(-1)}
              type="button"
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              aria-label={rotationEnabled ? 'Pause featured events' : 'Play featured events'}
              className="glass-pill min-h-10 rounded-full px-4 py-2 text-xs font-semibold transition hover:border-primary hover:text-primary"
              onClick={() => setRotation(rotationEnabled ? 'paused' : 'playing')}
              ref={rotationControl}
              type="button"
            >
              {rotationEnabled ? 'Pause' : 'Play'}
            </button>
            <button
              aria-label="Next featured event"
              className="glass-pill grid h-10 w-10 place-items-center rounded-full transition hover:border-primary hover:text-primary"
              onClick={() => move(1)}
              type="button"
            >
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
