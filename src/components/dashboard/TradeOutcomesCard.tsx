import React, { useId, useState } from 'react'
import type { ResourceState } from '../../services/dashboardOrchestrator.ts'
import type { TradeOutcomesResponse } from '../../types/dashboard.ts'
import {
  formatPercentDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { formatCurrencyBalance } from '../../utils/pnlCurveLayout.ts'

export interface TradeOutcomesCardProps {
  tradeOutcomes: ResourceState<TradeOutcomesResponse>
  currency: string | null
  selectedAccountId?: string | null
  awaitingCustomDates: boolean
  defaultActiveCategory?: OutcomeCategory | null
}

export type OutcomeCategory = 'wins' | 'losses' | 'breakEven'
type OutcomesCardStatus = 'loading' | 'ready' | 'empty' | 'error' | 'idle'

interface OutcomeItem {
  key: OutcomeCategory
  label: string
  count: number
  formattedPercent: string
  percentUnavailable: boolean
  strokeColor: string
  modifierClass: string
  ariaSummary: string
}

const DONUT_SIZE = 180
const DONUT_CENTER = DONUT_SIZE / 2
const DONUT_RADIUS = 68
const DONUT_STROKE_WIDTH = 20
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS

function getCountedOutcomes(data: TradeOutcomesResponse): number {
  return data.wins + data.losses + data.breakEven
}

function resolveOutcomesStatus(
  tradeOutcomes: ResourceState<TradeOutcomesResponse>,
  selectedAccountId: string | null | undefined,
): { status: OutcomesCardStatus; data: TradeOutcomesResponse | null } {
  if (tradeOutcomes.status === 'loading') {
    return { status: 'loading', data: null }
  }

  if (tradeOutcomes.status === 'success' && tradeOutcomes.data) {
    if (selectedAccountId && tradeOutcomes.data.accountId !== selectedAccountId) {
      return { status: 'loading', data: null }
    }
    const countedOutcomes = getCountedOutcomes(tradeOutcomes.data)
    if (tradeOutcomes.data.totalClosedTrades === 0 || countedOutcomes === 0) {
      return { status: 'empty', data: tradeOutcomes.data }
    }
    return { status: 'ready', data: tradeOutcomes.data }
  }

  if (tradeOutcomes.status === 'error') {
    return { status: 'error', data: null }
  }

  return { status: 'idle', data: null }
}

function buildOutcomeItems(data: TradeOutcomesResponse): OutcomeItem[] {
  const specs: Array<{
    key: OutcomeCategory
    label: string
    count: number
    rawPercent: string | null
    strokeColor: string
    modifierClass: string
  }> = [
    {
      key: 'wins',
      label: 'Wins',
      count: data.wins,
      rawPercent: data.winPercent,
      strokeColor: 'var(--color-positive)',
      modifierClass: 'wins',
    },
    {
      key: 'losses',
      label: 'Losses',
      count: data.losses,
      rawPercent: data.lossPercent,
      strokeColor: 'var(--color-negative)',
      modifierClass: 'losses',
    },
    {
      key: 'breakEven',
      label: 'Break-even',
      count: data.breakEven,
      rawPercent: data.breakEvenPercent,
      strokeColor: 'var(--color-gold-primary)',
      modifierClass: 'breakeven',
    },
  ]

  return specs.map((spec) => {
    const formattedPercent = formatPercentDecimal(spec.rawPercent, 2)
    const percentUnavailable = formattedPercent === KPI_UNAVAILABLE
    const tradeWord = spec.count === 1 ? 'trade' : 'trades'
    const percentText = percentUnavailable ? 'percentage unavailable' : formattedPercent

    return {
      key: spec.key,
      label: spec.label,
      count: spec.count,
      formattedPercent,
      percentUnavailable,
      strokeColor: spec.strokeColor,
      modifierClass: spec.modifierClass,
      ariaSummary: `${spec.label}: ${spec.count} ${tradeWord} (${percentText})`,
    }
  })
}

interface ArcSegment {
  item: OutcomeItem
  dashArray: string
  dashOffset: number
}

function buildArcSegments(items: readonly OutcomeItem[], countedOutcomes: number): ArcSegment[] {
  if (countedOutcomes <= 0) {
    return []
  }
  const segments: ArcSegment[] = []
  let cumulativeLength = 0
  for (const item of items) {
    if (item.count <= 0) {
      continue
    }
    const segmentLength = (item.count / countedOutcomes) * DONUT_CIRCUMFERENCE
    segments.push({
      item,
      dashArray: `${segmentLength} ${DONUT_CIRCUMFERENCE}`,
      dashOffset: -cumulativeLength,
    })
    cumulativeLength += segmentLength
  }
  return segments
}

const EmptyOutcomesIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5V12l6 3.5" />
  </svg>
)

export const TradeOutcomesCard: React.FC<TradeOutcomesCardProps> = ({
  tradeOutcomes,
  currency,
  selectedAccountId,
  awaitingCustomDates,
  defaultActiveCategory = null,
}) => {
  const titleId = useId()
  const chartTitleId = useId()
  const chartDescId = useId()
  const [activeCategory, setActiveCategory] = useState<OutcomeCategory | null>(
    defaultActiveCategory,
  )

  const { status, data } = resolveOutcomesStatus(tradeOutcomes, selectedAccountId)
  const resolvedCurrency = currency ?? data?.currency ?? null
  const isLoading = status === 'loading'

  const items = status === 'ready' && data ? buildOutcomeItems(data) : []
  const activeItem =
    activeCategory !== null ? items.find((item) => item.key === activeCategory) ?? null : null

  const countedOutcomes = data ? getCountedOutcomes(data) : 0
  const missingPnlCount = data ? Math.max(0, data.totalClosedTrades - countedOutcomes) : 0
  const hasMissingPnl = missingPnlCount > 0

  // Build SVG arc segments using countedOutcomes (wins + losses + breakEven) so arc
  // proportions match backend winPercent/lossPercent/breakEvenPercent.
  const arcSegments = data ? buildArcSegments(items, countedOutcomes) : []

  const chartDescription = data
    ? hasMissingPnl
      ? `${countedOutcomes} closed ${countedOutcomes === 1 ? 'trade' : 'trades'} with P&L (${data.totalClosedTrades} closed, ${missingPnlCount} missing P&L): ${items
          .map((item) => item.ariaSummary)
          .join(', ')}.`
      : `${data.totalClosedTrades} closed ${
          data.totalClosedTrades === 1 ? 'trade' : 'trades'
        }: ${items.map((item) => item.ariaSummary).join(', ')}.`
    : ''

  return (
    <section
      className={`dash-outcomes-card${isLoading ? ' dash-outcomes-card--loading' : ''}`}
      data-outcomes-status={status}
      aria-labelledby={titleId}
      aria-busy={isLoading}
    >
      <div className="dash-outcomes-card__header">
        <h2 id={titleId} className="dash-outcomes-card__title">
          Trade Outcomes
        </h2>
        {status === 'ready' && data && (
          <span className="dash-outcomes-card__meta">
            {hasMissingPnl
              ? `${data.totalClosedTrades} closed · ${missingPnlCount} missing P&L`
              : `${data.totalClosedTrades} closed ${data.totalClosedTrades === 1 ? 'trade' : 'trades'}`}
          </span>
        )}
      </div>

      {isLoading && (
        <div className="dash-outcomes-card__skeleton" role="status" aria-live="polite">
          <span className="dash-kpi-card__sr-only">Loading trade outcomes</span>
          <div className="dash-outcomes-card__skeleton-donut" aria-hidden="true" />
          <div className="dash-outcomes-card__skeleton-legend" aria-hidden="true">
            <div className="dash-outcomes-card__skeleton-bar" />
            <div className="dash-outcomes-card__skeleton-bar" />
            <div className="dash-outcomes-card__skeleton-bar" />
          </div>
        </div>
      )}

      {status === 'empty' && (
        <div className="dash-outcomes-card__state" role="status" aria-live="polite">
          <div className="dash-outcomes-card__state-icon">{EmptyOutcomesIcon}</div>
          <p className="dash-outcomes-card__state-title">
            {data && data.totalClosedTrades > 0
              ? 'No closed trades with P&L recorded'
              : 'No closed trades in this period'}
          </p>
          <p className="dash-outcomes-card__state-message">
            {data && data.totalClosedTrades > 0
              ? `${data.totalClosedTrades} closed ${
                  data.totalClosedTrades === 1 ? 'trade has' : 'trades have'
                } no recorded P&L in this period.`
              : 'Win, loss, and break-even counts will appear once trades close in the selected range.'}
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="dash-outcomes-card__state dash-outcomes-card__state--error" role="status">
          <div className="dash-outcomes-card__state-icon">{EmptyOutcomesIcon}</div>
          <p className="dash-outcomes-card__state-title">Trade outcomes unavailable</p>
          <p className="dash-outcomes-card__state-message">
            {tradeOutcomes.error ?? 'Unable to display trade outcomes right now.'}
          </p>
        </div>
      )}

      {status === 'idle' && (
        <div className="dash-outcomes-card__state" role="status" aria-live="polite">
          <div className="dash-outcomes-card__state-icon">{EmptyOutcomesIcon}</div>
          <p className="dash-outcomes-card__state-title">
            {awaitingCustomDates ? 'Select custom dates' : 'Waiting for data'}
          </p>
          <p className="dash-outcomes-card__state-message">
            {awaitingCustomDates
              ? 'Choose both a start date and an end date to load trade outcomes.'
              : 'Outcome distribution will appear once data loads.'}
          </p>
        </div>
      )}

      {status === 'ready' && data && (
        <div
          className="dash-outcomes-card__body"
          onMouseLeave={() => setActiveCategory(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setActiveCategory(null)
            }
          }}
        >
          <div className="dash-outcomes-visual">
            <div className="dash-outcomes-donut">
              <svg
                className="dash-outcomes-donut__svg"
                viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
                role="img"
                aria-labelledby={`${chartTitleId} ${chartDescId}`}
                data-outcomes-chart="svg"
              >
                <title id={chartTitleId}>Trade outcome distribution</title>
                <desc id={chartDescId}>{chartDescription}</desc>

                {/* Base track ring */}
                <circle
                  cx={DONUT_CENTER}
                  cy={DONUT_CENTER}
                  r={DONUT_RADIUS}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.06)"
                  strokeWidth={DONUT_STROKE_WIDTH}
                />

                {/* Active outcome segments (zero-count categories are omitted) */}
                <g transform={`rotate(-90 ${DONUT_CENTER} ${DONUT_CENTER})`}>
                  {arcSegments.map(({ item, dashArray, dashOffset }) => {
                    const isActive = activeCategory === item.key
                    const isDimmed = activeCategory !== null && !isActive

                    return (
                      <circle
                        key={item.key}
                        cx={DONUT_CENTER}
                        cy={DONUT_CENTER}
                        r={DONUT_RADIUS}
                        fill="none"
                        stroke={item.strokeColor}
                        strokeWidth={isActive ? DONUT_STROKE_WIDTH + 3 : DONUT_STROKE_WIDTH}
                        strokeDasharray={dashArray}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="butt"
                        className={`dash-outcomes-donut__segment${
                          isDimmed ? ' dash-outcomes-donut__segment--dimmed' : ''
                        }`}
                        data-outcomes-segment={item.key}
                        data-outcomes-count={item.count}
                        tabIndex={0}
                        role="button"
                        aria-label={item.ariaSummary}
                        onMouseEnter={() => setActiveCategory(item.key)}
                        onFocus={() => setActiveCategory(item.key)}
                        onBlur={() =>
                          setActiveCategory((prev) => (prev === item.key ? null : prev))
                        }
                        onClick={() =>
                          setActiveCategory((prev) => (prev === item.key ? null : item.key))
                        }
                      />
                    )
                  })}
                </g>
              </svg>

              <div className="dash-outcomes-donut__center" aria-hidden="true">
                <span
                  className={`dash-outcomes-donut__center-value${
                    activeItem ? ` dash-outcomes-donut__center-value--${activeItem.modifierClass}` : ''
                  }`}
                  data-outcomes-center-value="true"
                >
                  {activeItem
                    ? activeItem.count
                    : hasMissingPnl
                      ? countedOutcomes
                      : data.totalClosedTrades}
                </span>
                <span className="dash-outcomes-donut__center-label" data-outcomes-center-label="true">
                  {activeItem
                    ? `${activeItem.label} · ${activeItem.formattedPercent}`
                    : hasMissingPnl
                      ? 'with P&L'
                      : data.totalClosedTrades === 1
                        ? 'Closed Trade'
                        : 'Closed Trades'}
                </span>
              </div>
            </div>

            <ul className="dash-outcomes-legend" aria-label="Trade outcome breakdown">
              {items.map((item) => {
                const isActive = activeCategory === item.key
                return (
                  <li
                    key={item.key}
                    className={`dash-outcomes-legend__item${
                      isActive ? ' dash-outcomes-legend__item--active' : ''
                    }${item.count === 0 ? ' dash-outcomes-legend__item--zero' : ''}`}
                    data-outcomes-legend={item.key}
                    onMouseEnter={() => setActiveCategory(item.key)}
                    onFocus={() => setActiveCategory(item.key)}
                    onBlur={() =>
                      setActiveCategory((prev) => (prev === item.key ? null : prev))
                    }
                  >
                    <div className="dash-outcomes-legend__left">
                      <span
                        className={`dash-outcomes-legend__swatch dash-outcomes-legend__swatch--${item.modifierClass}`}
                        aria-hidden="true"
                      />
                      <span className="dash-outcomes-legend__label">{item.label}</span>
                    </div>
                    <div className="dash-outcomes-legend__values">
                      <span
                        className="dash-outcomes-legend__count"
                        data-outcomes-count-value={item.key}
                      >
                        {item.count}
                      </span>
                      <span
                        className={`dash-outcomes-legend__percent${
                          item.percentUnavailable ? ' dash-outcomes-legend__percent--muted' : ''
                        }`}
                        data-outcomes-percent-value={item.key}
                        aria-label={item.percentUnavailable ? 'Unavailable' : undefined}
                      >
                        {item.formattedPercent}
                      </span>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          <dl className="dash-outcomes-stats" aria-label="Outcome averages and totals">
            <div className="dash-outcomes-stat" title="Sum of positive Net P&L from closed trades">
              <dt className="dash-outcomes-stat__label">Gross Profit</dt>
              <dd
                data-outcomes-stat="gross-profit"
                className={`dash-outcomes-stat__value${
                  getDecimalSign(data.grossProfit) === 'positive'
                    ? ' dash-outcomes-stat__value--positive'
                    : ''
                }`}
              >
                {formatCurrencyBalance(data.grossProfit, resolvedCurrency)}
              </dd>
            </div>

            <div className="dash-outcomes-stat" title="Absolute sum of negative Net P&L from closed trades">
              <dt className="dash-outcomes-stat__label">Gross Loss</dt>
              <dd
                data-outcomes-stat="gross-loss"
                className={`dash-outcomes-stat__value${
                  getDecimalSign(data.grossLoss) !== 'zero' &&
                  getDecimalSign(data.grossLoss) !== 'none'
                    ? ' dash-outcomes-stat__value--negative'
                    : ''
                }`}
              >
                {formatCurrencyBalance(data.grossLoss, resolvedCurrency)}
              </dd>
            </div>

            <div className="dash-outcomes-stat">
              <dt className="dash-outcomes-stat__label">Avg Win</dt>
              <dd
                data-outcomes-stat="average-win"
                aria-label={data.averageWin === null ? 'Unavailable' : undefined}
                className={`dash-outcomes-stat__value${
                  data.averageWin === null ? ' dash-outcomes-stat__value--muted' : ''
                }`}
              >
                {formatCurrencyBalance(data.averageWin, resolvedCurrency)}
              </dd>
            </div>

            <div className="dash-outcomes-stat">
              <dt className="dash-outcomes-stat__label">Avg Loss</dt>
              <dd
                data-outcomes-stat="average-loss"
                aria-label={data.averageLoss === null ? 'Unavailable' : undefined}
                className={`dash-outcomes-stat__value${
                  data.averageLoss === null ? ' dash-outcomes-stat__value--muted' : ''
                }`}
              >
                {formatCurrencyBalance(data.averageLoss, resolvedCurrency)}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  )
}
