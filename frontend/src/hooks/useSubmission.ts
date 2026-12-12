import { useRef, useState } from 'react'

/** Lock immediately, including submissions queued before React renders disabled controls. */
export function useSubmission() {
  const inFlight = useRef(false)
  const [isPending, setPending] = useState(false)

  async function submit(action: () => Promise<void>) {
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    try {
      await action()
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return { isPending, submit }
}
