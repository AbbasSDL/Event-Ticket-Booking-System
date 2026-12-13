import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import UserWorkspace from '../app/UserWorkspace'
import AdminEventsPage from '../features/admin/AdminEventsPage'
import {
  bookEvent,
  cancelBooking,
  clearCancelledBookings,
  listMyBookings,
} from '../features/bookings/api'
import type { BookingItem } from '../features/bookings/types'
import {
  createEvent,
  deleteEvent,
  importEventPreview,
  listEvents,
  previewEventImage,
  searchEvents,
  uploadEventImage,
  updateEvent,
} from '../features/events/api'
import { ApiError } from '../services/apiError'
import type { EventImportPreview, EventItem } from '../features/events/types'
import { getProfile, updateProfile } from '../features/profile/api'

vi.mock('../features/bookings/api', () => ({
  bookEvent: vi.fn(),
  cancelBooking: vi.fn(),
  clearCancelledBookings: vi.fn(),
  listMyBookings: vi.fn(),
}))
vi.mock('../features/events/api', () => ({
  createEvent: vi.fn(),
  deleteEvent: vi.fn(),
  importEventPreview: vi.fn(),
  listEvents: vi.fn(),
  previewEventImage: vi.fn(),
  searchEvents: vi.fn(),
  uploadEventImage: vi.fn(),
  updateEvent: vi.fn(),
}))
vi.mock('../features/profile/api', () => ({ getProfile: vi.fn(), updateProfile: vi.fn() }))

const sampleEvent: EventItem = {
  id: 1,
  event_code: 'MUSIC-01',
  name: 'Summer Concert',
  venue: 'City Hall',
  category: 'Music',
  starts_at: '2030-08-15T18:00:00Z',
  ticket_price: '25.00',
  seats_available: 40,
  image_url: null,
}

const sampleBooking: BookingItem = {
  id: 9,
  event_id: sampleEvent.id,
  tickets: 2,
  total_price: '50.00',
  booked_at: '2030-07-01T10:00:00Z',
  payment_method: 'demo_card',
  status: 'confirmed',
  event: {
    id: sampleEvent.id,
    event_code: sampleEvent.event_code,
    name: sampleEvent.name,
    venue: sampleEvent.venue,
    starts_at: sampleEvent.starts_at,
  },
}

const noop = () => {}

beforeEach(() => {
  window.history.replaceState(null, '', '/user/home')
  vi.resetAllMocks()
  vi.mocked(listEvents).mockResolvedValue([sampleEvent])
  vi.mocked(searchEvents).mockResolvedValue([sampleEvent])
  vi.mocked(bookEvent).mockImplementation(async (_, tickets, paymentMethod) => ({
    ...sampleBooking,
    id: 7,
    tickets,
    total_price: String(Number(sampleEvent.ticket_price) * tickets),
    payment_method: paymentMethod,
  }))
  vi.mocked(listMyBookings).mockResolvedValue([sampleBooking])
  vi.mocked(cancelBooking).mockResolvedValue({
    ...sampleBooking,
    status: 'cancelled',
  })
  vi.mocked(clearCancelledBookings).mockResolvedValue(1)
  vi.mocked(getProfile).mockResolvedValue({
    id: 1,
    email: 'user@example.com',
    full_name: 'Test User',
    phone_number: '+1 555 0100',
    gender: 'Prefer not to say',
    address: null,
    role: 'user',
    created_at: '2030-07-01T10:00:00Z',
  })
  vi.mocked(updateProfile).mockImplementation(async (input) => ({
    id: 1,
    email: 'user@example.com',
    ...input,
    role: 'user',
    created_at: '2030-07-01T10:00:00Z',
  }))
  vi.mocked(createEvent).mockResolvedValue(sampleEvent)
  vi.mocked(uploadEventImage).mockImplementation(async (eventId) => ({
    ...sampleEvent,
    id: eventId,
    image_url: `/media/events/${eventId}.png`,
  }))
  vi.mocked(updateEvent).mockResolvedValue(sampleEvent)
  vi.mocked(deleteEvent).mockResolvedValue(undefined)
})

afterEach(() => {
  cleanup()
})

describe('role-specific home pages', () => {
  it.each([
    ['NVIDIA-GTC', 'NVIDIA GTC', 'AI & Deep Learning', '#eef7e0', '#3b5e00'],
    ['Q2B-QUANTUM', 'Q2B Quantum Computing Conference', 'Quantum Computing', '#eff6ff', '#1d4ed8'],
    ['NEURIPS', 'NeurIPS AI Conference', 'Artificial Intelligence', '#f3e8ff', '#5b21b6'],
    ['IEEE-QCE', 'IEEE Quantum Week', 'Quantum Computing', '#e0f2fe', '#0369a1'],
  ])(
    'uses the event-specific badge palette for %s',
    async (eventCode, name, category, backgroundColor, color) => {
      vi.mocked(listEvents).mockResolvedValue([
        { ...sampleEvent, event_code: eventCode, name, category },
      ])

      render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)

      const featuredCard = await screen.findByRole('group', {
        name: 'Featured event',
      })
      expect(await within(featuredCard).findByText(category)).toHaveStyle({
        backgroundColor,
        color,
      })
    },
  )

  it('renders uploaded event media with theme-aware styling', async () => {
    vi.mocked(listEvents).mockResolvedValue([
      { ...sampleEvent, image_url: '/media/events/summer-concert.png' },
    ])
    const { container } = render(
      <UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />,
    )

    const image = await waitFor(() => {
      const uploadedImage = container.querySelector(
        'section[aria-label="Featured event"] img.featured-event-image',
      )
      if (!(uploadedImage instanceof HTMLImageElement)) {
        throw new Error('The featured event image has not rendered.')
      }
      return uploadedImage
    })
    expect(image).toHaveAttribute('src', '/media/events/summer-concert.png')
    expect(image).toHaveClass('object-contain', 'object-right')
    expect(image?.previousElementSibling).toHaveClass('object-cover', 'blur-2xl')
    expect(image?.parentElement?.nextElementSibling).toHaveClass('dark:via-canvas/75')
  })

  it('features the five newest events in a navigable carousel', async () => {
    vi.mocked(listEvents).mockResolvedValue(
      Array.from({ length: 6 }, (_, index) => ({
        ...sampleEvent,
        id: index + 1,
        event_code: `EVENT-${index + 1}`,
        name: `Event ${index + 1}`,
      })),
    )

    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)

    const featuredCard = await screen.findByRole('group', {
      name: 'Featured event',
    })
    expect(await within(featuredCard).findByRole('heading', { name: 'Event 6' })).toBeVisible()
    expect(
      within(screen.getByRole('region', { name: 'Events' })).getByRole('heading', {
        name: 'Event 6',
      }),
    ).toBeInTheDocument()
    const carouselControls = screen.getByRole('group', {
      name: 'Choose featured event',
    })
    expect(carouselControls.querySelectorAll('button')).toHaveLength(5)
    expect(screen.getByRole('button', { name: 'Show featured event 1: Event 6' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Next featured event' }))

    const nextFeaturedCard = await screen.findByRole('group', {
      name: 'Featured event',
    })
    expect(await within(nextFeaturedCard).findByRole('heading', { name: 'Event 5' })).toBeVisible()
    expect(
      within(screen.getByRole('region', { name: 'Events' })).getByRole('heading', {
        name: 'Event 1',
      }),
    ).toBeInTheDocument()
  })

  it('lets users find an event and confirm a one-ticket booking', async () => {
    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)

    const featuredCard = await screen.findByRole('group', {
      name: 'Featured event',
    })
    expect(
      await within(featuredCard).findByRole('heading', {
        name: 'Summer Concert',
      }),
    ).toBeInTheDocument()
    fireEvent.click(
      within(featuredCard).getByRole('button', {
        name: 'Choose tickets for Summer Concert',
      }),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Confirm demo booking' }))
    await waitFor(() =>
      expect(bookEvent).toHaveBeenCalledWith(1, 1, 'demo_card', sampleEvent.ticket_price),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Demo payment approved. 1 ticket booked for Summer Concert.',
    )
  })

  it('filters discovery events by category', async () => {
    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)

    fireEvent.click(screen.getByRole('button', { name: /^Quantum$/ }))

    await waitFor(() =>
      expect(searchEvents).toHaveBeenCalledWith(
        {
          name: undefined,
          category: 'Quantum',
        },
        expect.any(AbortSignal),
      ),
    )
  })

  it('shows a user ticket list and supports cancelling a booking', async () => {
    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)

    fireEvent.click(screen.getByRole('link', { name: 'My Tickets' }))

    expect(await screen.findByText('Summer Concert')).toBeInTheDocument()
    expect(screen.getByText('2 tickets')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel ticket for Summer Concert' }))

    expect(cancelBooking).not.toHaveBeenCalled()
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm cancellation' }),
    )
    await waitFor(() => expect(cancelBooking).toHaveBeenCalledWith(9))
    expect(await screen.findByRole('status')).toHaveTextContent('Booking cancelled.')
  })

  it('lets users choose ticket quantity and a demo payment method', async () => {
    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)

    const featured = await screen.findByRole('group', { name: 'Featured event' })
    fireEvent.click(
      within(featured).getByRole('button', { name: 'Choose tickets for Summer Concert' }),
    )
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Number of tickets'), {
      target: { value: '3' },
    })
    fireEvent.change(screen.getByLabelText('Payment method'), {
      target: { value: 'demo_upi' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm demo booking' }))

    await waitFor(() =>
      expect(bookEvent).toHaveBeenCalledWith(1, 3, 'demo_upi', sampleEvent.ticket_price),
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Demo payment approved. 3 tickets booked for Summer Concert.',
    )
  })

  it('hides cancelled tickets without removing confirmed bookings', async () => {
    vi.mocked(listMyBookings).mockResolvedValueOnce([
      sampleBooking,
      { ...sampleBooking, id: 10, status: 'cancelled' },
    ])
    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)

    fireEvent.click(screen.getByRole('link', { name: 'My Tickets' }))
    expect(await screen.findAllByText('Summer Concert')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Clear cancelled tickets' }))

    expect(clearCancelledBookings).not.toHaveBeenCalled()
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Hide cancelled tickets' }),
    )
    expect(clearCancelledBookings).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('1 cancelled ticket hidden from your list.')).toBeInTheDocument()
    expect(screen.getByText('Confirmed')).toBeInTheDocument()
    expect(screen.queryByText('Cancelled')).not.toBeInTheDocument()
    expect(screen.getAllByText('Summer Concert')).toHaveLength(1)
  })

  it('displays the signed-in user profile and saves edits', async () => {
    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)

    fireEvent.click(screen.getByRole('link', { name: 'User Account' }))
    expect(await screen.findByText('Test User')).toBeInTheDocument()
    expect(screen.getByText('user@example.com')).toBeInTheDocument()
    expect(screen.getByText('+1 555 0100')).toBeInTheDocument()
    expect(screen.getByText('Not provided')).toBeInTheDocument()
    expect(getProfile).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }))
    const gender = screen.getByRole('combobox', { name: /^Gender\b/ })
    expect(gender).toHaveValue('Prefer not to say')
    expect(within(gender).getByRole('option', { name: 'Prefer not to say' })).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Updated User' },
    })
    fireEvent.change(screen.getByLabelText('Phone number'), {
      target: { value: '8765432109' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))

    expect(updateProfile).toHaveBeenCalledWith({
      full_name: 'Updated User',
      phone_number: '+918765432109',
      gender: 'Prefer not to say',
      address: null,
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Your profile has been updated.')
    expect(await screen.findByText('Updated User')).toBeInTheDocument()
  })

  it('signs out from the user profile', async () => {
    const onLogout = vi.fn()
    render(<UserWorkspace onLogout={onLogout} onToggleTheme={noop} theme="light" />)

    expect(screen.queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'My Profile' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toHaveTextContent('☾')
    fireEvent.click(screen.getByRole('link', { name: 'User Account' }))
    expect(await screen.findByText('Test User')).toBeInTheDocument()
    fireEvent.click(
      within(screen.getByRole('region', { name: 'My Profile' })).getByRole('button', {
        name: 'Sign out',
      }),
    )

    expect(onLogout).toHaveBeenCalledTimes(1)
  })

  it('lets admins create an event from the dashboard', async () => {
    const image = new File(['image'], 'summer-concert.png', {
      type: 'image/png',
    })
    render(<AdminEventsPage />)

    fireEvent.change(screen.getByLabelText('Event code'), {
      target: { value: 'NEW-01' },
    })
    fireEvent.change(screen.getByLabelText('Event name'), {
      target: { value: 'New Event' },
    })
    fireEvent.change(screen.getByLabelText('Venue'), {
      target: { value: 'Main Hall' },
    })
    fireEvent.change(screen.getByLabelText('Category'), {
      target: { value: 'Music' },
    })
    fireEvent.change(screen.getByLabelText('Starts at'), {
      target: { value: '2030-08-15T18:00' },
    })
    fireEvent.change(screen.getByLabelText('Ticket price (INR)'), {
      target: { value: '30.50' },
    })
    fireEvent.change(screen.getByLabelText('Seats available'), {
      target: { value: '50' },
    })
    fireEvent.change(screen.getByLabelText('Upload event image'), {
      target: { files: [image] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create event' }))

    await waitFor(() =>
      expect(createEvent).toHaveBeenCalledWith({
        event_code: 'NEW-01',
        name: 'New Event',
        venue: 'Main Hall',
        category: 'Music',
        starts_at: new Date('2030-08-15T18:00').toISOString(),
        ticket_price: '30.50',
        seats_available: 50,
      }),
    )
    await waitFor(() => expect(uploadEventImage).toHaveBeenCalledWith(sampleEvent.id, image))
  })

  it('fills event details and image from a public event link preview', async () => {
    const preview: EventImportPreview = {
      name: 'Summer Concert',
      venue: 'City Hall',
      category: 'Music',
      starts_at: '2030-08-15T18:00:00+00:00',
      ticket_price: '25.00',
      image_base64: 'iVBORw0KGgo=',
      image_media_type: 'image/png',
      warnings: [],
    }
    vi.mocked(importEventPreview).mockResolvedValue(preview)

    render(<AdminEventsPage />)

    fireEvent.change(screen.getByLabelText('Event page link'), {
      target: { value: 'https://events.example/summer' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Import details' }))

    await waitFor(() =>
      expect(importEventPreview).toHaveBeenCalledWith(
        'https://events.example/summer',
        expect.any(AbortSignal),
      ),
    )
    expect(await screen.findByLabelText('Event name')).toHaveValue('Summer Concert')
    expect(screen.getByLabelText('Event code')).toHaveValue('SUMMER-CONCERT')
    expect(screen.getByLabelText('Venue')).toHaveValue('City Hall')
    expect(screen.getByLabelText('Category')).toHaveValue('Music')
    expect(screen.getByLabelText('Ticket price (INR)')).toHaveValue(25)
    expect(screen.getByText('Selected: event-image.png')).toBeInTheDocument()
    expect(await screen.findByRole('status')).toHaveTextContent('Event details imported.')

    fireEvent.change(screen.getByLabelText('Seats available'), {
      target: { value: '120' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create event' }))

    await waitFor(() =>
      expect(uploadEventImage).toHaveBeenCalledWith(
        sampleEvent.id,
        expect.objectContaining({ name: 'event-image.png', type: 'image/png' }),
      ),
    )
  })

  it('lets admins update and delete an existing event', async () => {
    render(<AdminEventsPage />)

    fireEvent.click(await screen.findByRole('button', { name: 'Edit Summer Concert' }))
    expect(screen.getByRole('heading', { name: 'Edit event' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(updateEvent).toHaveBeenCalledWith(
        sampleEvent.id,
        expect.objectContaining({ event_code: sampleEvent.event_code }),
        sampleEvent.seats_available,
      ),
    )

    fireEvent.click(await screen.findByRole('button', { name: 'Delete Summer Concert' }))
    expect(deleteEvent).not.toHaveBeenCalled()
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete event' }),
    )
    await waitFor(() => expect(deleteEvent).toHaveBeenCalledWith(sampleEvent.id))
  })
})

describe('workflow regressions', () => {
  it('shows the latest search even when a superseded response resolves later', async () => {
    let finishOld: (events: EventItem[]) => void = () => undefined
    vi.mocked(searchEvents)
      .mockReturnValueOnce(
        new Promise((resolve) => {
          finishOld = resolve
        }),
      )
      .mockResolvedValueOnce([{ ...sampleEvent, id: 2, name: 'Newest result' }])

    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)
    await screen.findByRole('group', { name: 'Featured event' })
    const input = screen.getByRole('searchbox')
    const search = screen.getByRole('button', { name: 'Search events' })
    fireEvent.change(input, { target: { value: 'Earlier' } })
    fireEvent.click(search)
    await waitFor(() => expect(searchEvents).toHaveBeenCalledTimes(1))
    fireEvent.change(input, { target: { value: 'Latest' } })
    fireEvent.click(search)

    const upcoming = screen.getByRole('region', { name: 'Events' })
    await within(upcoming).findByRole('heading', { name: 'Newest result' })
    await act(async () => finishOld([{ ...sampleEvent, name: 'Superseded result' }]))
    expect(within(upcoming).queryByText('Superseded result')).not.toBeInTheDocument()
    expect(within(upcoming).getByText('Newest result')).toBeInTheDocument()
  })

  it('offers retry when the event list fails to load', async () => {
    vi.mocked(listEvents).mockRejectedValueOnce(new Error('Connection unavailable.'))
    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Connection unavailable.')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('group', { name: 'Featured event' })).toBeVisible()
  })

  it('refreshes a declined checkout and prevents repeated submission of invalid quantities', async () => {
    vi.mocked(listEvents)
      .mockResolvedValueOnce([sampleEvent])
      .mockResolvedValue([{ ...sampleEvent, seats_available: 1 }])
    let decline: (error: Error) => void = () => undefined
    vi.mocked(bookEvent).mockReturnValueOnce(
      new Promise((_resolve, reject) => {
        decline = reject
      }),
    )
    render(<UserWorkspace onLogout={noop} onToggleTheme={noop} theme="light" />)
    const featured = await screen.findByRole('group', { name: 'Featured event' })
    fireEvent.click(
      within(featured).getByRole('button', { name: 'Choose tickets for Summer Concert' }),
    )
    const dialog = screen.getByRole('dialog')
    const field = within(dialog).getByLabelText('Number of tickets')
    fireEvent.change(field, { target: { value: '2' } })
    const confirm = within(dialog).getByRole('button', { name: 'Confirm demo booking' })
    const form = confirm.closest('form')
    if (!form) throw new Error('Missing checkout form')
    fireEvent.submit(form)
    fireEvent.submit(form)
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(dialog).toHaveAttribute('open')
    expect(bookEvent).toHaveBeenCalledTimes(1)
    await act(async () => decline(new ApiError('Not enough seats available', 'http', 409)))

    expect(within(dialog).getByRole('alert')).toHaveTextContent('Review the updated ticket details')
    expect(within(dialog).getByText(/1 seat remaining/)).toBeVisible()
    expect(confirm).toBeDisabled()
    expect(within(dialog).getByText('Choose a whole number from 1 to 1.')).toBeVisible()
    expect(within(dialog).queryByText('₹50.00')).not.toBeInTheDocument()
  })

  it('lets an organizer correct and preview an image link before saving', async () => {
    vi.mocked(previewEventImage)
      .mockRejectedValueOnce(new Error('The link must point to a JPEG, PNG, or WebP image.'))
      .mockResolvedValueOnce(new Blob(['image'], { type: 'image/png' }))
    render(<AdminEventsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Summer Concert' }))
    const imageLink = screen.getByLabelText('Image URL')
    fireEvent.change(imageLink, { target: { value: 'https://events.example/summer' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(
      await screen.findByText('The link must point to a JPEG, PNG, or WebP image.'),
    ).toBeVisible()
    expect(updateEvent).not.toHaveBeenCalled()

    const url = 'https://events.example/poster.png'
    fireEvent.change(imageLink, { target: { value: url } })
    fireEvent.click(screen.getByRole('button', { name: 'Preview image' }))
    expect(await screen.findByText('Selected: event-image.png')).toBeVisible()
    expect(previewEventImage).toHaveBeenLastCalledWith(url, expect.any(AbortSignal))

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() =>
      expect(uploadEventImage).toHaveBeenCalledWith(
        sampleEvent.id,
        expect.objectContaining({ name: 'event-image.png', type: 'image/png' }),
      ),
    )
    expect(previewEventImage).toHaveBeenCalledTimes(2)
  })

  it('preserves a saved event and retries only the image after a partial failure', async () => {
    vi.mocked(updateEvent).mockResolvedValue(sampleEvent)
    vi.mocked(uploadEventImage).mockRejectedValueOnce(new Error('Image upload interrupted.'))
    render(<AdminEventsPage />)
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Summer Concert' }))
    const image = new File(['image'], 'retry.png', { type: 'image/png' })
    fireEvent.change(screen.getByLabelText('Upload event image'), { target: { files: [image] } })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Event saved, but its image could not be uploaded',
    )
    expect(screen.getByLabelText('Event name')).toHaveValue(sampleEvent.name)

    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(uploadEventImage).toHaveBeenCalledTimes(2))
    expect(updateEvent).toHaveBeenCalledTimes(1)
  })
})
