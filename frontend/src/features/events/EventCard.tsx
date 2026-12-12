import type { ReactNode } from 'react'
import { formatDateTime, formatMoney } from '../../utils/format'
import { eventCardStyle, getEventAccent, trackEventHover } from './eventAppearance'
import EventMedia from './EventMedia'
import type { EventItem } from './types'

interface EventCardProps {
  event: EventItem
  heading: 'h2' | 'h3'
  actions: ReactNode
}

export default function EventCard({ event, actions, heading: Heading }: EventCardProps) {
  const accent = getEventAccent(event)
  const accentShadow = accent.secondaryGlow
    ? `0 0 28px ${accent.glow}, 0 0 18px ${accent.secondaryGlow}, inset 0 0 0 1px ${accent.glow}`
    : `0 0 28px ${accent.glow}, inset 0 0 0 1px ${accent.glow}`

  return (
    <article
      className="eventide-hover-card glass-card group min-w-0 overflow-hidden rounded-[1.75rem]"
      onPointerMove={trackEventHover}
      style={eventCardStyle(accentShadow)}
    >
      <div className="relative flex h-40 items-end overflow-hidden bg-linear-to-br from-neutral-950 via-neutral-800 to-neutral-500 p-5 text-white">
        <EventMedia event={event} />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_75%_25%,rgba(255,255,255,0.24),transparent_38%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-linear-to-t from-black/65 via-transparent to-white/10 dark:from-black/80 dark:via-black/15 dark:to-black/10"
        />
        <span
          className="relative max-w-full rounded-full border border-white/30 px-3 py-1 text-xs font-semibold wrap-anywhere backdrop-blur-md"
          style={{ backgroundColor: accent.badgeBackground, color: accent.badgeText }}
        >
          {event.category}
        </span>
      </div>
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <div className="min-w-0 flex-1 basis-32 wrap-anywhere">
            <Heading className="text-xl font-semibold">{event.name}</Heading>
            <p className="mt-2 text-sm text-ink-muted">
              {event.venue} ·{' '}
              <time dateTime={event.starts_at}>{formatDateTime(event.starts_at)}</time>
            </p>
          </div>
          <span className="max-w-full text-xs font-medium wrap-anywhere text-ink-muted sm:max-w-44">
            {event.event_code}
          </span>
        </div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-semibold">{formatMoney(event.ticket_price)}</p>
            <p className="mt-1 text-xs text-ink-muted">{event.seats_available} seats available</p>
          </div>
          {actions}
        </div>
      </div>
    </article>
  )
}
