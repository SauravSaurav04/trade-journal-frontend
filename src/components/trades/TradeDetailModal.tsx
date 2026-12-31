import React, { useEffect, useState } from 'react'
import { tradesApi } from '../../services/tradesApi.ts'
import type { TradeDetailResponse } from '../../types/trades.ts'
import {
  formatCurrencyDecimal,
  formatRatioDecimal,
  getDecimalSign,
  KPI_UNAVAILABLE,
} from '../../utils/dashboardFormat.ts'
import { formatCurrencyBalance } from '../../utils/pnlCurveLayout.ts'
import { formatAvgRiskReward, formatTradePrice } from '../../utils/tradesFormat.ts'
import { TradeModalShell } from './TradeModalShell.tsx'

export interface TradeDetailModalProps {
  tradeId: string
  timezone: string
  onClose: () => void
  onRequestEdit?: (tradeId: string) => void
  /** Optional preloaded state for deterministic SSR testing. */
  initialDetail?: TradeDetailResponse | null
  initialError?: string | null
}

function formatDateTime(iso: string | null | undefined, timezone: string): string {
  if (!iso) {
    return KPI_UNAVAILABLE
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return KPI_UNAVAILABLE
  }
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timezone || 'UTC',
      timeZoneName: 'short',
    }).format(date)
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
      timeZoneName: 'short',
    }).format(date)
  }
}

function getToneClass(value: string | null): string {
  const sign = getDecimalSign(value)
  if (sign === 'positive') return 'trades-detail__value--positive'
  if (sign === 'negative') return 'trades-detail__value--negative'
  if (sign === 'zero') return 'trades-detail__value--neutral'
  return 'trades-detail__value--muted'
}

export const TradeDetailContent: React.FC<{
  trade: TradeDetailResponse
  timezone: string
}> = ({ trade, timezone }) => {
  const avgRr = formatAvgRiskReward(trade.rMultiple, trade.status)
  const swapSign = getDecimalSign(trade.swapFee)

  return (
    <div className="trades-detail">
      {trade.accountArchived && (
        <div className="dash-banner dash-banner--info" role="status">
          This trading account is archived and read-only. Historical trade details can be viewed,
          but editing is disabled.
        </div>
      )}

      <section className="trades-detail__section" aria-label="Trade overview">
        <h3 className="trades-detail__section-title">Overview</h3>
        <dl className="trades-detail__grid">
          <div className="trades-detail__item">
            <dt>Trade #</dt>
            <dd>#{trade.tradeNumber}</dd>
          </div>
          <div className="trades-detail__item">
            <dt>Instrument</dt>
            <dd className="trades-detail__value--strong">{trade.instrument}</dd>
          </div>
          <div className="trades-detail__item">
            <dt>Asset Class</dt>
            <dd>{trade.assetClass}</dd>
          </div>
          <div className="trades-detail__item">
            <dt>Side</dt>
            <dd>
              <span
                className={`dash-trade-badge trades-side-badge ${
                  trade.side === 'BUY' ? 'dash-trade-badge--buy' : 'dash-trade-badge--sell'
                }`}
              >
                {trade.side}
              </span>
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Status</dt>
            <dd>
              <span
                className={`dash-trade-badge ${
                  trade.status === 'OPEN' ? 'dash-trade-badge--open' : 'dash-trade-badge--closed'
                }`}
              >
                {trade.status}
              </span>
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Trading Account</dt>
            <dd>
              {trade.accountName} ({trade.currency})
              {trade.accountArchived && (
                <span className="dash-badge dash-badge--archived trades-detail__inline-badge">
                  Archived
                </span>
              )}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Strategy</dt>
            <dd className={trade.strategyName ? undefined : 'trades-detail__value--muted'}>
              {trade.strategyName?.trim() || KPI_UNAVAILABLE}
            </dd>
          </div>
        </dl>
      </section>

      <section className="trades-detail__section" aria-label="Execution and risk">
        <h3 className="trades-detail__section-title">Execution &amp; Risk</h3>
        <dl className="trades-detail__grid">
          <div className="trades-detail__item">
            <dt>Quantity</dt>
            <dd>{formatRatioDecimal(trade.quantity, 2)}</dd>
          </div>
          <div className="trades-detail__item">
            <dt>Entry Price</dt>
            <dd>{formatTradePrice(trade.entryPrice)}</dd>
          </div>
          <div className="trades-detail__item">
            <dt>Exit Price</dt>
            <dd className={trade.exitPrice ? undefined : 'trades-detail__value--muted'}>
              {formatTradePrice(trade.exitPrice)}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Stop Loss</dt>
            <dd className={trade.stopLoss ? undefined : 'trades-detail__value--muted'}>
              {formatTradePrice(trade.stopLoss)}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Take Profit</dt>
            <dd className={trade.takeProfit ? undefined : 'trades-detail__value--muted'}>
              {formatTradePrice(trade.takeProfit)}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Planned Risk</dt>
            <dd className={trade.plannedRisk ? undefined : 'trades-detail__value--muted'}>
              {formatCurrencyBalance(trade.plannedRisk, trade.currency)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="trades-detail__section" aria-label="Financial summary">
        <h3 className="trades-detail__section-title">Financial Summary</h3>
        <dl className="trades-detail__grid">
          <div className="trades-detail__item">
            <dt>Fees</dt>
            <dd>{formatCurrencyBalance(trade.fees, trade.currency)}</dd>
          </div>
          <div className="trades-detail__item">
            <dt>Swap Fee</dt>
            <dd>
              {formatCurrencyBalance(trade.swapFee, trade.currency)}
              {swapSign === 'negative' && (
                <span className="trades-detail__hint"> (credit)</span>
              )}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Gross P&amp;L</dt>
            <dd className={getToneClass(trade.grossPnl)}>
              {formatCurrencyDecimal(trade.grossPnl, trade.currency)}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Net P&amp;L</dt>
            <dd className={`trades-detail__value--strong ${getToneClass(trade.netPnl)}`}>
              {formatCurrencyDecimal(trade.netPnl, trade.currency)}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>R Multiple</dt>
            <dd className={getToneClass(trade.rMultiple)}>
              {trade.rMultiple !== null ? `${formatRatioDecimal(trade.rMultiple, 2)}R` : KPI_UNAVAILABLE}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Avg R:R</dt>
            <dd className={`trades-detail__value--strong trades-detail__value--${avgRr.tone}`}>
              {avgRr.display}
            </dd>
          </div>
        </dl>
      </section>

      <section className="trades-detail__section" aria-label="Timestamps">
        <h3 className="trades-detail__section-title">Timestamps</h3>
        <dl className="trades-detail__grid">
          <div className="trades-detail__item">
            <dt>Opened At</dt>
            <dd>{formatDateTime(trade.openedAt, timezone)}</dd>
          </div>
          <div className="trades-detail__item">
            <dt>Closed At</dt>
            <dd className={trade.closedAt ? undefined : 'trades-detail__value--muted'}>
              {formatDateTime(trade.closedAt, timezone)}
            </dd>
          </div>
          <div className="trades-detail__item">
            <dt>Created At</dt>
            <dd>{formatDateTime(trade.createdAt, timezone)}</dd>
          </div>
          <div className="trades-detail__item">
            <dt>Updated At</dt>
            <dd>{formatDateTime(trade.updatedAt, timezone)}</dd>
          </div>
        </dl>
      </section>

      <section className="trades-detail__section" aria-label="Trade notes">
        <h3 className="trades-detail__section-title">Notes</h3>
        <div className={`trades-detail__notes${trade.notes ? '' : ' trades-detail__value--muted'}`}>
          {trade.notes?.trim() || KPI_UNAVAILABLE}
        </div>
      </section>
    </div>
  )
}

export const TradeDetailModal: React.FC<TradeDetailModalProps> = ({
  tradeId,
  timezone,
  onClose,
  onRequestEdit,
  initialDetail,
  initialError,
}) => {
  const hasInitial = initialDetail !== undefined || initialError !== undefined
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    initialError ? 'error' : initialDetail ? 'ready' : 'loading',
  )
  const [trade, setTrade] = useState<TradeDetailResponse | null>(initialDetail ?? null)
  const [error, setError] = useState<string | null>(initialError ?? null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (hasInitial && reloadKey === 0) {
      return
    }
    const controller = new AbortController()
    void tradesApi.getTradeById(tradeId, { signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) {
        return
      }
      if (!result.ok) {
        if (result.code === 'ABORTED') {
          return
        }
        setError(result.message)
        setStatus('error')
        return
      }
      setTrade(result.data)
      setError(null)
      setStatus('ready')
    })
    return () => {
      controller.abort()
    }
  }, [tradeId, reloadKey, hasInitial])

  const handleRetry = () => {
    setStatus('loading')
    setError(null)
    setReloadKey((n) => n + 1)
  }

  const title = trade ? `Trade #${trade.tradeNumber} — ${trade.instrument}` : 'Trade Details'
  const subtitle = trade
    ? `${trade.accountName} · ${trade.currency} · ${trade.assetClass}`
    : 'Loading complete trade record...'

  return (
    <TradeModalShell
      title={title}
      subtitle={subtitle}
      headerBadges={
        trade ? (
          <>
            <span
              className={`dash-trade-badge trades-side-badge ${
                trade.side === 'BUY' ? 'dash-trade-badge--buy' : 'dash-trade-badge--sell'
              }`}
            >
              {trade.side}
            </span>
            <span
              className={`dash-trade-badge ${
                trade.status === 'OPEN' ? 'dash-trade-badge--open' : 'dash-trade-badge--closed'
              }`}
            >
              {trade.status}
            </span>
          </>
        ) : undefined
      }
      onClose={onClose}
      footer={
        <div className="trades-modal__footer-actions">
          <button type="button" className="dash-btn dash-btn--ghost" onClick={onClose}>
            Close
          </button>
          {trade && onRequestEdit && (
            <button
              type="button"
              className="dash-btn dash-btn--gold"
              disabled={trade.accountArchived}
              title={trade.accountArchived ? 'Archived accounts are read-only' : 'Edit this trade'}
              onClick={() => onRequestEdit(trade.id)}
            >
              Edit Trade
            </button>
          )}
        </div>
      }
    >
      {status === 'loading' && (
        <div className="trades-modal-state" role="status" aria-live="polite">
          <div className="dash-auth-loading__spinner" aria-hidden="true" />
          <p className="trades-modal-state__text">Loading trade details...</p>
        </div>
      )}

      {status === 'error' && (
        <div className="trades-modal-state trades-modal-state--error" role="alert">
          <p className="trades-modal-state__title">Unable to load trade details</p>
          <p className="trades-modal-state__text">
            {error ?? 'Something went wrong while fetching this trade.'}
          </p>
          <button type="button" className="dash-btn dash-btn--ghost" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      {status === 'ready' && trade && <TradeDetailContent trade={trade} timezone={timezone} />}
    </TradeModalShell>
  )
}
