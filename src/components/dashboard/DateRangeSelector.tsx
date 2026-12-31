import React, { useId, useState } from 'react'
import {
  DASHBOARD_DATE_RANGE_OPTIONS,
  type AppliedCustomDateRange,
} from '../../services/dashboardOrchestrator.ts'
import type { DashboardDateRange } from '../../types/dashboard.ts'

export interface DateRangeSelectorProps {
  dateRange: DashboardDateRange
  timezone: string
  appliedCustomRange: AppliedCustomDateRange | null
  customDateError: string | null
  disabled?: boolean
  onDateRangeChange: (dateRange: DashboardDateRange) => void
  onApplyCustomRange: (fromDate: string, toDate: string) => boolean
}

export const DateRangeSelector: React.FC<DateRangeSelectorProps> = ({
  dateRange,
  timezone,
  appliedCustomRange,
  customDateError,
  disabled = false,
  onDateRangeChange,
  onApplyCustomRange,
}) => {
  const selectId = useId()
  const fromId = useId()
  const toId = useId()
  const errorId = useId()

  const [draftFrom, setDraftFrom] = useState(appliedCustomRange?.fromDate ?? '')
  const [draftTo, setDraftTo] = useState(appliedCustomRange?.toDate ?? '')

  const handleRangeChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextRange = event.target.value as DashboardDateRange
    if (nextRange === 'CUSTOM' && appliedCustomRange) {
      setDraftFrom(appliedCustomRange.fromDate)
      setDraftTo(appliedCustomRange.toDate)
    }
    onDateRangeChange(nextRange)
  }

  const handleCustomSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onApplyCustomRange(draftFrom, draftTo)
  }

  const selectedOptionLabel =
    DASHBOARD_DATE_RANGE_OPTIONS.find((option) => option.value === dateRange)?.label ?? ''

  return (
    <div className="dash-date-control">
      <div className="dash-control dash-control--date">
        <div className="dash-control__label-row">
          <label htmlFor={selectId} className="dash-control__label">
            Date Range
          </label>
          <span className="dash-badge dash-badge--tz" title="Dashboard reporting timezone">
            {timezone}
          </span>
        </div>

        <div className="dash-select-wrap">
          <span className="dash-select__sizer" aria-hidden="true">
            {selectedOptionLabel}
          </span>
          <select
            id={selectId}
            className="dash-select"
            value={dateRange}
            disabled={disabled}
            onChange={handleRangeChange}
          >
            {DASHBOARD_DATE_RANGE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span className="dash-select__chevron" aria-hidden="true">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
              <path d="M5.5 7.5L10 12l4.5-4.5" />
            </svg>
          </span>
        </div>
      </div>

      {dateRange === 'CUSTOM' && (
        <form
          className="dash-custom-range"
          onSubmit={handleCustomSubmit}
          noValidate
          aria-describedby={customDateError ? errorId : undefined}
        >
          <div className="dash-custom-range__field">
            <label htmlFor={fromId} className="dash-custom-range__label">
              From
            </label>
            <input
              id={fromId}
              type="date"
              className="dash-date-input"
              value={draftFrom}
              disabled={disabled}
              aria-invalid={customDateError ? true : undefined}
              onChange={(event) => setDraftFrom(event.target.value)}
            />
          </div>

          <div className="dash-custom-range__field">
            <label htmlFor={toId} className="dash-custom-range__label">
              To
            </label>
            <input
              id={toId}
              type="date"
              className="dash-date-input"
              value={draftTo}
              disabled={disabled}
              aria-invalid={customDateError ? true : undefined}
              onChange={(event) => setDraftTo(event.target.value)}
            />
          </div>

          <button type="submit" className="dash-btn dash-btn--gold" disabled={disabled}>
            Apply
          </button>

          {customDateError && (
            <p id={errorId} className="dash-custom-range__error" role="alert">
              {customDateError}
            </p>
          )}
        </form>
      )}
    </div>
  )
}
