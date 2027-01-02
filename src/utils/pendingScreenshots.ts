import type { ApiResult } from '../types/api.ts'
import type {
  ScreenshotCategory,
  ScreenshotTimeframe,
  TradeScreenshotListResponse,
} from '../types/screenshots.ts'

export type PendingScreenshotStatus = 'pending' | 'uploading' | 'uploaded' | 'failed'

export interface PendingScreenshotItem {
  localId: string
  category: ScreenshotCategory
  timeframe: ScreenshotTimeframe
  file: File
  previewUrl: string | null
  status: PendingScreenshotStatus
  errorMessage: string | null
}

export interface PendingScreenshotBatch {
  category: ScreenshotCategory
  timeframe: ScreenshotTimeframe
  items: PendingScreenshotItem[]
}

export type ScreenshotUploadFn = (
  tradeId: string,
  category: ScreenshotCategory,
  timeframe: ScreenshotTimeframe,
  files: readonly File[],
) => Promise<ApiResult<TradeScreenshotListResponse>>

/**
 * Groups items that still need uploading (pending or failed) by (category, timeframe)
 * so they can be uploaded through the existing POST /api/v1/trades/{tradeId}/screenshots API.
 */
export function groupPendingScreenshotsByBatch(
  items: ReadonlyArray<PendingScreenshotItem>,
): PendingScreenshotBatch[] {
  const map = new Map<string, PendingScreenshotBatch>()

  for (const item of items) {
    if (item.status === 'uploaded') {
      continue
    }
    const key = `${item.category}::${item.timeframe}`
    const existing = map.get(key)
    if (existing) {
      existing.items.push(item)
    } else {
      map.set(key, {
        category: item.category,
        timeframe: item.timeframe,
        items: [item],
      })
    }
  }

  return Array.from(map.values())
}

export interface BatchUploadOutcome {
  uploadedCount: number
  failedCount: number
  updatedItems: PendingScreenshotItem[]
  errorMessages: string[]
}

/**
 * Uploads all pending/failed screenshot batches sequentially against an already-created tradeId.
 * Previously uploaded items are skipped so retries never duplicate uploaded files or create a new trade.
 */
export async function uploadPendingScreenshotBatches(
  tradeId: string,
  items: ReadonlyArray<PendingScreenshotItem>,
  uploadFn: ScreenshotUploadFn,
  onBatchState?: (updated: PendingScreenshotItem[]) => void,
): Promise<BatchUploadOutcome> {
  const nextItems: PendingScreenshotItem[] = items.map((item) => ({ ...item }))
  const batches = groupPendingScreenshotsByBatch(nextItems)

  let uploadedCount = 0
  let failedCount = 0
  const errorMessages: string[] = []

  for (const batch of batches) {
    const batchIds = new Set(batch.items.map((item) => item.localId))

    for (let i = 0; i < nextItems.length; i += 1) {
      if (batchIds.has(nextItems[i].localId)) {
        nextItems[i] = { ...nextItems[i], status: 'uploading', errorMessage: null }
      }
    }
    onBatchState?.(nextItems.map((item) => ({ ...item })))

    const files = batch.items.map((item) => item.file)
    const result = await uploadFn(tradeId, batch.category, batch.timeframe, files)

    if (result.ok) {
      uploadedCount += files.length
      for (let i = 0; i < nextItems.length; i += 1) {
        if (batchIds.has(nextItems[i].localId)) {
          nextItems[i] = { ...nextItems[i], status: 'uploaded', errorMessage: null }
        }
      }
    } else {
      failedCount += files.length
      const message = result.message || 'Screenshot upload failed.'
      const label = `${batch.category === 'ENTRY' ? 'Entry' : 'Exit'} (${batch.timeframe})`
      errorMessages.push(`${label}: ${message}`)
      for (let i = 0; i < nextItems.length; i += 1) {
        if (batchIds.has(nextItems[i].localId)) {
          nextItems[i] = { ...nextItems[i], status: 'failed', errorMessage: message }
        }
      }
    }

    onBatchState?.(nextItems.map((item) => ({ ...item })))
  }

  return {
    uploadedCount,
    failedCount,
    updatedItems: nextItems,
    errorMessages,
  }
}

export function countByCategoryAndTimeframe(
  items: ReadonlyArray<PendingScreenshotItem>,
  category: ScreenshotCategory,
): Record<ScreenshotTimeframe, number> {
  const counts: Record<ScreenshotTimeframe, number> = {
    '1m': 0,
    '3m': 0,
    '5m': 0,
    '15m': 0,
    '30m': 0,
    '1H': 0,
    '4H': 0,
    '1D': 0,
  }
  for (const item of items) {
    if (item.category === category) {
      counts[item.timeframe] += 1
    }
  }
  return counts
}
