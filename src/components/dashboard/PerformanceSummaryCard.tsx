import React, { useId } from 'react'
import type { ResourceState } from '../../services/dashboardOrchestrator.ts'
import type { DashboardSummaryResponse } from '../../types/dashboard.ts'
import {
  formatCurrencyDecimal,
  formatPercentDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
  type DecimalSign,
} from '../../utils/dashboardFormat.ts'
import { formatCurrencyBalance } from '../../utils/pnlCurveLayout.ts'

export interface PerformanceSummaryCardProps {
  summary: ResourceState<DashboardSummaryResponse>
  currency: string | null
  selectedAccountId?: string | null
  awaitingCustomDates: boolean
}

type PerfCardStatus = 'loading' | 'ready' | 'error' | 'idle'
type PerfValueTone = 'default' | 'positive' | 'negative' | 'neutral' | 'muted'

interface PerfMetricRow {
  id: string
  label: string
  value: string
  tone: PerfValueTone
  ariaLabel?: string
}

function formatSignedPercentDecimal(value: string | null | undefined): string {
  const formatted = formatPercentDecimal(value, 2)
  if (formatted === KPI_UNAVAILABLE) {
    return KPI_UNAVAILABLE
  }
  const sign = getDecimalSign(value)
  if (sign === 'positive') {
    return `+${formatted}`
  }
  return formatted
}

function getSignTone(sign: DecimalSign): PerfValueTone {
  switch (sign) {
    case 'positive':
      return 'positive'
    case 'negative':
      return 'negative'
    case 'zero':
      return 'neutral'
    default:
      return 'muted'
  }
}

function getDrawdownTone(sign: DecimalSign): PerfValueTone {
  if (sign === 'none') {
    return 'muted'
  }
  if (sign === 'zero') {
    return 'neutral'
  }
  return 'negative'
}

function getToneClass(tone: PerfValueTone): string {
  return tone === 'default' || tone === 'neutral' ? '' : `dash-perf-row__value--${tone}`
}

function resolveCardStatus(
  summary: ResourceState<DashboardSummaryResponse>,
  selectedAccountId: string | null | undefined,
): { status: PerfCardStatus; data: DashboardSummaryResponse | null } {
  if (summary.status === 'loading') {
    return { status: 'loading', data: null }
  }

  if (summary.status === 'success' && summary.data) {
    if (selectedAccountId && summary.data.accountId !== selectedAccountId) {
      return { status: 'loading', data: null }
    }
    return { status: 'ready', data: summary.data }
  }

  if (summary.status === 'error') {
    return { status: 'error', data: null }
  }

  return { status: 'idle', data: null }
}

const EmptyIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="4" y="4" width="16" height="16" rx="2.5" />
    <path d="M8 9h8M8 13h8M8 17h5" />
  </svg>
)

export const PerformanceSummaryCard: React.FC<PerformanceSummaryCardProps> = ({
  summary,
  currency,
  selectedAccountId,
  awaitingCustomDates,
}) => {
  const titleId = useId()
  const { status, data } = resolveCardStatus(summary, selectedAccountId)
  const resolvedCurrency = currency ?? data?.currency ?? null
  const isLoading = status === 'loading'

  const hasPartialMetrics =
    data !== null &&
    (data.performance.expectancy === null ||
      data.performance.returnPercent === null ||
      data.performance.maxDrawdownPercent === null)

  const badgeLabel =
    status === 'ready' && data
      ? data.totalClosedTrades === 0
        ? 'No closed trades'
        : hasPartialMetrics
          ? 'Partial metrics'
          : null
      : null

  const primaryRows: PerfMetricRow[] = data
    ? [
        {
          id: 'starting-balance',
          label: 'Starting Balance',
          value: formatCurrencyBalance(data.performance.startingBalance, resolvedCurrency),
          tone:
            getDecimalSign(data.performance.startingBalance) === 'negative'
              ? 'negative'
              : 'neutral',
        },
        {
          id: 'ending-balance',
          label: 'Ending Balance',
          value: formatCurrencyBalance(data.performance.endingBalance, resolvedCurrency),
          tone:
            getDecimalSign(data.performance.endingBalance) === 'negative'
              ? 'negative'
              : 'neutral',
        },
        {
          id: 'return-percent',
          label: 'Return',
          value: formatSignedPercentDecimal(data.performance.returnPercent),
          tone: getSignTone(getDecimalSign(data.performance.returnPercent)),
          ariaLabel: data.performance.returnPercent === null ? 'Unavailable' : undefined,
        },
        {
          id: 'expectancy',
          label: 'Expectancy',
          value: formatCurrencyDecimal(data.performance.expectancy, resolvedCurrency),
          tone: getSignTone(getDecimalSign(data.performance.expectancy)),
          ariaLabel: data.performance.expectancy === null ? 'Unavailable' : undefined,
        },
        {
          id: 'max-drawdown-amount',
          label: 'Max Drawdown',
          value: formatCurrencyBalance(data.performance.maxDrawdownAmount, resolvedCurrency),
          tone: getDrawdownTone(getDecimalSign(data.performance.maxDrawdownAmount)),
        },
        {
          id: 'max-drawdown-percent',
          label: 'Max Drawdown %',
          value: formatPercentDecimal(data.performance.maxDrawdownPercent, 2),
          tone: getDrawdownTone(getDecimalSign(data.performance.maxDrawdownPercent)),
          ariaLabel: data.performance.maxDrawdownPercent === null ? 'Unavailable' : undefined,
        },
      ]
    : []

  const secondaryRows: PerfMetricRow[] = data
    ? [
        {
          id: 'gross-pnl',
          label: 'Gross P&L',
          value: formatCurrencyDecimal(data.grossPnl, resolvedCurrency),
          tone: getSignTone(getDecimalSign(data.grossPnl)),
        },
        {
          id: 'total-fees',
          label: 'Total Fees',
          value: formatCurrencyBalance(data.totalFees, resolvedCurrency),
          tone: getDecimalSign(data.totalFees) === 'negative' ? 'negative' : 'neutral',
        },
      ]
    : []

  return (
    <section
      className={`dash-perf-card${isLoading ? ' dash-perf-card--loading' : ''}`}
      data-perf-status={status}
      aria-labelledby={titleId}
      aria-busy={isLoading}
    >
      <div className="dash-perf-card__header">
        <h2 id={titleId} className="dash-perf-card__title">
          Performance Summary
        </h2>
        {badgeLabel && (
          <span
            className={`dash-perf-card__badge${
              data?.totalClosedTrades === 0 ? ' dash-perf-card__badge--gold' : ''
            }`}
          >
            {badgeLabel}
          </span>
        )}
      </div>

      {isLoading && (
        <div className="dash-perf-card__skeleton" role="status" aria-live="polite">
          <span className="dash-kpi-card__sr-only">Loading performance summary</span>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="dash-perf-card__skeleton-row" aria-hidden="true">
              <div className="dash-perf-card__skeleton-label" />
              <div className="dash-perf-card__skeleton-value" />
            </div>
          ))}
        </div>
      )}

      {status === 'error' && (
        <div className="dash-perf-card__state dash-perf-card__state--error" role="status">
          <div className="dash-perf-card__state-icon">{EmptyIcon}</div>
          <p className="dash-perf-card__state-title">Performance summary unavailable</p>
          <p className="dash-perf-card__state-message">
            {summary.error ?? 'Unable to display performance summary right now.'}
          </p>
        </div>
      )}

      {status === 'idle' && (
        <div className="dash-perf-card__state" role="status" aria-live="polite">
          <div className="dash-perf-card__state-icon">{EmptyIcon}</div>
          <p className="dash-perf-card__state-title">
            {awaitingCustomDates ? 'Select custom dates' : 'Waiting for data'}
          </p>
          <p className="dash-perf-card__state-message">
            {awaitingCustomDates
              ? 'Choose both a start date and an end date to load performance metrics.'
              : 'Account balance and risk metrics will appear once summary data loads.'}
          </p>
        </div>
      )}

      {status === 'ready' && data && (
        <div className="dash-perf-card__body">
          <dl className="dash-perf-list">
            {primaryRows.map((row) => (
              <div key={row.id} className="dash-perf-row" data-perf-row={row.id}>
                <dt className="dash-perf-row__label">{row.label}</dt>
                <dd
                  data-perf-value={row.id}
                  aria-label={row.ariaLabel}
                  className={`dash-perf-row__value ${getToneClass(row.tone)}`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>

          <dl className="dash-perf-list dash-perf-list--secondary" aria-label="Pre-fee totals">
            {secondaryRows.map((row) => (
              <div key={row.id} className="dash-perf-row dash-perf-row--compact" data-perf-row={row.id}>
                <dt className="dash-perf-row__label">{row.label}</dt>
                <dd
                  data-perf-value={row.id}
                  aria-label={row.ariaLabel}
                  className={`dash-perf-row__value ${getToneClass(row.tone)}`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  )
}
