const CATEGORIES = [
  { label: 'All', query: '' },
  { label: 'Quantum', query: 'Quantum' },
  { label: 'AI & ML', query: 'AI' },
  { label: 'Tech', query: 'Tech' },
  { label: 'Hardware', query: 'Hardware' },
] as const

export type Category = (typeof CATEGORIES)[number]['query']

interface EventFiltersProps {
  draft: string
  category: Category
  onDraftChange: (value: string) => void
  onCategoryChange: (value: Category) => void
  onSearch: () => void
  onClear: () => void
}

export default function EventFilters({
  draft,
  category,
  onDraftChange,
  onCategoryChange,
  onSearch,
  onClear,
}: EventFiltersProps) {
  return (
    <div className="glass-card mb-6 flex flex-col gap-4 rounded-3xl p-4 sm:p-5">
      <div aria-label="Event categories" className="flex flex-wrap gap-2" role="group">
        {CATEGORIES.map((item) => (
          <button
            aria-pressed={category === item.query}
            className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
              category === item.query
                ? 'border-primary bg-primary text-on-primary'
                : 'border-border bg-surface/70 text-ink-muted hover:border-primary/50 hover:text-ink'
            }`}
            key={item.label}
            onClick={() => onCategoryChange(item.query)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault()
          onSearch()
        }}
      >
        <label className="sr-only" htmlFor="event-search">
          Search event names
        </label>
        <input
          className="min-h-11 min-w-0 flex-1 rounded-full border border-border bg-surface px-5 text-ink outline-none transition placeholder:text-ink-muted focus:border-primary"
          id="event-search"
          onChange={(event) => onDraftChange(event.target.value)}
          placeholder="Search events by name"
          type="search"
          value={draft}
        />
        <button
          className="rounded-full bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition hover:bg-primary-hover"
          type="submit"
        >
          Search events
        </button>
        {draft && (
          <button
            className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold transition hover:border-primary hover:text-primary"
            onClick={onClear}
            type="button"
          >
            Clear
          </button>
        )}
      </form>
    </div>
  )
}
