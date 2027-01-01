import type { ScreenshotCategory, ScreenshotTimeframe } from '../types/screenshots.ts'

export const MAX_SCREENSHOT_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

export const ALLOWED_SCREENSHOT_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
])

export const ALLOWED_SCREENSHOT_EXTENSIONS = new Set(['png', 'jpg', 'jpeg'])

export interface ScreenshotFileValidationResult {
  ok: true
}

export interface ScreenshotFileValidationError {
  ok: false
  message: string
}

function getFileExtension(name: string): string | null {
  const trimmed = name.trim()
  const dotIndex = trimmed.lastIndexOf('.')
  if (dotIndex <= 0 || dotIndex === trimmed.length - 1) {
    return null
  }
  return trimmed.slice(dotIndex + 1).toLowerCase()
}

export function validateScreenshotFile(
  file: Pick<File, 'name' | 'size' | 'type'>,
): ScreenshotFileValidationResult | ScreenshotFileValidationError {
  const displayName = file.name?.trim() || 'screenshot'

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      ok: false,
      message: `"${displayName}" is empty. Please choose a valid PNG, JPG, or JPEG image.`,
    }
  }

  if (file.size > MAX_SCREENSHOT_SIZE_BYTES) {
    return {
      ok: false,
      message: `"${displayName}" exceeds the 10 MB maximum file size (${formatFileSize(file.size)}).`,
    }
  }

  const normalizedType = (file.type ?? '').split(';')[0].trim().toLowerCase()
  const extension = getFileExtension(displayName)

  const hasValidType = normalizedType.length > 0 && ALLOWED_SCREENSHOT_MIME_TYPES.has(normalizedType)
  const hasInvalidType = normalizedType.length > 0 && !ALLOWED_SCREENSHOT_MIME_TYPES.has(normalizedType)
  const hasValidExtension = extension !== null && ALLOWED_SCREENSHOT_EXTENSIONS.has(extension)
  const hasInvalidExtension = extension !== null && !ALLOWED_SCREENSHOT_EXTENSIONS.has(extension)

  if (hasInvalidType) {
    return {
      ok: false,
      message: `"${displayName}" has an unsupported format (${normalizedType}). Only PNG, JPG, and JPEG images are allowed.`,
    }
  }

  if (hasInvalidExtension) {
    return {
      ok: false,
      message: `"${displayName}" has an unsupported extension (.${extension}). Only PNG, JPG, and JPEG images are allowed.`,
    }
  }

  if (!hasValidType && !hasValidExtension) {
    return {
      ok: false,
      message: `"${displayName}" must be a PNG, JPG, or JPEG image.`,
    }
  }

  return { ok: true }
}

export function validateScreenshotBatch(files: readonly File[]): {
  validFiles: File[]
  errors: string[]
} {
  const validFiles: File[] = []
  const errors: string[] = []

  for (const file of files) {
    const result = validateScreenshotFile(file)
    if (result.ok) {
      validFiles.push(file)
    } else {
      errors.push(result.message)
    }
  }

  return { validFiles, errors }
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '—'
  }
  if (bytes < 1024) {
    return `${bytes} B`
  }
  const kb = bytes / 1024
  if (kb < 1024) {
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`
  }
  const mb = kb / 1024
  return `${mb.toFixed(mb < 10 ? 2 : 1)} MB`
}

export function formatResolution(width: number | null, height: number | null): string {
  if (!width || !height || width <= 0 || height <= 0) {
    return '—'
  }
  return `${width} × ${height}`
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function buildPastedScreenshotFilename(
  category: ScreenshotCategory,
  timeframe: ScreenshotTimeframe,
  mimeType: string,
  index = 0,
  now: Date = new Date(),
): string {
  const normalizedMime = mimeType.split(';')[0].trim().toLowerCase()
  const ext = normalizedMime === 'image/jpeg' || normalizedMime === 'image/jpg' ? 'jpg' : 'png'
  const stamp = [
    now.getFullYear(),
    pad2(now.getMonth() + 1),
    pad2(now.getDate()),
    '-',
    pad2(now.getHours()),
    pad2(now.getMinutes()),
    pad2(now.getSeconds()),
  ].join('')
  const suffix = index > 0 ? `-${index + 1}` : ''
  return `${category.toLowerCase()}-${timeframe}-${stamp}${suffix}.${ext}`
}

export interface ClipboardExtractionResult {
  files: File[]
  rejectedCount: number
  unsupportedTypes: string[]
  hasAnyContent: boolean
}

function ensureProperImageFile(
  rawFile: File,
  category: ScreenshotCategory,
  timeframe: ScreenshotTimeframe,
  index: number,
): File {
  const normalizedMime = (rawFile.type ?? '').split(';')[0].trim().toLowerCase()
  const ext = getFileExtension(rawFile.name ?? '')
  const isGenericName =
    !rawFile.name ||
    rawFile.name.trim() === '' ||
    rawFile.name.toLowerCase() === 'image.png' ||
    rawFile.name.toLowerCase() === 'image.jpg' ||
    rawFile.name.toLowerCase() === 'image.jpeg' ||
    rawFile.name.toLowerCase() === 'blob'

  if (!isGenericName && ext && ALLOWED_SCREENSHOT_EXTENSIONS.has(ext)) {
    return rawFile
  }

  const finalMime =
    normalizedMime === 'image/jpeg' || normalizedMime === 'image/jpg'
      ? 'image/jpeg'
      : 'image/png'
  const generatedName = buildPastedScreenshotFilename(category, timeframe, finalMime, index)
  return new File([rawFile], generatedName, {
    type: finalMime,
    lastModified: Date.now(),
  })
}

export function extractClipboardImages(
  clipboardData: DataTransfer | null | undefined,
  category: ScreenshotCategory,
  timeframe: ScreenshotTimeframe,
): ClipboardExtractionResult {
  if (!clipboardData) {
    return { files: [], rejectedCount: 0, unsupportedTypes: [], hasAnyContent: false }
  }

  const files: File[] = []
  const unsupportedTypes: string[] = []
  let rejectedCount = 0
  let hasAnyContent = false

  const items = clipboardData.items
  if (items && items.length > 0) {
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]
      if (!item) continue
      hasAnyContent = true
      const rawType = (item.type ?? '').split(';')[0].trim().toLowerCase()

      if (item.kind === 'file') {
        if (ALLOWED_SCREENSHOT_MIME_TYPES.has(rawType)) {
          const blob = item.getAsFile()
          if (blob) {
            files.push(ensureProperImageFile(blob, category, timeframe, files.length))
          }
        } else {
          rejectedCount += 1
          if (rawType && !unsupportedTypes.includes(rawType)) {
            unsupportedTypes.push(rawType)
          }
        }
      }
    }
  }

  // Fallback for browsers/environments that populate clipboardData.files without items.
  if (files.length === 0 && clipboardData.files && clipboardData.files.length > 0) {
    for (let i = 0; i < clipboardData.files.length; i += 1) {
      const file = clipboardData.files[i]
      if (!file) continue
      hasAnyContent = true
      const rawType = (file.type ?? '').split(';')[0].trim().toLowerCase()
      const ext = getFileExtension(file.name ?? '')
      if (
        ALLOWED_SCREENSHOT_MIME_TYPES.has(rawType) ||
        (!rawType && ext !== null && ALLOWED_SCREENSHOT_EXTENSIONS.has(ext))
      ) {
        files.push(ensureProperImageFile(file, category, timeframe, files.length))
      } else if (rejectedCount === 0) {
        rejectedCount += 1
        if (rawType && !unsupportedTypes.includes(rawType)) {
          unsupportedTypes.push(rawType)
        }
      }
    }
  }

  return { files, rejectedCount, unsupportedTypes, hasAnyContent }
}
