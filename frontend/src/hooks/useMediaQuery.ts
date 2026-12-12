import { useCallback, useSyncExternalStore } from 'react'

export function useMediaQuery(query: string) {
  const subscribe = useCallback(
    (update: () => void) => {
      const preference = window.matchMedia?.(query)
      preference?.addEventListener?.('change', update)
      return () => preference?.removeEventListener?.('change', update)
    },
    [query],
  )

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(query).matches ?? false,
    () => false,
  )
}
