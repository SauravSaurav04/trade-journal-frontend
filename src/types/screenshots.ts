export type ScreenshotCategory = 'ENTRY' | 'EXIT'

export type ScreenshotTimeframe = '1m' | '3m' | '5m' | '15m' | '30m' | '1H' | '4H' | '1D'

export const SCREENSHOT_TIMEFRAMES: readonly ScreenshotTimeframe[] = [
  '1m',
  '3m',
  '5m',
  '15m',
  '30m',
  '1H',
  '4H',
  '1D',
] as const

export interface TradeScreenshotItem {
  id: string
  tradeId: string
  category: ScreenshotCategory
  timeframe: ScreenshotTimeframe
  originalFilename: string
  contentType: 'image/png' | 'image/jpeg'
  fileSize: number
  width: number | null
  height: number | null
  createdAt: string
  contentUrl: string
}

export interface TradeScreenshotListResponse {
  tradeId: string
  screenshots: TradeScreenshotItem[]
  entryCounts: Record<ScreenshotTimeframe, number>
  exitCounts: Record<ScreenshotTimeframe, number>
  entryTotal: number
  exitTotal: number
}

export interface ScreenshotUploadProgress {
  fileCount: number
  fileNames: string[]
  percent: number
  timeframe: ScreenshotTimeframe
}
