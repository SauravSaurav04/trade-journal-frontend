import React from 'react'

export type KpiCardTone = 'default' | 'positive' | 'negative' | 'neutral' | 'muted' | 'gold'
export type KpiCardStatus = 'loading' | 'ready' | 'idle' | 'error'

export interface KpiCardProps {
  id: string
  label: string
  value: string
  valueAriaLabel?: string
  subtitle?: string
  icon: React.ReactNode
  tone?: KpiCardTone
  status: KpiCardStatus
  statusText?: string
}

export const KpiCard: React.FC<KpiCardProps> = ({
  id,
  label,
  value,
  valueAriaLabel,
  subtitle,
  icon,
  tone = 'default',
  status,
  statusText,
}) => {
  const isLoading = status === 'loading'
  const cardClasses = [
    'dash-kpi-card',
    isLoading ? 'dash-kpi-card--loading' : '',
    !isLoading && tone !== 'default' ? `dash-kpi-card--${tone}` : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <article
      className={cardClasses}
      data-kpi={id}
      data-kpi-status={status}
      aria-label={label}
      aria-busy={isLoading}
    >
      <div className="dash-kpi-card__header">
        <span className="dash-kpi-card__label">{label}</span>
        <span className="dash-kpi-card__icon" aria-hidden="true">
          {icon}
        </span>
      </div>

      {isLoading ? (
        <div className="dash-kpi-card__skeleton" role="status" aria-live="polite">
          <span className="dash-kpi-card__sr-only">Loading {label}</span>
          <div className="dash-kpi-card__skeleton-value" aria-hidden="true" />
          <div className="dash-kpi-card__skeleton-sub" aria-hidden="true" />
        </div>
      ) : (
        <>
          <div className="dash-kpi-card__value-row">
            <span
              className="dash-kpi-card__value"
              data-kpi-value={id}
              aria-label={valueAriaLabel}
            >
              {value}
            </span>
          </div>

          {(subtitle || statusText) && (
            <p className="dash-kpi-card__subtitle" data-kpi-subtitle={id}>
              {status === 'ready' ? subtitle : statusText}
            </p>
          )}
        </>
      )}
    </article>
  )
}
