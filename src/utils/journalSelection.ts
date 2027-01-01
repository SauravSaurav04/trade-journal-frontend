import {
  SCREENSHOT_TIMEFRAMES,
  type ScreenshotCategory,
  type TradeScreenshotItem,
} from '../types/screenshots.ts'
import type { TradeListItem, TradesPageResponse } from '../types/trades.ts'

/**
 * Resolves whether the Journal should auto-select the first trade in the loaded
 * list. Auto-selection only fires on `/journal` (when no tradeId is in the URL).
 * Never overrides a valid or invalid explicit tradeId already present in the URL.
 */
export function resolveDefaultJournalTradeId(params: {
  selectedTradeId: string | null
  awaitingCustomDates: boolean
  tradesStatus: 'idle' | 'loading' | 'success' | 'error'
  pageData: TradesPageResponse | null
}): string | null {
  if (params.selectedTradeId !== null && params.selectedTradeId.trim() !== '') {
    return null
  }
  if (params.awaitingCustomDates || params.tradesStatus !== 'success' || !params.pageData) {
    return null
  }
  return params.pageData.trades[0]?.id ?? null
}

/**
 * Resolves the previous and next trade IDs strictly inside the currently loaded
 * filtered trade list ordering. Never crosses pagination boundaries or navigates
 * to trades outside the active list.
 */
export function resolveAdjacentTradeIds(
  trades: readonly Pick<TradeListItem, 'id'>[],
  selectedTradeId: string | null,
): { prevTradeId: string | null; nextTradeId: string | null } {
  if (!selectedTradeId || !selectedTradeId.trim()) {
    return { prevTradeId: null, nextTradeId: null }
  }
  const target = selectedTradeId.trim().toLowerCase()
  const index = trades.findIndex((t) => t.id.trim().toLowerCase() === target)
  if (index === -1) {
    return { prevTradeId: null, nextTradeId: null }
  }
  return {
    prevTradeId: index > 0 ? trades[index - 1].id : null,
    nextTradeId: index + 1 < trades.length ? trades[index + 1].id : null,
  }
}

/**
 * Deterministically picks the single preview screenshot for a category:
 * 1. Lowest available timeframe in order: 1m -> 3m -> 5m -> 15m -> 30m -> 1H -> 4H -> 1D.
 * 2. When multiple screenshots exist in that lowest timeframe, selects the latest
 *    uploaded screenshot by `createdAt` (descending), with `id` descending tie-breaker.
 */
export function selectPrimaryScreenshot(
  screenshots: readonly TradeScreenshotItem[],
  category: ScreenshotCategory,
): TradeScreenshotItem | null {
  const candidates = screenshots.filter((shot) => shot.category === category)
  if (candidates.length === 0) {
    return null
  }

  let best = candidates[0]
  let bestTfIndex = SCREENSHOT_TIMEFRAMES.indexOf(best.timeframe)
  let bestTimeMs = Date.parse(best.createdAt)

  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i]
    const tfIndex = SCREENSHOT_TIMEFRAMES.indexOf(candidate.timeframe)
    if (tfIndex < bestTfIndex) {
      best = candidate
      bestTfIndex = tfIndex
      bestTimeMs = Date.parse(candidate.createdAt)
      continue
    }
    if (tfIndex > bestTfIndex) {
      continue
    }

    const candidateTimeMs = Date.parse(candidate.createdAt)
    const bothValidTimestamps = !Number.isNaN(candidateTimeMs) && !Number.isNaN(bestTimeMs)
    if (bothValidTimestamps) {
      if (
        candidateTimeMs > bestTimeMs ||
        (candidateTimeMs === bestTimeMs && candidate.id.localeCompare(best.id) > 0)
      ) {
        best = candidate
        bestTimeMs = candidateTimeMs
      }
    } else {
      const cmp = candidate.createdAt.localeCompare(best.createdAt)
      if (cmp > 0 || (cmp === 0 && candidate.id.localeCompare(best.id) > 0)) {
        best = candidate
        bestTimeMs = candidateTimeMs
      }
    }
  }

  return best
}

