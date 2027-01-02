import type { PnlCurvePoint, TradePnlCurveItem } from '../types/dashboard.ts'
import {
  formatCurrencyDecimal,
  getDecimalSign,
  type DecimalSign,
} from './dashboardFormat.ts'

const DECIMAL_PATTERN = /^(-?)(\d+)(?:\.(\d+))?$/
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const

export const CHART_VIEWBOX_WIDTH = 760
export const CHART_VIEWBOX_HEIGHT = 210
export const CHART_PADDING = {
  top: 18,
  right: 20,
  bottom: 32,
  left: 78,
} as const

export const CHART_PLOT_WIDTH =
  CHART_VIEWBOX_WIDTH - CHART_PADDING.left - CHART_PADDING.right
export const CHART_PLOT_HEIGHT =
  CHART_VIEWBOX_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom

interface ParsedRawDecimal {
  isNegative: boolean
  integerPart: string
  fractionPart: string
}

function parseRawDecimal(value: string): ParsedRawDecimal | null {
  const match = DECIMAL_PATTERN.exec(value.trim())
  if (!match) {
    return null
  }
  return {
    isNegative: match[1] === '-',
    integerPart: match[2],
    fractionPart: match[3] ?? '',
  }
}

/**
 * Converts a decimal string to an exact scaled BigInt without floating-point math.
 */
export function decimalToScaledBigInt(value: string, scale: number): bigint | null {
  const parsed = parseRawDecimal(value)
  if (!parsed) {
    return null
  }
  const paddedFraction = parsed.fractionPart.padEnd(scale, '0').slice(0, scale)
  const magnitude = BigInt(`${parsed.integerPart}${paddedFraction}`)
  if (magnitude === 0n) {
    return 0n
  }
  return parsed.isNegative ? -magnitude : magnitude
}

/**
 * Converts a scaled BigInt back into an exact decimal string without floating-point math.
 */
export function scaledBigIntToDecimalString(value: bigint, scale: number): string {
  const isNegative = value < 0n
  const abs = isNegative ? -value : value
  const digits = abs.toString()

  if (scale === 0) {
    return isNegative && abs !== 0n ? `-${digits}` : digits
  }

  if (digits.length <= scale) {
    const padded = digits.padStart(scale, '0')
    return isNegative && abs !== 0n ? `-0.${padded}` : `0.${padded}`
  }

  const splitAt = digits.length - scale
  const intPart = digits.slice(0, splitAt)
  const fracPart = digits.slice(splitAt)
  return isNegative && abs !== 0n ? `-${intPart}.${fracPart}` : `${intPart}.${fracPart}`
}

function bigIntPow10(exponent: number): bigint {
  let result = 1n
  for (let i = 0; i < exponent; i += 1) {
    result *= 10n
  }
  return result
}

function computeNiceTickStep(span: bigint, targetIntervals: number): bigint {
  if (span <= 0n) {
    return 1n
  }
  const intervals = BigInt(Math.max(targetIntervals, 1))
  // Ceil division: rawStep = ceil(span / intervals)
  const rawStep = (span + intervals - 1n) / intervals
  if (rawStep <= 1n) {
    return 1n
  }

  const rawText = rawStep.toString()
  const exponent = rawText.length - 1
  const unit = bigIntPow10(exponent)

  if (rawStep <= unit) {
    return unit
  }
  if (rawStep <= 2n * unit) {
    return 2n * unit
  }
  if (rawStep <= 5n * unit) {
    return 5n * unit
  }
  return 10n * unit
}

function floorDiv(a: bigint, b: bigint): bigint {
  const q = a / b
  const r = a % b
  if (r !== 0n && (r < 0n) !== (b < 0n)) {
    return q - 1n
  }
  return q
}

function ceilDiv(a: bigint, b: bigint): bigint {
  const q = a / b
  const r = a % b
  if (r !== 0n && (r > 0n) === (b > 0n)) {
    return q + 1n
  }
  return q
}

function roundTo2Decimals(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Formats an account balance decimal string without a leading '+' sign
 * while reusing the project's string-safe currency formatter.
 */
export function formatCurrencyBalance(
  value: string | null | undefined,
  currency: string | null | undefined,
): string {
  const formatted = formatCurrencyDecimal(value, currency)
  return formatted.startsWith('+') ? formatted.slice(1) : formatted
}

/**
 * Formats an ISO YYYY-MM-DD local calendar date strictly from its components
 * so the browser's local timezone never shifts the day backward or forward.
 */
export function formatLocalCalendarDate(
  isoDate: string,
  options: { includeYear?: boolean } = {},
): string {
  const match = ISO_DATE_PATTERN.exec(isoDate.trim())
  if (!match) {
    return isoDate
  }
  const year = match[1]
  const monthIndex = Number(match[2]) - 1
  const day = String(Number(match[3]))
  const monthName = SHORT_MONTHS[monthIndex]
  if (!monthName) {
    return isoDate
  }
  return options.includeYear ? `${monthName} ${day}, ${year}` : `${monthName} ${day}`
}

export interface PnlCurveAxisTick {
  y: number
  label: string
  isZero: boolean
}

export interface PnlCurveXAxisLabel {
  index: number
  x: number
  label: string
  date: string
  anchor: 'start' | 'middle' | 'end'
}

export interface PnlCurvePlottedPoint {
  index: number
  x: number
  y: number
  date: string
  shortDateLabel: string
  fullDateLabel: string
  tradeCount: number
  dailyNetPnl: string
  cumulativeNetPnl: string
  equity: string
  formattedDailyPnl: string
  formattedCumulativePnl: string
  formattedEquity: string
  dailySign: DecimalSign
  cumulativeSign: DecimalSign
}

export interface PnlCurveGeometry {
  points: PnlCurvePlottedPoint[]
  yTicks: PnlCurveAxisTick[]
  xLabels: PnlCurveXAxisLabel[]
  plotLeft: number
  plotRight: number
  zeroY: number | null
  linePath: string
  areaPath: string
  isSinglePoint: boolean
  hasArea: boolean
  leftPercent: (x: number) => number
  topPercent: (y: number) => number
}

function selectXAxisIndices(count: number, maxLabels = 6): number[] {
  if (count <= 0) {
    return []
  }
  if (count <= maxLabels) {
    return Array.from({ length: count }, (_, idx) => idx)
  }

  const indices = new Set<number>([0, count - 1])
  const steps = maxLabels - 1
  for (let step = 1; step < steps; step += 1) {
    const idx = Math.round((step * (count - 1)) / steps)
    indices.add(idx)
  }
  return Array.from(indices).sort((a, b) => a - b)
}

function buildDomainAndTicks(
  minVal: bigint,
  maxVal: bigint,
): { domainMin: bigint; domainMax: bigint; tickValues: bigint[] } {
  // Always anchor 0 in the P&L curve scale so cumulative values relate to breakeven.
  const anchoredMin = minVal < 0n ? minVal : 0n
  const anchoredMax = maxVal > 0n ? maxVal : 0n

  if (anchoredMin === 0n && anchoredMax === 0n) {
    return {
      domainMin: 0n,
      domainMax: 0n,
      tickValues: [0n],
    }
  }

  const rawSpan = anchoredMax - anchoredMin
  const step = computeNiceTickStep(rawSpan, 4)

  const domainMin = anchoredMin < 0n ? floorDiv(anchoredMin, step) * step : 0n
  const domainMax = anchoredMax > 0n ? ceilDiv(anchoredMax, step) * step : 0n

  const tickValues: bigint[] = []
  for (let current = domainMin; current <= domainMax; current += step) {
    tickValues.push(current)
    // Hard safety guard against unexpected tick explosion
    if (tickValues.length > 10) {
      break
    }
  }

  return { domainMin, domainMax, tickValues }
}

/**
 * Computes responsive SVG plot geometry for backend-provided P&L curve points
 * strictly in backend chronological order, using exact BigInt math for all
 * financial comparisons, scaling, and tick calculations.
 */
export function buildPnlCurveGeometry(
  rawPoints: readonly PnlCurvePoint[],
  currency: string | null | undefined,
): PnlCurveGeometry | null {
  if (rawPoints.length === 0) {
    return null
  }

  // Determine highest decimal precision across backend cumulativeNetPnl strings (min 4).
  let scale = 4
  for (const point of rawPoints) {
    const parsed = parseRawDecimal(point.cumulativeNetPnl)
    if (parsed && parsed.fractionPart.length > scale) {
      scale = parsed.fractionPart.length
    }
  }

  const scaledValues: bigint[] = []
  for (const point of rawPoints) {
    const scaled = decimalToScaledBigInt(point.cumulativeNetPnl, scale)
    if (scaled === null) {
      return null
    }
    scaledValues.push(scaled)
  }

  let minVal = scaledValues[0]
  let maxVal = scaledValues[0]
  for (let i = 1; i < scaledValues.length; i += 1) {
    if (scaledValues[i] < minVal) minVal = scaledValues[i]
    if (scaledValues[i] > maxVal) maxVal = scaledValues[i]
  }

  const { domainMin, domainMax, tickValues } = buildDomainAndTicks(minVal, maxVal)
  const span = domainMax - domainMin

  // Pre-format Y-axis labels so left plot margin safely prevents clipping on large values.
  const rawTickLabels = tickValues.map((value) =>
    formatCurrencyDecimal(scaledBigIntToDecimalString(value, scale), currency),
  )
  const maxLabelChars = rawTickLabels.reduce((max, label) => Math.max(max, label.length), 0)
  const plotLeft = Math.min(132, Math.max(CHART_PADDING.left, maxLabelChars * 7.2 + 20))
  const plotRight = CHART_VIEWBOX_WIDTH - CHART_PADDING.right
  const plotWidth = plotRight - plotLeft

  // Convert scaled financial BigInt -> screen Y pixel coordinate in [top, top + plotHeight].
  const mapValueToY = (value: bigint): number => {
    if (span === 0n) {
      return roundTo2Decimals(CHART_PADDING.top + CHART_PLOT_HEIGHT / 2)
    }
    const plotHeightMilli = BigInt(CHART_PLOT_HEIGHT * 1000)
    const offsetMilli = ((domainMax - value) * plotHeightMilli) / span
    return roundTo2Decimals(CHART_PADDING.top + Number(offsetMilli) / 1000)
  }

  const isSinglePoint = rawPoints.length === 1
  const mapIndexToX = (index: number): number => {
    if (isSinglePoint) {
      return roundTo2Decimals(plotLeft + plotWidth / 2)
    }
    return roundTo2Decimals(
      plotLeft + (index * plotWidth) / (rawPoints.length - 1),
    )
  }

  const years = new Set(rawPoints.map((point) => point.date.slice(0, 4)))
  const includeYearInAxis = years.size > 1

  const points: PnlCurvePlottedPoint[] = rawPoints.map((point, index) => {
    const x = mapIndexToX(index)
    const y = mapValueToY(scaledValues[index])

    return {
      index,
      x,
      y,
      date: point.date,
      shortDateLabel: formatLocalCalendarDate(point.date, { includeYear: includeYearInAxis }),
      fullDateLabel: formatLocalCalendarDate(point.date, { includeYear: true }),
      tradeCount: point.tradeCount,
      dailyNetPnl: point.dailyNetPnl,
      cumulativeNetPnl: point.cumulativeNetPnl,
      equity: point.equity,
      formattedDailyPnl: formatCurrencyDecimal(point.dailyNetPnl, currency),
      formattedCumulativePnl: formatCurrencyDecimal(point.cumulativeNetPnl, currency),
      formattedEquity: formatCurrencyBalance(point.equity, currency),
      dailySign: getDecimalSign(point.dailyNetPnl),
      cumulativeSign: getDecimalSign(point.cumulativeNetPnl),
    }
  })

  const yTicks: PnlCurveAxisTick[] = tickValues.map((value, index) => ({
    y: mapValueToY(value),
    label: rawTickLabels[index],
    isZero: value === 0n,
  }))

  const zeroY = domainMin <= 0n && domainMax >= 0n ? mapValueToY(0n) : null

  const xAxisIndices = selectXAxisIndices(points.length, 6)
  const xLabels: PnlCurveXAxisLabel[] = xAxisIndices.map((idx, pos) => {
    const point = points[idx]
    let anchor: 'start' | 'middle' | 'end' = 'middle'
    if (!isSinglePoint) {
      if (pos === 0) anchor = 'start'
      else if (pos === xAxisIndices.length - 1) anchor = 'end'
    }
    return {
      index: idx,
      x: point.x,
      label: point.shortDateLabel,
      date: point.date,
      anchor,
    }
  })

  let linePath = ''
  let areaPath = ''
  const hasArea = !isSinglePoint && zeroY !== null

  if (!isSinglePoint) {
    linePath = points
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' ')

    if (zeroY !== null) {
      const first = points[0]
      const last = points[points.length - 1]
      areaPath = `${linePath} L ${last.x} ${zeroY} L ${first.x} ${zeroY} Z`
    }
  }

  return {
    points,
    yTicks,
    xLabels,
    plotLeft,
    plotRight,
    zeroY,
    linePath,
    areaPath,
    isSinglePoint,
    hasArea,
    leftPercent: (x: number) => roundTo2Decimals((x / CHART_VIEWBOX_WIDTH) * 100),
    topPercent: (y: number) => roundTo2Decimals((y / CHART_VIEWBOX_HEIGHT) * 100),
  }
}

export interface TradePnlCurvePlottedPoint {
  index: number
  tradeNumber: number
  tradeLabel: string
  id: string
  instrument: string
  x: number
  y: number
  closedAt: string | null
  closingDateLabel: string
  netPnl: string
  formattedNetPnl: string
  pnlSign: DecimalSign
  cumulativeNetPnl: string
  formattedCumulativePnl: string
  cumulativeSign: DecimalSign
}

export interface TradePnlCurveXAxisLabel {
  index: number
  tradeNumber: number
  x: number
  label: string
  anchor: 'start' | 'middle' | 'end'
}

export interface TradePnlCurveGeometry {
  points: TradePnlCurvePlottedPoint[]
  yTicks: PnlCurveAxisTick[]
  xLabels: TradePnlCurveXAxisLabel[]
  plotLeft: number
  plotRight: number
  zeroY: number | null
  linePath: string
  areaPath: string
  isSinglePoint: boolean
  hasArea: boolean
  leftPercent: (x: number) => number
  topPercent: (y: number) => number
}

function compareClosedTradesChronologically(a: TradePnlCurveItem, b: TradePnlCurveItem): number {
  const hasClosedAtA = typeof a.closedAt === 'string' && a.closedAt.trim().length > 0
  const hasClosedAtB = typeof b.closedAt === 'string' && b.closedAt.trim().length > 0

  // Keep dated closed trades strictly ordered before undated closed trades while
  // preserving the backend's relative ordering (tradeNumber ASC, id ASC) for ties.
  if (hasClosedAtA && !hasClosedAtB) {
    return -1
  }
  if (!hasClosedAtA && hasClosedAtB) {
    return 1
  }

  if (hasClosedAtA && hasClosedAtB) {
    const timeA = Date.parse(a.closedAt!)
    const timeB = Date.parse(b.closedAt!)

    if (Number.isFinite(timeA) && Number.isFinite(timeB) && timeA !== timeB) {
      return timeA - timeB
    }

    if (a.closedAt! !== b.closedAt!) {
      return a.closedAt! < b.closedAt! ? -1 : 1
    }
  }

  if (!hasClosedAtA && !hasClosedAtB) {
    // Preserve backend order (tradeNumber ASC, id ASC) for undated closed trades.
    return 0
  }

  if (a.id !== b.id) {
    return a.id < b.id ? -1 : 1
  }

  return 0
}

/**
 * Formats the UTC calendar date component of an ISO closedAt timestamp
 * without letting browser local timezone shift the displayed closing date.
 */
export function formatUtcClosingDate(closedAt: string | null): string {
  if (!closedAt || !closedAt.trim()) {
    return '—'
  }
  const trimmed = closedAt.trim()
  const datePart = trimmed.slice(0, 10)
  return formatLocalCalendarDate(datePart, { includeYear: true })
}

/**
 * Computes responsive SVG plot geometry for cumulative closed-trade net P&L
 * versus sequential trade number (#1, #2, #3, ...).
 *
 * Uses exact BigInt math for the running cumulative sum, scaling, and Y-axis ticks,
 * while preserving each trade's individual `netPnl` for tooltips and inspection.
 */
export function buildTradePnlCurveGeometry(
  rawTrades: readonly TradePnlCurveItem[],
  currency: string | null | undefined,
): TradePnlCurveGeometry | null {
  if (rawTrades.length === 0) {
    return null
  }

  const orderedTrades = [...rawTrades].sort(compareClosedTradesChronologically)

  let scale = 4
  for (const trade of orderedTrades) {
    const parsed = parseRawDecimal(trade.netPnl)
    if (parsed && parsed.fractionPart.length > scale) {
      scale = parsed.fractionPart.length
    }
  }

  const cumulativeValues: bigint[] = []
  let runningTotal = 0n
  for (const trade of orderedTrades) {
    const scaled = decimalToScaledBigInt(trade.netPnl, scale)
    if (scaled === null) {
      return null
    }
    runningTotal += scaled
    cumulativeValues.push(runningTotal)
  }

  let minVal = cumulativeValues[0]
  let maxVal = cumulativeValues[0]
  for (let i = 1; i < cumulativeValues.length; i += 1) {
    if (cumulativeValues[i] < minVal) minVal = cumulativeValues[i]
    if (cumulativeValues[i] > maxVal) maxVal = cumulativeValues[i]
  }

  const { domainMin, domainMax, tickValues } = buildDomainAndTicks(minVal, maxVal)
  const span = domainMax - domainMin

  const rawTickLabels = tickValues.map((value) =>
    formatCurrencyDecimal(scaledBigIntToDecimalString(value, scale), currency),
  )
  const maxLabelChars = rawTickLabels.reduce((max, label) => Math.max(max, label.length), 0)
  const plotLeft = Math.min(132, Math.max(CHART_PADDING.left, maxLabelChars * 7.2 + 20))
  const plotRight = CHART_VIEWBOX_WIDTH - CHART_PADDING.right
  const plotWidth = plotRight - plotLeft

  const mapValueToY = (value: bigint): number => {
    if (span === 0n) {
      return roundTo2Decimals(CHART_PADDING.top + CHART_PLOT_HEIGHT / 2)
    }
    const plotHeightMilli = BigInt(CHART_PLOT_HEIGHT * 1000)
    const offsetMilli = ((domainMax - value) * plotHeightMilli) / span
    return roundTo2Decimals(CHART_PADDING.top + Number(offsetMilli) / 1000)
  }

  const isSinglePoint = orderedTrades.length === 1
  const mapIndexToX = (index: number): number => {
    if (isSinglePoint) {
      return roundTo2Decimals(plotLeft + plotWidth / 2)
    }
    return roundTo2Decimals(plotLeft + (index * plotWidth) / (orderedTrades.length - 1))
  }

  const points: TradePnlCurvePlottedPoint[] = orderedTrades.map((trade, index) => {
    const tradeNumber = index + 1
    const cumulativeNetPnl = scaledBigIntToDecimalString(cumulativeValues[index], scale)
    return {
      index,
      tradeNumber,
      tradeLabel: `#${tradeNumber}`,
      id: trade.id,
      instrument: trade.instrument,
      x: mapIndexToX(index),
      y: mapValueToY(cumulativeValues[index]),
      closedAt: trade.closedAt,
      closingDateLabel: formatUtcClosingDate(trade.closedAt),
      netPnl: trade.netPnl,
      formattedNetPnl: formatCurrencyDecimal(trade.netPnl, currency),
      pnlSign: getDecimalSign(trade.netPnl),
      cumulativeNetPnl,
      formattedCumulativePnl: formatCurrencyDecimal(cumulativeNetPnl, currency),
      cumulativeSign: getDecimalSign(cumulativeNetPnl),
    }
  })

  const yTicks: PnlCurveAxisTick[] = tickValues.map((value, index) => ({
    y: mapValueToY(value),
    label: rawTickLabels[index],
    isZero: value === 0n,
  }))

  const zeroY = domainMin <= 0n && domainMax >= 0n ? mapValueToY(0n) : null

  const xAxisIndices = selectXAxisIndices(points.length, 7)
  const xLabels: TradePnlCurveXAxisLabel[] = xAxisIndices.map((idx, pos) => {
    const point = points[idx]
    let anchor: 'start' | 'middle' | 'end' = 'middle'
    if (!isSinglePoint) {
      if (pos === 0) anchor = 'start'
      else if (pos === xAxisIndices.length - 1) anchor = 'end'
    }
    return {
      index: idx,
      tradeNumber: point.tradeNumber,
      x: point.x,
      label: point.tradeLabel,
      anchor,
    }
  })

  let linePath = ''
  let areaPath = ''
  const hasArea = !isSinglePoint && zeroY !== null

  if (!isSinglePoint) {
    linePath = points
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' ')

    if (zeroY !== null) {
      const first = points[0]
      const last = points[points.length - 1]
      areaPath = `${linePath} L ${last.x} ${zeroY} L ${first.x} ${zeroY} Z`
    }
  }

  return {
    points,
    yTicks,
    xLabels,
    plotLeft,
    plotRight,
    zeroY,
    linePath,
    areaPath,
    isSinglePoint,
    hasArea,
    leftPercent: (x: number) => roundTo2Decimals((x / CHART_VIEWBOX_WIDTH) * 100),
    topPercent: (y: number) => roundTo2Decimals((y / CHART_VIEWBOX_HEIGHT) * 100),
  }
}
