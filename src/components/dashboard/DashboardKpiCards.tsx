import React from 'react'
import type { ResourceState } from '../../services/dashboardOrchestrator.ts'
import type { DashboardSummaryResponse } from '../../types/dashboard.ts'
import {
  formatCurrencyDecimal,
  formatPercentDecimal,
  formatProfitFactor,
  formatRatioDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { KpiCard, type KpiCardStatus, type KpiCardTone } from './KpiCard.tsx'

export interface DashboardKpiCardsProps {
  summary: ResourceState<DashboardSummaryResponse>
  currency: string | null
  selectedAccountId?: string | null
  awaitingCustomDates: boolean
}

function getTradeCountSubtitle(
  totalTrades: number,
  totalClosedTrades: number,
  openTradesCount: number,
): string {
  const tradeWord = totalTrades === 1 ? 'trade' : 'trades'
  return `${totalTrades} ${tradeWord} · ${totalClosedTrades} closed · ${openTradesCount} open`
}

function getNetPnlTone(sign: ReturnType<typeof getDecimalSign>): KpiCardTone {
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

function resolveCardStatus(
  summary: ResourceState<DashboardSummaryResponse>,
  selectedAccountId: string | null | undefined,
): { status: KpiCardStatus; data: DashboardSummaryResponse | null } {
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

function getNonReadyStatusText(status: KpiCardStatus, awaitingCustomDates: boolean): string {
  if (status === 'error') {
    return 'Unavailable'
  }
  if (awaitingCustomDates) {
    return 'Select custom dates'
  }
  return 'Waiting for data'
}

const NetPnlIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 3v18" />
    <path d="M16.5 7.5c0-1.66-2.01-3-4.5-3s-4.5 1.34-4.5 3 2.01 3 4.5 3 4.5 1.34 4.5 3-2.01 3-4.5 3-4.5-1.34-4.5-3" />
  </svg>
)

const WinRateIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="8.5" />
    <circle cx="12" cy="12" r="4.25" />
    <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
  </svg>
)

const RiskRewardIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 4v16" />
    <path d="M5 8h14" />
    <path d="M5 8l-2.5 5a3 3 0 0 0 5 0L5 8z" />
    <path d="M19 8l-2.5 5a3 3 0 0 0 5 0L19 8z" />
    <path d="M8.5 20h7" />
  </svg>
)

const ProfitFactorIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 17l5.5-5.5 3.8 3.8L20 8.5" />
    <path d="M15 8.5h5v5" />
  </svg>
)

export const DashboardKpiCards: React.FC<DashboardKpiCardsProps> = ({
  summary,
  currency,
  selectedAccountId,
  awaitingCustomDates,
}) => {
  const { status, data } = resolveCardStatus(summary, selectedAccountId)
  const nonReadyStatusText = getNonReadyStatusText(status, awaitingCustomDates)

  // 1. Net P&L (exact backend decimal string formatted in selected account currency)
  const netPnlValue = data ? formatCurrencyDecimal(data.netPnl, currency) : KPI_UNAVAILABLE
  const netPnlSign = data ? getDecimalSign(data.netPnl) : 'none'
  const netPnlTone: KpiCardTone = data ? getNetPnlTone(netPnlSign) : 'muted'
  const netPnlSubtitle = data
    ? getTradeCountSubtitle(data.totalTrades, data.totalClosedTrades, data.openTradesCount)
    : undefined

  // 2. Win Rate (exact backend percentage decimal string, null-safe)
  const winRateValue = data ? formatPercentDecimal(data.winRate, 2) : KPI_UNAVAILABLE
  const winRateUnavailable = !data || winRateValue === KPI_UNAVAILABLE
  const winRateSubtitle = data
    ? data.winRate === null
      ? data.totalClosedTrades === 0
        ? 'No closed trades'
        : 'Unavailable'
      : 'Closed trades'
    : undefined

  // 3. R:R Ratio (exact backend ratio decimal string, null-safe)
  const rrValue = data ? formatRatioDecimal(data.riskRewardRatio, 2) : KPI_UNAVAILABLE
  const rrUnavailable = !data || rrValue === KPI_UNAVAILABLE
  const rrSubtitle = data
    ? data.riskRewardRatio === null
      ? data.totalClosedTrades === 0
        ? 'No closed trades'
        : 'Needs wins & losses'
      : 'Avg win / avg loss'
    : undefined

  // 4. Profit Factor (respects profitFactorInfinite before nullable numeric value)
  const profitFactor = data
    ? formatProfitFactor(data.profitFactor, data.profitFactorInfinite)
    : { display: KPI_UNAVAILABLE, isInfinite: false, isUnavailable: true }

  const profitFactorTone: KpiCardTone = data
    ? profitFactor.isInfinite
      ? 'gold'
      : profitFactor.isUnavailable
        ? 'muted'
        : 'default'
    : 'muted'

  const profitFactorSubtitle = data
    ? profitFactor.isInfinite
      ? 'No losing trades'
      : profitFactor.isUnavailable
        ? data.totalClosedTrades === 0
          ? 'No closed trades'
          : 'Unavailable'
        : 'Gross profit / loss'
    : undefined

  const profitFactorAriaLabel =
    status === 'ready' && profitFactor.isInfinite
      ? 'Infinity'
      : status === 'ready' && profitFactor.isUnavailable
        ? 'Unavailable'
        : status !== 'ready'
          ? 'Unavailable'
          : undefined

  return (
    <section
      className="dash-kpi-grid"
      aria-label="Key performance indicators"
      aria-busy={status === 'loading'}
    >
      <KpiCard
        id="net-pnl"
        label="Net P&L"
        value={netPnlValue}
        valueAriaLabel={status !== 'ready' || netPnlValue === KPI_UNAVAILABLE ? 'Unavailable' : undefined}
        subtitle={netPnlSubtitle}
        icon={NetPnlIcon}
        tone={netPnlTone}
        status={status}
        statusText={nonReadyStatusText}
      />

      <KpiCard
        id="win-rate"
        label="Win Rate"
        value={winRateValue}
        valueAriaLabel={status !== 'ready' || winRateUnavailable ? 'Unavailable' : undefined}
        subtitle={winRateSubtitle}
        icon={WinRateIcon}
        tone={winRateUnavailable ? 'muted' : 'default'}
        status={status}
        statusText={nonReadyStatusText}
      />

      <KpiCard
        id="rr-ratio"
        label="R:R Ratio"
        value={rrValue}
        valueAriaLabel={status !== 'ready' || rrUnavailable ? 'Unavailable' : undefined}
        subtitle={rrSubtitle}
        icon={RiskRewardIcon}
        tone={rrUnavailable ? 'muted' : 'default'}
        status={status}
        statusText={nonReadyStatusText}
      />

      <KpiCard
        id="profit-factor"
        label="Profit Factor"
        value={profitFactor.display}
        valueAriaLabel={profitFactorAriaLabel}
        subtitle={profitFactorSubtitle}
        icon={ProfitFactorIcon}
        tone={profitFactorTone}
        status={status}
        statusText={nonReadyStatusText}
      />
    </section>
  )
}
