import {
  SCREENSHOT_TIMEFRAMES,
  type ScreenshotCategory,
  type TradeScreenshotItem,
} from '../types/screenshots.ts'

/**
 * Builds the independent navigation sequence for a single section
 * (ENTRY or EXIT) across all non-empty timeframes in ascending order:
 *   1m -> 3m -> 5m -> 15m -> 30m -> 1H -> 4H -> 1D
 *
 * Within each timeframe, existing screenshot ordering is preserved
 * (createdAt ascending, then original array index for deterministic ties).
 */
export function buildSectionNavigationList(
  screenshots: readonly TradeScreenshotItem[],
  category: ScreenshotCategory,
): TradeScreenshotItem[] {
  return screenshots
    .map((item, originalIndex) => ({ item, originalIndex }))
    .filter(({ item }) => item.category === category)
    .sort((a, b) => {
      const tfDiff =
        SCREENSHOT_TIMEFRAMES.indexOf(a.item.timeframe) -
        SCREENSHOT_TIMEFRAMES.indexOf(b.item.timeframe)
      if (tfDiff !== 0) {
        return tfDiff
      }
      const createdDiff = a.item.createdAt.localeCompare(b.item.createdAt)
      if (createdDiff !== 0) {
        return createdDiff
      }
      return a.originalIndex - b.originalIndex
    })
    .map(({ item }) => item)
}

/**
 * Resolves the previous or next screenshot ID without wrap-around.
 * Returns null when already at the boundary or when the current ID is missing.
 */
export function resolveAdjacentScreenshotId(
  navigationList: readonly TradeScreenshotItem[],
  currentId: string,
  direction: 'prev' | 'next',
): string | null {
  const index = navigationList.findIndex((item) => item.id === currentId)
  if (index === -1) {
    return null
  }
  const targetIndex = direction === 'prev' ? index - 1 : index + 1
  if (targetIndex < 0 || targetIndex >= navigationList.length) {
    return null
  }
  return navigationList[targetIndex].id
}

/**
 * Resolves which screenshot should remain visible after deleting the currently
 * displayed screenshot inside the full-screen viewer:
 * - Prefer the next screenshot in sequence when available.
 * - Otherwise fall back to the previous screenshot.
 * - Return null (close viewer) when no screenshots remain in that section.
 */
export function resolveIdAfterDelete(
  navigationList: readonly TradeScreenshotItem[],
  deletedId: string,
): string | null {
  const index = navigationList.findIndex((item) => item.id === deletedId)
  if (index === -1 || navigationList.length <= 1) {
    return null
  }
  if (index + 1 < navigationList.length) {
    return navigationList[index + 1].id
  }
  return navigationList[index - 1].id
}
