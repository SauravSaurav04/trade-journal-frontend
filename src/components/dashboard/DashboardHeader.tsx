import React, { useState } from 'react'
import type {
  AppliedCustomDateRange,
  ResourceStatus,
} from '../../services/dashboardOrchestrator.ts'
import type { UserResponse } from '../../types/auth.ts'
import type { DashboardDateRange, TradingAccount } from '../../types/dashboard.ts'
import { AccountSelector } from './AccountSelector.tsx'
import { DateRangeSelector } from './DateRangeSelector.tsx'

export interface DashboardHeaderProps {
  user: UserResponse | null
  accounts: readonly TradingAccount[]
  accountsStatus: ResourceStatus
  selectedAccountId: string | null
  dateRange: DashboardDateRange
  timezone: string
  appliedCustomRange: AppliedCustomDateRange | null
  customDateError: string | null
  onSelectAccount: (accountId: string) => void
  onDateRangeChange: (dateRange: DashboardDateRange) => void
  onApplyCustomRange: (fromDate: string, toDate: string) => boolean
  onOpenMobileMenu: () => void
}

function getWelcomeHeading(user: UserResponse | null): string {
  const firstName = user?.firstName?.trim()
  if (firstName) {
    return `Welcome back, ${firstName}`
  }
  return 'Welcome back'
}

function getUserDisplayName(user: UserResponse | null): string | null {
  if (!user) {
    return null
  }
  const fullName = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim()
  if (fullName) {
    return fullName
  }
  return user.email?.trim() || null
}

function getUserInitials(user: UserResponse | null): string {
  if (!user) {
    return 'SE'
  }
  const first = user.firstName?.trim().charAt(0) ?? ''
  const last = user.lastName?.trim().charAt(0) ?? ''
  const combined = `${first}${last}`.toUpperCase()
  if (combined) {
    return combined
  }
  const emailInitial = user.email?.trim().charAt(0).toUpperCase()
  return emailInitial || 'SE'
}

function formatCurrentDate(): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date())
  } catch {
    return ''
  }
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  user,
  accounts,
  accountsStatus,
  selectedAccountId,
  dateRange,
  timezone,
  appliedCustomRange,
  customDateError,
  onSelectAccount,
  onDateRangeChange,
  onApplyCustomRange,
  onOpenMobileMenu,
}) => {
  const [formattedCurrentDate] = useState(formatCurrentDate)

  const displayName = getUserDisplayName(user)
  const initials = getUserInitials(user)
  const controlsDisabled = accountsStatus !== 'success' || !selectedAccountId

  return (
    <header className="dash-header">
      <div className="dash-header__bar">
        <div className="dash-header__intro">
          <button
            type="button"
            className="dash-menu-toggle"
            aria-label="Open navigation menu"
            onClick={onOpenMobileMenu}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>

          <div className="dash-header__heading">
            <h1 className="dash-header__title">{getWelcomeHeading(user)}</h1>
            {formattedCurrentDate && (
              <p className="dash-header__date">{formattedCurrentDate}</p>
            )}
          </div>
        </div>

        <div className="dash-header__controls">
          <AccountSelector
            accounts={accounts}
            selectedAccountId={selectedAccountId}
            status={accountsStatus}
            onSelectAccount={onSelectAccount}
          />

          <DateRangeSelector
            dateRange={dateRange}
            timezone={timezone}
            appliedCustomRange={appliedCustomRange}
            customDateError={customDateError}
            disabled={controlsDisabled}
            onDateRangeChange={onDateRangeChange}
            onApplyCustomRange={onApplyCustomRange}
          />
        </div>

        <div className="dash-profile" aria-label="Authenticated user profile">
          <div className="dash-profile__meta">
            {displayName && <span className="dash-profile__name">{displayName}</span>}
            {user?.email && displayName !== user.email && (
              <span className="dash-profile__email">{user.email}</span>
            )}
          </div>
          <div className="dash-profile__avatar" aria-hidden="true">
            {initials}
          </div>
        </div>
      </div>
    </header>
  )
}
