import type { ApiRequestOptions, ApiResult } from '../types/api.ts'
import {
  SCREENSHOT_TIMEFRAMES,
  type ScreenshotCategory,
  type ScreenshotTimeframe,
  type TradeScreenshotItem,
  type TradeScreenshotListResponse,
} from '../types/screenshots.ts'
import { apiClient, isRecord, type ApiBlobResponse } from './apiClient.ts'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const VALID_CATEGORIES = new Set<ScreenshotCategory>(['ENTRY', 'EXIT'])
const VALID_TIMEFRAMES = new Set<ScreenshotTimeframe>(SCREENSHOT_TIMEFRAMES)
const VALID_CONTENT_TYPES = new Set(['image/png', 'image/jpeg'])

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 0
}

function isNullablePositiveInteger(value: unknown): value is number | null {
  return (
    value === null ||
    (typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value > 0)
  )
}

function isCountsMap(value: unknown): value is Record<ScreenshotTimeframe, number> {
  if (!isRecord(value)) {
    return false
  }
  return SCREENSHOT_TIMEFRAMES.every((tf) => isNonNegativeInteger(value[tf]))
}

function isScreenshotItem(value: unknown): value is TradeScreenshotItem {
  if (!isRecord(value)) {
    return false
  }
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.tradeId) &&
    typeof value.category === 'string' &&
    VALID_CATEGORIES.has(value.category as ScreenshotCategory) &&
    typeof value.timeframe === 'string' &&
    VALID_TIMEFRAMES.has(value.timeframe as ScreenshotTimeframe) &&
    isNonEmptyString(value.originalFilename) &&
    typeof value.contentType === 'string' &&
    VALID_CONTENT_TYPES.has(value.contentType) &&
    typeof value.fileSize === 'number' &&
    Number.isFinite(value.fileSize) &&
    value.fileSize > 0 &&
    isNullablePositiveInteger(value.width) &&
    isNullablePositiveInteger(value.height) &&
    isNonEmptyString(value.createdAt) &&
    isNonEmptyString(value.contentUrl)
  )
}

export function isTradeScreenshotListResponse(
  value: unknown,
): value is TradeScreenshotListResponse {
  if (!isRecord(value) || !Array.isArray(value.screenshots)) {
    return false
  }
  return (
    isNonEmptyString(value.tradeId) &&
    value.screenshots.every(isScreenshotItem) &&
    isCountsMap(value.entryCounts) &&
    isCountsMap(value.exitCounts) &&
    isNonNegativeInteger(value.entryTotal) &&
    isNonNegativeInteger(value.exitTotal)
  )
}

function screenshotsBasePath(tradeId: string): string {
  return `/api/v1/trades/${encodeURIComponent(tradeId.trim())}/screenshots`
}

export async function listScreenshots(
  tradeId: string,
  params: {
    category?: ScreenshotCategory
    timeframe?: ScreenshotTimeframe
  } = {},
  options: ApiRequestOptions = {},
): Promise<ApiResult<TradeScreenshotListResponse>> {
  if (!UUID_PATTERN.test(tradeId.trim())) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'A valid trade ID (UUID) is required.',
    }
  }

  const query = new URLSearchParams()
  if (params.category) {
    query.set('category', params.category)
  }
  if (params.timeframe) {
    query.set('timeframe', params.timeframe)
  }
  const suffix = query.toString() ? `?${query.toString()}` : ''

  return apiClient.get<TradeScreenshotListResponse>(`${screenshotsBasePath(tradeId)}${suffix}`, {
    ...options,
    validate: isTradeScreenshotListResponse,
    invalidResponseMessage: 'Received an unexpected screenshots response from the server.',
  })
}

export async function uploadScreenshots(
  tradeId: string,
  category: ScreenshotCategory,
  timeframe: ScreenshotTimeframe,
  files: readonly File[],
  options: ApiRequestOptions & { onProgress?: (percent: number) => void } = {},
): Promise<ApiResult<TradeScreenshotListResponse>> {
  if (!UUID_PATTERN.test(tradeId.trim())) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'A valid trade ID (UUID) is required.',
    }
  }

  const formData = new FormData()
  formData.append('category', category)
  formData.append('timeframe', timeframe)
  for (const file of files) {
    formData.append('files', file, file.name)
  }

  return apiClient.postMultipart<TradeScreenshotListResponse>(
    screenshotsBasePath(tradeId),
    formData,
    {
      ...options,
      validate: isTradeScreenshotListResponse,
      invalidResponseMessage: 'Received an unexpected screenshot upload response from the server.',
    },
  )
}

export async function fetchScreenshotBlob(
  tradeId: string,
  screenshotId: string,
  options: ApiRequestOptions = {},
): Promise<ApiResult<ApiBlobResponse>> {
  if (!UUID_PATTERN.test(tradeId.trim()) || !UUID_PATTERN.test(screenshotId.trim())) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Valid trade and screenshot IDs are required.',
    }
  }

  return apiClient.getBlob(
    `${screenshotsBasePath(tradeId)}/${encodeURIComponent(screenshotId.trim())}/content`,
    {
      ...options,
      headers: {
        Accept: 'image/png, image/jpeg, application/json',
        ...options.headers,
      },
    },
  )
}

export async function deleteScreenshot(
  tradeId: string,
  screenshotId: string,
  options: ApiRequestOptions = {},
): Promise<ApiResult<void>> {
  if (!UUID_PATTERN.test(tradeId.trim()) || !UUID_PATTERN.test(screenshotId.trim())) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'Valid trade and screenshot IDs are required.',
    }
  }

  return apiClient.delete<void>(
    `${screenshotsBasePath(tradeId)}/${encodeURIComponent(screenshotId.trim())}`,
    options,
  )
}

export async function downloadSectionZip(
  tradeId: string,
  category: ScreenshotCategory,
  options: ApiRequestOptions = {},
): Promise<ApiResult<ApiBlobResponse>> {
  if (!UUID_PATTERN.test(tradeId.trim())) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: 'A valid trade ID (UUID) is required.',
    }
  }

  return apiClient.getBlob(
    `${screenshotsBasePath(tradeId)}/download?category=${encodeURIComponent(category)}`,
    {
      ...options,
      headers: {
        Accept: 'application/zip, application/json',
        ...options.headers,
      },
    },
  )
}

export const screenshotsApi = {
  listScreenshots,
  uploadScreenshots,
  fetchScreenshotBlob,
  deleteScreenshot,
  downloadSectionZip,
}
