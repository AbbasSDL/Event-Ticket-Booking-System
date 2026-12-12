import { useState } from 'react'
import EventPassArtwork from '../../components/ui/EventPassArtwork'
import type { EventItem } from './types'

interface EventMediaProps {
  event: EventItem
  featured?: boolean
  priority?: boolean
  accentColor?: string
}

export default function EventMedia({ event, featured, priority, accentColor }: EventMediaProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const url = event.image_url
  const imageUrl = url !== failedUrl ? url : null

  if (!imageUrl) {
    return featured ? (
      <div
        aria-hidden="true"
        className="absolute inset-0 overflow-hidden bg-linear-to-br from-primary-tint via-surface to-neutral-300 dark:to-neutral-900"
      >
        <div className="absolute -right-4 top-1/2 w-[58%] -translate-y-1/2 opacity-75">
          <EventPassArtwork accentColor={accentColor} eventCode={event.event_code} />
        </div>
      </div>
    ) : (
      <span
        aria-hidden="true"
        className="absolute right-4 top-0 text-6xl font-black tracking-tighter text-white/10"
      >
        {event.event_code.slice(0, 3)}
      </span>
    )
  }

  if (!featured) {
    return (
      <img
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        decoding="async"
        loading="lazy"
        onError={() => setFailedUrl(imageUrl)}
        referrerPolicy="no-referrer"
        src={imageUrl}
      />
    )
  }

  return (
    <div aria-hidden="true" className="absolute inset-0">
      <img
        alt=""
        className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl"
        decoding="async"
        referrerPolicy="no-referrer"
        src={imageUrl}
      />
      <img
        alt=""
        className="featured-event-image absolute inset-0 h-full w-full object-contain object-right"
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        onError={() => setFailedUrl(imageUrl)}
        referrerPolicy="no-referrer"
        src={imageUrl}
      />
    </div>
  )
}
