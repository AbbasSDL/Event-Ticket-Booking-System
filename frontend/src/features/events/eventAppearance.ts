import type { CSSProperties, PointerEvent } from 'react'
import type { EventItem } from './types'

interface EventAccent {
  badgeBackground: string
  badgeText: string
  glow: string
  rimColor: string
  secondaryGlow?: string
}

export function getEventAccent(event: EventItem): EventAccent {
  const identity = `${event.event_code} ${event.name}`.toLowerCase()

  if (identity.includes('nvidia') || identity.includes('gtc')) {
    return {
      badgeBackground: '#eef7e0',
      badgeText: '#3b5e00',
      glow: 'rgba(118, 185, 0, 0.25)',
      rimColor: '#76b900',
    }
  }
  if (identity.includes('q2b')) {
    return {
      badgeBackground: '#eff6ff',
      badgeText: '#1d4ed8',
      glow: 'rgba(59, 130, 246, 0.24)',
      rimColor: '#3b82f6',
      secondaryGlow: 'rgba(217, 119, 6, 0.2)',
    }
  }
  if (identity.includes('neurips')) {
    return {
      badgeBackground: '#f3e8ff',
      badgeText: '#5b21b6',
      glow: 'rgba(124, 58, 237, 0.24)',
      rimColor: '#7c3aed',
    }
  }
  if (identity.includes('ieee') || identity.includes('qce')) {
    return {
      badgeBackground: '#e0f2fe',
      badgeText: '#0369a1',
      glow: 'rgba(14, 165, 233, 0.24)',
      rimColor: '#0ea5e9',
    }
  }
  return {
    badgeBackground: '#d6e0f5',
    badgeText: '#1c2541',
    glow: 'rgba(255, 255, 255, 0.14)',
    rimColor: '#a4abb5',
  }
}

type EventCardStyle = CSSProperties & { '--event-card-shadow': string }

export function eventCardStyle(shadow: string): EventCardStyle {
  return { '--event-card-shadow': shadow }
}

export function trackEventHover(event: PointerEvent<HTMLElement>) {
  if (event.pointerType === 'touch') return
  const bounds = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--cursor-x', `${event.clientX - bounds.left}px`)
  event.currentTarget.style.setProperty('--cursor-y', `${event.clientY - bounds.top}px`)
}
