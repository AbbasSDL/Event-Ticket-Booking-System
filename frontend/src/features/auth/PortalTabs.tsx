import type { KeyboardEvent } from 'react'
import type { AccountRole } from '../../types/account'

const ROLES = ['user', 'admin'] as const

interface PortalTabsProps {
  role: AccountRole
  disabled: boolean
  onSelect: (role: AccountRole) => void
}

export default function PortalTabs({ role, disabled, onSelect }: PortalTabsProps) {
  function handleKey(event: KeyboardEvent) {
    if (disabled) return
    let next: AccountRole
    if (event.key === 'Home') next = 'user'
    else if (event.key === 'End') next = 'admin'
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      next = role === 'user' ? 'admin' : 'user'
    else return
    event.preventDefault()
    onSelect(next)
    document.getElementById(`${next}-portal-tab`)?.focus()
  }

  return (
    <div
      aria-label="Account type"
      className="mb-8 grid grid-cols-2 rounded-full border border-border bg-surface/50 p-1"
      onKeyDown={handleKey}
      role="tablist"
    >
      {ROLES.map((accountRole) => (
        <button
          aria-controls="portal-panel"
          aria-disabled={disabled || undefined}
          aria-selected={role === accountRole}
          className={`rounded-full px-4 py-2.5 text-sm font-semibold transition ${role === accountRole ? 'bg-primary text-on-primary shadow-sm' : 'text-ink-muted hover:text-ink'}`}
          id={`${accountRole}-portal-tab`}
          key={accountRole}
          onClick={() => {
            if (!disabled) onSelect(accountRole)
          }}
          role="tab"
          tabIndex={role === accountRole ? 0 : -1}
          type="button"
        >
          {accountRole === 'user' ? 'User' : 'Admin'}
        </button>
      ))}
    </div>
  )
}
