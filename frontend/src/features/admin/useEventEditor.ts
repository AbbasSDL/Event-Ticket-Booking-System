import { useEffect, useRef, useState } from 'react'
import { useSubmission } from '../../hooks/useSubmission'
import { ApiError, errorMessage } from '../../services/apiError'
import {
  createEvent,
  importEventPreview,
  previewEventImage,
  updateEvent,
  uploadEventImage,
} from '../events/api'
import type { EventItem } from '../events/types'
import { applyImport, EMPTY_EVENT, toEventDraft, validateEvent, type EventDraft } from './eventForm'
import { eventImageError, eventImageFile, importedEventImage } from './eventImage'

interface EventEditorOptions {
  refreshEvents: () => Promise<EventItem[] | undefined>
  onFeedback: (message: string, type: 'success' | 'error') => void
}

export function useEventEditor({ refreshEvents, onFeedback }: EventEditorOptions) {
  const [event, setEvent] = useState<EventItem | null>(null)
  const [draft, setDraft] = useState(EMPTY_EVENT)
  const [errors, setErrors] = useState<Partial<Record<keyof EventDraft, string>>>({})
  const [sourceUrl, setSourceUrl] = useState('')
  const [sourceError, setSourceError] = useState('')
  const previewRef = useRef('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [imageError, setImageError] = useState('')
  const [imageLink, setImageLink] = useState('')
  const [imageLinkError, setImageLinkError] = useState('')
  const [inputKey, setInputKey] = useState(0)
  const [action, setAction] = useState<'import' | 'preview-image' | 'save' | null>(null)
  const [savedDraft, setSavedDraft] = useState<EventDraft | null>(null)
  const [newSeatCount, setNewSeatCount] = useState<number | null>(null)
  const controller = useRef<AbortController | null>(null)
  const { isPending, submit } = useSubmission()

  useEffect(
    () => () => {
      controller.current?.abort()
      if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    },
    [],
  )

  function changeImage(nextFile: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current)
    previewRef.current =
      nextFile && typeof URL.createObjectURL === 'function' ? URL.createObjectURL(nextFile) : ''
    setPreviewUrl(previewRef.current)
    setFile(nextFile)
  }

  function reset(nextEvent: EventItem | null = null) {
    setEvent(nextEvent)
    setDraft(nextEvent ? toEventDraft(nextEvent) : EMPTY_EVENT)
    setErrors({})
    setSourceUrl('')
    setSourceError('')
    changeImage(null)
    setImageError('')
    setImageLink('')
    setImageLinkError('')
    setInputKey((current) => current + 1)
    setSavedDraft(null)
    setNewSeatCount(null)
  }

  function changeField(field: keyof EventDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function selectFile(candidate: File | null) {
    const error = candidate ? eventImageError(candidate) : ''
    if (candidate && !error) {
      setImageLink('')
      setImageLinkError('')
    }
    setImageError(error)
    changeImage(error ? null : candidate)
    return !error
  }

  function clearImage() {
    selectFile(null)
    setInputKey((current) => current + 1)
  }

  function changeImageLink(value: string) {
    setImageLink(value)
    setImageLinkError('')
    if (value.trim() && (file || imageError)) clearImage()
  }

  async function loadImageLink() {
    const url = imageLink.trim()
    if (!/^https?:\/\//i.test(url)) {
      setImageLinkError('Enter a public image URL starting with https:// or http://.')
      return null
    }

    const request = new AbortController()
    controller.current = request
    setImageLinkError('')
    try {
      const image = await previewEventImage(url, request.signal)
      const loadedFile = eventImageFile(image, image.type)
      selectFile(loadedFile)
      setInputKey((current) => current + 1)
      return loadedFile
    } catch (error) {
      if (!request.signal.aborted) setImageLinkError(errorMessage(error))
      return null
    } finally {
      controller.current = null
    }
  }

  function previewImageLink() {
    void submit(async () => {
      setAction('preview-image')
      try {
        await loadImageLink()
      } finally {
        setAction(null)
      }
    })
  }

  function importLink() {
    const url = sourceUrl.trim()
    if (!/^https?:\/\//i.test(url)) {
      setSourceError('Enter a public event page link starting with https:// or http://.')
      return
    }

    void submit(async () => {
      const request = new AbortController()
      controller.current = request
      setAction('import')
      setSourceError('')
      try {
        const result = await importEventPreview(url, request.signal)
        setDraft((current) => applyImport(current, result))
        setErrors({})
        const image = importedEventImage(result)
        if (image) {
          selectFile(image)
          setInputKey((current) => current + 1)
        }
        onFeedback(
          result.warnings.length
            ? `Imported available details. ${result.warnings.join(' ')}`
            : 'Event details imported. Review the fields and complete anything missing.',
          'success',
        )
      } catch (error) {
        if (!request.signal.aborted) setSourceError(errorMessage(error))
      } finally {
        controller.current = null
        setAction(null)
      }
    })
  }

  function save() {
    if (imageError) return
    const validation = validateEvent(draft, Boolean(event))
    if (!validation.valid) {
      setErrors(validation.errors)
      onFeedback('Check the highlighted event fields.', 'error')
      return
    }

    void submit(async () => {
      setAction('save')
      try {
        let imageToUpload = file
        if (imageLink.trim()) {
          imageToUpload = await loadImageLink()
          if (!imageToUpload) return
        }

        let saved = event
        const input =
          event && draft.starts_at === toEventDraft(event).starts_at
            ? { ...validation.input, starts_at: event.starts_at }
            : validation.input
        // If the metadata already committed, retry just the image unless the form changed.
        if (!saved) saved = await createEvent(input)
        else if (draft !== savedDraft)
          saved = await updateEvent(saved.id, input, saved.seats_available)

        if (imageToUpload) {
          setEvent(saved)
          setSavedDraft(draft)
          try {
            await uploadEventImage(saved.id, imageToUpload)
          } catch (error) {
            await refreshEvents()
            onFeedback(
              `Event saved, but its image could not be uploaded: ${errorMessage(error)}`,
              'error',
            )
            return
          }
        }
        onFeedback(event ? 'Event updated.' : 'Event created.', 'success')
        reset()
        await refreshEvents()
      } catch (error) {
        if (event && error instanceof ApiError && error.status === 409) {
          const events = await refreshEvents()
          const updated = events?.find((item) => item.id === event.id)
          if (updated && updated.seats_available !== event.seats_available)
            setNewSeatCount(updated.seats_available)
        }
        onFeedback(errorMessage(error), 'error')
      } finally {
        setAction(null)
      }
    })
  }

  return {
    event,
    draft,
    errors,
    sourceUrl,
    sourceError,
    file,
    previewUrl,
    imageError,
    imageLink,
    imageLinkError,
    inputKey,
    action,
    isPending,
    newSeatCount,
    reset,
    save,
    changeField,
    changeImageLink,
    selectFile,
    importLink,
    previewImageLink,
    clearImage,
    changeSourceUrl: (url: string) => {
      setSourceUrl(url)
      setSourceError('')
    },
    acceptSeatCount: () => {
      if (event && newSeatCount !== null) {
        setEvent({ ...event, seats_available: newSeatCount })
        setNewSeatCount(null)
      }
    },
  }
}
