import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../app/App'
import { readSession, saveSession } from '../services/session'

afterEach(() => {
  cleanup()
  sessionStorage.clear()
  localStorage.clear()
  document.documentElement.classList.remove('dark', 'light')
  vi.restoreAllMocks()
  window.history.pushState({}, '', '/')
})

describe('homepage authentication', () => {
  it('switches between light and dark themes and remembers the selection', () => {
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('eventide-theme')).toBe('dark')
    expect(screen.getByRole('button', { name: 'Switch to light mode' })).toBeInTheDocument()
  })

  it('shows sign-in immediately on the homepage with user and admin tabs', () => {
    render(<App />)

    expect(screen.getByRole('heading', { name: 'User sign in' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'User' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Admin' })).toBeInTheDocument()
  })

  it('opens the admin tab for the legacy admin sign-in route', () => {
    window.history.pushState({}, '', '/admin/login')

    render(<App />)

    expect(screen.getByRole('tab', { name: 'Admin' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { name: 'Admin sign in' })).toBeInTheDocument()
  })

  it('returns to admin sign-in when the API rejects an expired token', async () => {
    sessionStorage.setItem('access_token', 'expired-admin-token')
    sessionStorage.setItem('account_role', 'admin')
    sessionStorage.setItem('profile_complete', 'true')
    window.history.pushState({}, '', '/admin/home')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Invalid or missing authentication token' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Admin sign in' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your session expired or is invalid. Please sign in again.',
    )
    expect(readSession()).toBeNull()
    expect(window.location.pathname).toBe('/admin/login')
  })

  it('clears an expired shared session when a new tab opens the homepage', () => {
    saveSession({
      access_token: 'expired-admin-token',
      token_type: 'bearer',
      expires_in: 60,
      role: 'admin',
      profile_complete: true,
    })
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_001)

    render(<App />)

    expect(screen.getByRole('heading', { name: 'User sign in' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Your session expired or is invalid.')
    expect(readSession()).toBeNull()
    expect(window.location.pathname).toBe('/')
  })

  it('uses the shared login API and stores a token only for the matching role', async () => {
    window.history.pushState({}, '', '/admin/login')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async (input) =>
        new Response(
          JSON.stringify(
            String(input) === '/api/auth/login'
              ? {
                  access_token: 'signed-admin-token',
                  token_type: 'bearer',
                  expires_in: 1800,
                  role: 'admin',
                  profile_complete: true,
                }
              : { items: [] },
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    )
    render(<App />)

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'admin@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct-horse-battery' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Admin sign in' }))

    expect(await screen.findByRole('heading', { name: 'Event management' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@example.com',
          password: 'correct-horse-battery',
        }),
      }),
    )
    expect(readSession()).toMatchObject({ token: 'signed-admin-token', role: 'admin' })
  })

  it('rejects a regular-user account at the admin login screen', async () => {
    window.history.pushState({}, '', '/admin/login')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: 'signed-user-token',
          token_type: 'bearer',
          expires_in: 1800,
          role: 'user',
          profile_complete: true,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    render(<App />)

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'user@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct-horse-battery' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Admin sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This account does not have admin access.',
    )
    expect(readSession()).toBeNull()
  })

  it('shows a safe fallback for a plain-text server error', async () => {
    window.history.pushState({}, '', '/user/login')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response('Internal Server Error', {
        status: 500,
        headers: { 'Content-Type': 'text/plain' },
      }),
    )
    render(<App />)

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'user@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct-horse-battery' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'User sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server is unavailable. Please try again shortly.',
    )
  })

  it('registers a user with profile details and then returns to sign in', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 1,
          email: 'new-user@example.com',
          full_name: 'New User',
          phone_number: '+919876543210',
          gender: 'Other',
          address: '100 Event Street',
          role: 'user',
          created_at: '2026-12-11T00:00:00Z',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    render(<App />)

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'New User' },
    })
    const phone = screen.getByLabelText('Phone number')
    expect(phone).toHaveAttribute('maxlength', '10')
    fireEvent.change(phone, { target: { value: '98765432100' } })
    expect(phone).toHaveValue('')
    fireEvent.change(phone, { target: { value: '+91 98765-43210' } })
    fireEvent.change(screen.getByRole('combobox', { name: /^Gender\b/ }), {
      target: { value: 'Other' },
    })
    fireEvent.change(screen.getByLabelText('Address (optional)'), {
      target: { value: '100 Event Street' },
    })
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'new-user@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct-horse-battery' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create your account' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Account created. You can now sign in.',
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          email: 'new-user@example.com',
          password: 'correct-horse-battery',
          full_name: 'New User',
          phone_number: '+919876543210',
          gender: 'Other',
          address: '100 Event Street',
        }),
      }),
    )
    expect(screen.getByRole('button', { name: 'User sign in' })).toBeInTheDocument()
    expect(readSession()).toBeNull()
  })

  it('does not offer public registration in the admin tab', () => {
    window.history.pushState({}, '', '/admin/login')

    render(<App />)

    fireEvent.click(screen.getByRole('tab', { name: 'Admin' }))
    expect(screen.queryByRole('button', { name: 'Create account' })).not.toBeInTheDocument()
  })

  it('requires an admin to complete their profile after signing in', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (String(input) === '/api/auth/login') {
        return new Response(
          JSON.stringify({
            access_token: 'signed-admin-token',
            token_type: 'bearer',
            expires_in: 1800,
            role: 'admin',
            profile_complete: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (String(input) === '/api/auth/profile') {
        expect(init?.method).toBe('PUT')
        return new Response(
          JSON.stringify({
            id: 1,
            email: 'admin@example.com',
            full_name: 'Admin Example',
            phone_number: null,
            gender: null,
            address: null,
            role: 'admin',
            created_at: '2026-12-11T00:00:00Z',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })
    window.history.pushState({}, '', '/admin/login')
    render(<App />)

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'admin@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'correct-horse-battery' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Admin sign in' }))

    expect(
      await screen.findByRole('heading', { name: 'Complete your profile' }),
    ).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Admin Example' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }))

    expect(await screen.findByRole('heading', { name: 'Event management' })).toBeInTheDocument()
    expect(readSession()?.profileComplete).toBe(true)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/profile',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          full_name: 'Admin Example',
          phone_number: null,
          gender: null,
          address: null,
        }),
      }),
    )
  })
})

it('discards a portal sign-in response after browser history changes the portal', async () => {
  window.history.replaceState(null, '', '/admin/login')
  let finish: (response: Response) => void = () => undefined
  const send = vi.spyOn(globalThis, 'fetch').mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve
    }),
  )
  render(<App />)
  fireEvent.change(screen.getByLabelText('Email address'), {
    target: { value: 'admin@example.com' },
  })
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'synthetic-only-password' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Admin sign in' }))
  expect(send).toHaveBeenCalledTimes(1)

  act(() => {
    window.history.replaceState(null, '', '/')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await act(async () => {
    finish(
      Response.json({
        access_token: 'synthetic-test-token',
        token_type: 'bearer',
        expires_in: 120,
        role: 'admin',
        profile_complete: true,
      }),
    )
  })

  await waitFor(() => expect(screen.getByRole('button', { name: 'User sign in' })).toBeEnabled())
  expect(readSession()).toBeNull()
})
