import React, { useId, useMemo, useState } from 'react'
import type { ResourceState } from '../../services/dashboardOrchestrator.ts'
import type { PnlCurveResponse } from '../../types/dashboard.ts'
import type { DecimalSign } from '../../utils/dashboardFormat.ts'
import {
  buildPnlCurveGeometry,
  CHART_PADDING,
  CHART_PLOT_HEIGHT,
  CHART_VIEWBOX_HEIGHT,
  CHART_VIEWBOX_WIDTH,
} from '../../utils/pnlCurveLayout.ts'

export interface PnlCurveCardProps {
  pnlCurve: ResourceState<PnlCurveResponse>
  currency: string | null
  selectedAccountId?: string | null
  awaitingCustomDates: boolean
  defaultActiveIndex?: number | null
  headerAction?: React.ReactNode
}

type CurveCardStatus = 'loading' | 'ready' | 'empty' | 'error' | 'idle'

function getValueToneClass(sign: DecimalSign): string {
  switch (sign) {
    case 'positive':
      return 'dash-pnl-tooltip__value--positive'
    case 'negative':
      return 'dash-pnl-tooltip__value--negative'
    default:
      return ''
  }
}

function getTradeCountLabel(tradeCount: number): string {
  return tradeCount === 1 ? '1 trade' : `${tradeCount} trades`
}

function resolveCurveStatus(
  pnlCurve: ResourceState<PnlCurveResponse>,
  selectedAccountId: string | null | undefined,
): { status: CurveCardStatus; data: PnlCurveResponse | null } {
  if (pnlCurve.status === 'loading') {
    return { status: 'loading', data: null }
  }

  if (pnlCurve.status === 'success' && pnlCurve.data) {
    if (selectedAccountId && pnlCurve.data.accountId !== selectedAccountId) {
      return { status: 'loading', data: null }
    }
    if (pnlCurve.data.points.length === 0) {
      return { status: 'empty', data: pnlCurve.data }
    }
    return { status: 'ready', data: pnlCurve.data }
  }

  if (pnlCurve.status === 'error') {
    return { status: 'error', data: null }
  }

  return { status: 'idle', data: null }
}

const EmptyChartIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M4 18V6" />
    <path d="M4 18h16" />
    <path d="M7.5 14l3.5-3.5 3 2.5 5-5.5" />
  </svg>
)

export const PnlCurveCard: React.FC<PnlCurveCardProps> = ({
  pnlCurve,
  currency,
  selectedAccountId,
  awaitingCustomDates,
  defaultActiveIndex = null,
  headerAction,
}) => {
  const gradientId = useId()
  const titleId = useId()
  const tooltipId = useId()
  const [activeIndex, setActiveIndex] = useState<number | null>(defaultActiveIndex)

  const { status, data } = resolveCurveStatus(pnlCurve, selectedAccountId)
  const resolvedCurrency = currency ?? data?.currency ?? null

  const geometry = useMemo(() => {
    if (status !== 'ready' || !data) {
      return null
    }
    return buildPnlCurveGeometry(data.points, resolvedCurrency)
  }, [status, data, resolvedCurrency])

  const effectiveStatus: CurveCardStatus =
    status === 'ready' && geometry === null ? 'error' : status

  const activePoint =
    geometry && activeIndex !== null && activeIndex >= 0 && activeIndex < geometry.points.length
      ? geometry.points[activeIndex]
      : null

  const isLoading = effectiveStatus === 'loading'
  const showPermanentDots = geometry ? geometry.points.length <= 16 : false
  const plotBottom = CHART_PADDING.top + CHART_PLOT_HEIGHT

  // Clamp horizontal tooltip anchor so the tooltip never clips past card boundaries.
  const tooltipLeftPct = activePoint && geometry
    ? Math.min(82, Math.max(18, geometry.leftPercent(activePoint.x)))
    : 50
  const tooltipAlignClass = activePoint && geometry
    ? geometry.leftPercent(activePoint.x) > 68
      ? 'dash-pnl-tooltip--end'
      : geometry.leftPercent(activePoint.x) < 26
        ? 'dash-pnl-tooltip--start'
        : ''
    : ''

  return (
    <section
      className={`dash-pnl-card${isLoading ? ' dash-pnl-card--loading' : ''}`}
      data-pnl-status={effectiveStatus}
      aria-labelledby={titleId}
      aria-busy={isLoading}
    >
      <div className="dash-pnl-card__header">
        <div className="dash-pnl-card__title-group">
          <h2 id={titleId} className="dash-pnl-card__title">
            P&amp;L Curve
          </h2>
          {effectiveStatus === 'ready' && geometry && (
            <span className="dash-pnl-card__meta">
              {geometry.points.length === 1 ? '1 trading day' : `${geometry.points.length} trading days`}
            </span>
          )}
        </div>
        {headerAction}
      </div>

      {isLoading && (
        <div className="dash-pnl-card__skeleton" role="status" aria-live="polite">
          <span className="dash-kpi-card__sr-only">Loading P&amp;L curve</span>
          <div className="dash-pnl-card__skeleton-grid" aria-hidden="true">
            <div className="dash-pnl-card__skeleton-line" />
            <div className="dash-pnl-card__skeleton-line" />
            <div className="dash-pnl-card__skeleton-line" />
            <div className="dash-pnl-card__skeleton-line" />
          </div>
          <div className="dash-pnl-card__skeleton-wave" aria-hidden="true" />
        </div>
      )}

      {effectiveStatus === 'empty' && (
        <div className="dash-pnl-card__state" role="status" aria-live="polite">
          <div className="dash-pnl-card__state-icon">{EmptyChartIcon}</div>
          <p className="dash-pnl-card__state-title">No P&amp;L activity in this period</p>
          <p className="dash-pnl-card__state-message">
            Closed trades within the selected date range will appear here chronologically.
          </p>
        </div>
      )}

      {effectiveStatus === 'error' && (
        <div className="dash-pnl-card__state dash-pnl-card__state--error" role="status">
          <div className="dash-pnl-card__state-icon">{EmptyChartIcon}</div>
          <p className="dash-pnl-card__state-title">P&amp;L curve unavailable</p>
          <p className="dash-pnl-card__state-message">
            {pnlCurve.error ?? 'Unable to display P&L curve data right now.'}
          </p>
        </div>
      )}

      {effectiveStatus === 'idle' && (
        <div className="dash-pnl-card__state" role="status" aria-live="polite">
          <div className="dash-pnl-card__state-icon">{EmptyChartIcon}</div>
          <p className="dash-pnl-card__state-title">
            {awaitingCustomDates ? 'Select custom dates' : 'Waiting for data'}
          </p>
          <p className="dash-pnl-card__state-message">
            {awaitingCustomDates
              ? 'Choose both a start date and an end date to load your P&L curve.'
              : 'Your cumulative P&L progression will appear once data loads.'}
          </p>
        </div>
      )}

      {effectiveStatus === 'ready' && geometry && (
        <div
          className="dash-pnl-chart"
          onMouseLeave={() => setActiveIndex(null)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setActiveIndex(null)
            }
          }}
        >
          <svg
            className="dash-pnl-chart__svg"
            viewBox={`0 0 ${CHART_VIEWBOX_WIDTH} ${CHART_VIEWBOX_HEIGHT}`}
            role="img"
            aria-label={`Cumulative P&L curve showing ${geometry.points.length} trading ${
              geometry.points.length === 1 ? 'day' : 'days'
            }`}
            data-pnl-chart="svg"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-gold-primary)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--color-gold-primary)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines & Y-axis labels */}
            <g className="dash-pnl-chart__grid" aria-hidden="true">
              {geometry.yTicks.map((tick) => (
                <g key={`${tick.label}-${tick.y}`}>
                  <line
                    x1={geometry.plotLeft}
                    x2={geometry.plotRight}
                    y1={tick.y}
                    y2={tick.y}
                    className={
                      tick.isZero ? 'dash-pnl-chart__zero-line' : 'dash-pnl-chart__grid-line'
                    }
                  />
                  <text
                    x={geometry.plotLeft - 10}
                    y={tick.y}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className={`dash-pnl-chart__axis-text${
                      tick.isZero ? ' dash-pnl-chart__axis-text--zero' : ''
                    }`}
                  >
                    {tick.label}
                  </text>
                </g>
              ))}
            </g>

            {/* X-axis local calendar date labels */}
            <g className="dash-pnl-chart__x-axis" aria-hidden="true">
              {geometry.xLabels.map((tick) => (
                <text
                  key={`${tick.date}-${tick.index}`}
                  x={tick.x}
                  y={CHART_VIEWBOX_HEIGHT - 12}
                  textAnchor={tick.anchor}
                  className="dash-pnl-chart__axis-text"
                >
                  {tick.label}
                </text>
              ))}
            </g>

            {/* Active vertical crosshair guide */}
            {activePoint && (
              <line
                x1={activePoint.x}
                x2={activePoint.x}
                y1={CHART_PADDING.top}
                y2={plotBottom}
                className="dash-pnl-chart__crosshair"
                aria-hidden="true"
              />
            )}

            {/* Area fill & gold P&L line (multi-point only — never fabricates a second point) */}
            {geometry.hasArea && geometry.areaPath && (
              <path
                d={geometry.areaPath}
                fill={`url(#${gradientId})`}
                className="dash-pnl-chart__area"
                data-pnl-area="true"
              />
            )}
            {!geometry.isSinglePoint && geometry.linePath && (
              <path
                d={geometry.linePath}
                className="dash-pnl-chart__line"
                data-pnl-line="true"
              />
            )}

            {/* Single-point visual guide linking the point to the Y-axis baseline */}
            {geometry.isSinglePoint && (
              <line
                x1={geometry.plotLeft}
                x2={geometry.points[0].x}
                y1={geometry.points[0].y}
                y2={geometry.points[0].y}
                className="dash-pnl-chart__single-guide"
                aria-hidden="true"
              />
            )}

            {/* Interactive data points (keyboard & hover accessible) */}
            <g className="dash-pnl-chart__points">
              {geometry.points.map((point) => {
                const isActive = activeIndex === point.index
                const isVisibleDot = showPermanentDots || geometry.isSinglePoint || isActive
                const ariaDescription = `${point.fullDateLabel}: Daily P&L ${point.formattedDailyPnl}, Cumulative P&L ${point.formattedCumulativePnl}, Equity ${point.formattedEquity}`

                return (
                  <g
                    key={point.date}
                    className="dash-pnl-chart__point-group"
                    role="button"
                    tabIndex={0}
                    aria-label={ariaDescription}
                    aria-describedby={isActive ? tooltipId : undefined}
                    data-pnl-point={point.date}
                    data-daily-pnl={point.formattedDailyPnl}
                    data-cumulative-pnl={point.formattedCumulativePnl}
                    data-equity={point.formattedEquity}
                    onMouseEnter={() => setActiveIndex(point.index)}
                    onPointerEnter={() => setActiveIndex(point.index)}
                    onFocus={() => setActiveIndex(point.index)}
                    onBlur={() => setActiveIndex((prev) => (prev === point.index ? null : prev))}
                    onClick={() =>
                      setActiveIndex((prev) => (prev === point.index ? null : point.index))
                    }
                  >
                    <title>{ariaDescription}</title>
                    {/* Generous transparent hit target for easy hover/tap */}
                    <circle
                      cx={point.x}
                      cy={point.y}
                      r={18}
                      fill="transparent"
                    />
                    {(isActive || geometry.isSinglePoint) && (
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={isActive ? 10 : 9}
                        className="dash-pnl-chart__dot-halo"
                      />
                    )}
                    {isVisibleDot && (
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={geometry.isSinglePoint || isActive ? 5 : 3.5}
                        className={`dash-pnl-chart__dot${
                          isActive ? ' dash-pnl-chart__dot--active' : ''
                        }`}
                      />
                    )}
                  </g>
                )
              })}
            </g>
          </svg>

          {activePoint && (
            <div
              id={tooltipId}
              role="tooltip"
              data-pnl-tooltip="true"
              data-tooltip-date={activePoint.date}
              className={`dash-pnl-tooltip ${tooltipAlignClass}`}
              style={{ left: `${tooltipLeftPct}%` }}
            >
              <div className="dash-pnl-tooltip__header">
                <span className="dash-pnl-tooltip__date">{activePoint.fullDateLabel}</span>
                <span className="dash-pnl-tooltip__trades">
                  {getTradeCountLabel(activePoint.tradeCount)}
                </span>
              </div>
              <dl className="dash-pnl-tooltip__rows">
                <div className="dash-pnl-tooltip__row">
                  <dt>Daily P&amp;L</dt>
                  <dd
                    data-tooltip-daily-pnl="true"
                    className={`dash-pnl-tooltip__value ${getValueToneClass(activePoint.dailySign)}`}
                  >
                    {activePoint.formattedDailyPnl}
                  </dd>
                </div>
                <div className="dash-pnl-tooltip__row">
                  <dt>Cumulative P&amp;L</dt>
                  <dd
                    data-tooltip-cumulative-pnl="true"
                    className={`dash-pnl-tooltip__value ${getValueToneClass(
                      activePoint.cumulativeSign,
                    )}`}
                  >
                    {activePoint.formattedCumulativePnl}
                  </dd>
                </div>
                <div className="dash-pnl-tooltip__row">
                  <dt>Equity</dt>
                  <dd data-tooltip-equity="true" className="dash-pnl-tooltip__value">
                    {activePoint.formattedEquity}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
