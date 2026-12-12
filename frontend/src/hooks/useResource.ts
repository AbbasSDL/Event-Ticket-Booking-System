import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../services/apiError'

interface Resource<T> {
  data: T
  isLoading: boolean
  error: string
}

/** Load on entry and allow explicit refreshes. A superseded read cannot update state. */
export function useResource<T>(
  load: (signal: AbortSignal) => Promise<T>,
  initialData: T,
  enabled = true,
) {
  const [resource, setResource] = useState<Resource<T>>({
    data: initialData,
    isLoading: enabled,
    error: '',
  })
  const activeRequest = useRef<AbortController | null>(null)

  const refresh = useCallback(async () => {
    activeRequest.current?.abort()
    const controller = new AbortController()
    activeRequest.current = controller
    setResource((current) => ({ ...current, isLoading: true, error: '' }))

    try {
      const data = await load(controller.signal)
      if (controller.signal.aborted) return undefined
      setResource({ data, isLoading: false, error: '' })
      return data
    } catch (error) {
      if (!controller.signal.aborted) {
        setResource((current) => ({ ...current, isLoading: false, error: errorMessage(error) }))
      }
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
    return undefined
  }, [load])

  useEffect(() => {
    if (!enabled) return
    void refresh()
    return () => activeRequest.current?.abort()
  }, [enabled, refresh])

  function updateData(update: (data: T) => T) {
    setResource((current) => ({ ...current, data: update(current.data) }))
  }

  return { ...resource, refresh, updateData }
}
