import { useEffect, useLayoutEffect, useState } from 'react'
import type { ThemeMode } from '../components/ui/ThemeToggle'
import { useMediaQuery } from '../hooks/useMediaQuery'

const THEME_KEY = 'eventide-theme'
type ThemePreference = ThemeMode | 'system'

function readPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_KEY)
    if (value === 'light' || value === 'dark') return value
  } catch {
    // The current tab still supports theme switching when storage is unavailable.
  }
  return 'system'
}

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(readPreference)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const theme = preference === 'system' ? (systemDark ? 'dark' : 'light') : preference

  useLayoutEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.classList.toggle('light', theme === 'light')
  }, [theme])

  useEffect(() => {
    try {
      if (preference === 'system') localStorage.removeItem(THEME_KEY)
      else localStorage.setItem(THEME_KEY, preference)
    } catch {
      // Theme is already applied for this tab.
    }
  }, [preference])

  return { theme, toggleTheme: () => setPreference(theme === 'dark' ? 'light' : 'dark') }
}
