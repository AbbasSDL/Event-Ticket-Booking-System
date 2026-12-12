import { useEffect, useState } from 'react'

/** A list needs one timer to update every availability label at the next event start. */
export function useNextEventStart(events: readonly { starts_at: string }[]) {
  const [now, setNow] = useState(Date.now)

  useEffect(() => {
    let next = Infinity
    for (const event of events) {
      const start = Date.parse(event.starts_at)
      if (start > now && start < next) next = start
    }
    if (!Number.isFinite(next)) return
    const delay = Math.max(0, next - Date.now())
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(delay, 2_147_483_647))
    return () => window.clearTimeout(timer)
  }, [events, now])

  return now
}
