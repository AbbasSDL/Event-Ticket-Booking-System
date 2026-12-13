import type { EventImportPreview } from '../events/types'

const IMAGE_EXTENSIONS = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
])
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const EVENT_IMAGE_ACCEPT = [...IMAGE_EXTENSIONS.keys()].join(',')

export function eventImageError(file: File): string {
  if (!IMAGE_EXTENSIONS.has(file.type)) return 'Choose a JPEG, PNG, or WebP image.'
  if (!file.size) return 'Choose an image file that is not empty.'
  if (file.size > MAX_IMAGE_BYTES) return 'Event images must be 5 MB or smaller.'
  return ''
}

export function eventImageFile(contents: BlobPart, type: string): File {
  const extension = IMAGE_EXTENSIONS.get(type)
  if (!extension) throw new Error('The imported image format is not supported.')
  const file = new File([contents], `event-image.${extension}`, { type })
  const error = eventImageError(file)
  if (error) throw new Error(error)
  return file
}

export function importedEventImage(preview: EventImportPreview): File | null {
  if (!preview.image_base64 && !preview.image_media_type) return null

  const type = preview.image_media_type ?? ''
  if (!IMAGE_EXTENSIONS.has(type) || !preview.image_base64)
    throw new Error('The imported image format is not supported.')
  if (preview.image_base64.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4) {
    throw new Error('Event images must be 5 MB or smaller.')
  }

  let decoded: string
  try {
    decoded = atob(preview.image_base64)
  } catch {
    throw new Error('The imported image could not be read.')
  }
  const bytes = Uint8Array.from(decoded, (character) => character.charCodeAt(0))
  return eventImageFile(bytes, type)
}
