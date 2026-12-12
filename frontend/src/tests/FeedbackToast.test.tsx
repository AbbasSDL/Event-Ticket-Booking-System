import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import FeedbackToast from '../components/ui/FeedbackToast'

describe('FeedbackToast', () => {
  it('shows an accessible error popup and allows dismissal', () => {
    const onDismiss = vi.fn()
    render(
      <FeedbackToast message="Could not save your profile." onDismiss={onDismiss} type="error" />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent('Could not save your profile.')
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
    expect(onDismiss).toHaveBeenCalledOnce()
  })

  it('announces success as a status popup', () => {
    render(
      <FeedbackToast message="Your profile has been updated." onDismiss={vi.fn()} type="success" />,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Your profile has been updated.')
  })
})
