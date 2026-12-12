export type ThemeMode = 'light' | 'dark'

interface ThemeToggleProps {
  theme: ThemeMode
  onToggle: () => void
}

export default function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark'

  return (
    <button
      aria-label={`Switch to ${nextTheme} mode`}
      className="glass-pill grid h-10 w-10 shrink-0 place-items-center rounded-full text-xl transition hover:border-primary/60 hover:text-primary"
      onClick={onToggle}
      type="button"
    >
      <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
    </button>
  )
}
