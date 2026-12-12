import { useCallback } from 'react'
import { useResource } from '../../hooks/useResource'
import { listEvents, searchEvents } from './api'
import type { EventItem } from './types'

const EMPTY_EVENTS: EventItem[] = []

export function useEvents(name = '', category = '') {
  const load = useCallback(
    (signal: AbortSignal) => {
      return name || category
        ? searchEvents({ name: name || undefined, category: category || undefined }, signal)
        : listEvents(signal)
    },
    [name, category],
  )
  return useResource(load, EMPTY_EVENTS)
}
