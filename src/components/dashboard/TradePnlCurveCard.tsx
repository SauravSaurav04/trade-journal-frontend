import React, { useId, useMemo, useState } from 'react'
import type { ResourceState } from '../../services/dashboardOrchestrator.ts'
import type { TradePnlCurveResponse } from '../../types/dashboard.ts'
import type { DecimalSign } from '../../utils/dashboardFormat.ts'
import {
  buildTradePnlCurveGeometry,
  CHART_PADDING,
  CHART_PLOT_HEIGHT,
  CHART_VIEWBOX_HEIGHT,
  CHART_VIEWBOX_WIDTH,
} from '../../utils/pnlCurveLayout.ts'

export interface TradePnlCurveCardProps {
  tradePnlCurve: ResourceState<TradePnlCurveResponse>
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

function resolveCurveStatus(
  tradePnlCurve: ResourceState<TradePnlCurveResponse>,
  selectedAccountId: string | null | undefined,
): { status: CurveCardStatus; data: TradePnlCurveResponse | null } {
  if (tradePnlCurve.status === 'loading') {
    return { status: 'loading', data: null }
  }

  if (tradePnlCurve.status === 'success' && tradePnlCurve.data) {
    if (selectedAccountId && tradePnlCurve.data.accountId !== selectedAccountId) {
      return { status: 'loading', data: null }
    }
    if (tradePnlCurve.data.trades.length === 0) {
      return { status: 'empty', data: tradePnlCurve.data }
    }
    return { status: 'ready', data: tradePnlCurve.data }
  }

  if (tradePnlCurve.status === 'error') {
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

export const TradePnlCurveCard: React.FC<TradePnlCurveCardProps> = ({
  tradePnlCurve,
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

  const { status, data } = resolveCurveStatus(tradePnlCurve, selectedAccountId)
  const resolvedCurrency = currency ?? data?.currency ?? null

  const geometry = useMemo(() => {
    if (status !== 'ready' || !data) {
      return null
    }
    return buildTradePnlCurveGeometry(data.trades, resolvedCurrency)
  }, [status, data, resolvedCurrency])

  const effectiveStatus: CurveCardStatus =
    status === 'ready' && geometry === null ? 'error' : status

  const activePoint =
    geometry && activeIndex !== null && activeIndex >= 0 && activeIndex < geometry.points.length
      ? geometry.points[activeIndex]
      : null

  const isLoading = effectiveStatus === 'loading'
  const showPermanentDots = geometry ? geometry.points.length <= 24 : false
  const plotBottom = CHART_PADDING.top + CHART_PLOT_HEIGHT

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
      data-trade-pnl-status={effectiveStatus}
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
              {geometry.points.length === 1
                ? '1 closed trade'
                : `${geometry.points.length} closed trades`}
            </span>
          )}
        </div>
        {headerAction}
      </div>

      {isLoading && (
        <div className="dash-pnl-card__skeleton" role="status" aria-live="polite">
          <span className="dash-kpi-card__sr-only">Loading trade P&amp;L curve</span>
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
          <p className="dash-pnl-card__state-title">No closed trades in this period</p>
          <p className="dash-pnl-card__state-message">
            Cumulative closed trade P&amp;L points will appear sequentially once trades close.
          </p>
        </div>
      )}

      {effectiveStatus === 'error' && (
        <div className="dash-pnl-card__state dash-pnl-card__state--error" role="status">
          <div className="dash-pnl-card__state-icon">{EmptyChartIcon}</div>
          <p className="dash-pnl-card__state-title">P&amp;L curve unavailable</p>
          <p className="dash-pnl-card__state-message">
            {tradePnlCurve.error ?? 'Unable to display trade P&L data right now.'}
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
              ? 'Choose both a start date and an end date to load your trade P&L curve.'
              : 'Cumulative trade P&L results will appear once data loads.'}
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
            aria-label={`Cumulative trade P&L curve showing ${geometry.points.length} closed ${
              geometry.points.length === 1 ? 'trade' : 'trades'
            }`}
            data-trade-pnl-chart="svg"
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

            {/* X-axis sequential trade numbers (#1, #2, #3, ...) */}
            <g className="dash-pnl-chart__x-axis" aria-hidden="true">
              {geometry.xLabels.map((tick) => (
                <text
                  key={`${tick.tradeNumber}-${tick.index}`}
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

            {/* Area fill & gold P&L line (multi-point only) */}
            {geometry.hasArea && geometry.areaPath && (
              <path
                d={geometry.areaPath}
                fill={`url(#${gradientId})`}
                className="dash-pnl-chart__area"
                data-trade-pnl-area="true"
              />
            )}
            {!geometry.isSinglePoint && geometry.linePath && (
              <path
                d={geometry.linePath}
                className="dash-pnl-chart__line"
                data-trade-pnl-line="true"
              />
            )}

            {/* Single-trade guide linking the point to the Y-axis baseline */}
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

            {/* Interactive trade points */}
            <g className="dash-pnl-chart__points">
              {geometry.points.map((point) => {
                const isActive = activeIndex === point.index
                const isVisibleDot = showPermanentDots || geometry.isSinglePoint || isActive
                const closedPart =
                  point.closedAt !== null ? `, closed ${point.closingDateLabel}` : ''
                const ariaDescription = `Trade ${point.tradeLabel} ${point.instrument}: Cumulative P&L ${point.formattedCumulativePnl}, Net P&L ${point.formattedNetPnl}${closedPart}`

                return (
                  <g
                    key={point.id}
                    className="dash-pnl-chart__point-group"
                    role="button"
                    tabIndex={0}
                    aria-label={ariaDescription}
                    aria-describedby={isActive ? tooltipId : undefined}
                    data-trade-pnl-point={point.tradeLabel}
                    data-trade-id={point.id}
                    data-trade-instrument={point.instrument}
                    data-trade-net-pnl={point.formattedNetPnl}
                    data-trade-cumulative-pnl={point.formattedCumulativePnl}
                    onMouseEnter={() => setActiveIndex(point.index)}
                    onPointerEnter={() => setActiveIndex(point.index)}
                    onFocus={() => setActiveIndex(point.index)}
                    onBlur={() => setActiveIndex((prev) => (prev === point.index ? null : prev))}
                    onClick={() =>
                      setActiveIndex((prev) => (prev === point.index ? null : point.index))
                    }
                  >
                    <title>{ariaDescription}</title>
                    <circle cx={point.x} cy={point.y} r={18} fill="transparent" />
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
                        r={geometry.isSinglePoint || isActive ? 5 : 4}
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
              data-trade-pnl-tooltip="true"
              data-tooltip-trade-number={activePoint.tradeLabel}
              className={`dash-pnl-tooltip ${tooltipAlignClass}`}
              style={{ left: `${tooltipLeftPct}%` }}
            >
              <div className="dash-pnl-tooltip__header">
                <span className="dash-pnl-tooltip__date">Trade {activePoint.tradeLabel}</span>
                <span className="dash-pnl-tooltip__trades">{activePoint.instrument}</span>
              </div>
              <dl className="dash-pnl-tooltip__rows">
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
                  <dt>Net P&amp;L</dt>
                  <dd
                    data-tooltip-trade-pnl="true"
                    className={`dash-pnl-tooltip__value ${getValueToneClass(activePoint.pnlSign)}`}
                  >
                    {activePoint.formattedNetPnl}
                  </dd>
                </div>
                <div className="dash-pnl-tooltip__row">
                  <dt>Instrument</dt>
                  <dd data-tooltip-trade-instrument="true" className="dash-pnl-tooltip__value">
                    {activePoint.instrument}
                  </dd>
                </div>
                <div className="dash-pnl-tooltip__row">
                  <dt>Closed</dt>
                  <dd data-tooltip-trade-closed-at="true" className="dash-pnl-tooltip__value">
                    {activePoint.closingDateLabel}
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
