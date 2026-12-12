import { useState } from 'react'
import type { Category } from './EventFilters'

export function useEventFilters() {
  const [draft, setDraft] = useState('')
  const [filters, setFilters] = useState<{ name: string; category: Category }>({
    name: '',
    category: '',
  })

  return {
    draft,
    filters,
    setDraft,
    changeCategory: (category: Category) => setFilters({ name: draft.trim(), category }),
    search: () => setFilters((current) => ({ ...current, name: draft.trim() })),
    clear: () => {
      setDraft('')
      setFilters((current) => ({ ...current, name: '' }))
    },
  }
}
