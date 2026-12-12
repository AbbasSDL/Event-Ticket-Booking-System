import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'

interface DialogProps {
  labelledBy: string
  describedBy?: string
  pending?: boolean
  onClose: () => void
  children: ReactNode
}

const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]'

export default function Dialog({
  labelledBy,
  describedBy,
  pending,
  onClose,
  children,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    const initialFocus = dialog.querySelector<HTMLElement>('[data-initial-focus]') ?? dialog
    initialFocus.focus({ preventScroll: true })

    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected &&
        !previousFocus.matches(':disabled')
      ) {
        previousFocus.focus({ preventScroll: true })
      } else {
        document.getElementById('workspace-main')?.focus({ preventScroll: true })
      }
    }
  }, [])

  function handleKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      if (!pending) onClose()
    }
    if (event.key !== 'Tab') return

    const controls = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE),
    ).filter(
      (control) =>
        control.tabIndex >= 0 && !control.matches(':disabled') && !control.closest('[hidden]'),
    )
    const first = controls.at(0)
    const last = controls.at(-1)
    const active = document.activeElement
    if (!first || !last) {
      event.preventDefault()
      return
    }
    if (event.shiftKey && (active === first || !controls.some((control) => control === active))) {
      event.preventDefault()
      last.focus()
    } else if (
      !event.shiftKey &&
      (active === last || !controls.some((control) => control === active))
    ) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <dialog
      aria-describedby={describedBy}
      aria-labelledby={labelledBy}
      aria-modal="true"
      className="eventide-dialog glass-card m-auto max-h-[min(90dvh,calc(100dvh-2rem))] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-3xl p-6 text-ink shadow-2xl sm:p-8"
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onClose()
      }}
      onKeyDown={handleKeyDown}
      ref={ref}
    >
      {children}
    </dialog>
  )
}
