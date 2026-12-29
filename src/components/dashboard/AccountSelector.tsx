import React, { useId } from 'react'
import type { ResourceStatus } from '../../services/dashboardOrchestrator.ts'
import type { TradingAccount } from '../../types/dashboard.ts'

export interface AccountSelectorProps {
  accounts: readonly TradingAccount[]
  selectedAccountId: string | null
  status: ResourceStatus
  onSelectAccount: (accountId: string) => void
}

function formatAccountOptionLabel(account: TradingAccount): string {
  const details: string[] = []
  if (account.broker) {
    details.push(account.broker)
  }
  details.push(account.accountType)
  details.push(account.currency)
  const suffix = account.archived ? ' · Archived' : ''
  return `${account.name} (${details.join(' · ')})${suffix}`
}

function getSelectedAccountLabel(
  accounts: readonly TradingAccount[],
  selectedAccount: TradingAccount | null,
  status: ResourceStatus,
): string {
  if (status === 'loading') {
    return 'Loading accounts...'
  }
  if (status === 'error') {
    return 'Accounts unavailable'
  }
  if (status === 'success' && accounts.length === 0) {
    return 'No accounts found'
  }
  if (selectedAccount) {
    return formatAccountOptionLabel(selectedAccount)
  }
  if (accounts.length > 0) {
    return formatAccountOptionLabel(accounts[0])
  }
  return ''
}

export const AccountSelector: React.FC<AccountSelectorProps> = ({
  accounts,
  selectedAccountId,
  status,
  onSelectAccount,
}) => {
  const selectId = useId()
  const isDisabled = status === 'loading' || accounts.length === 0
  const selectedAccount = selectedAccountId
    ? accounts.find((account) => account.id === selectedAccountId) ?? null
    : null
  const selectedLabel = getSelectedAccountLabel(accounts, selectedAccount, status)

  return (
    <div className="dash-control dash-control--account">
      <div className="dash-control__label-row">
        <label htmlFor={selectId} className="dash-control__label">
          Trading Account
        </label>
        {selectedAccount?.archived && (
          <span className="dash-badge dash-badge--archived">Archived</span>
        )}
      </div>

      <div className="dash-select-wrap">
        <span className="dash-select__sizer" aria-hidden="true">
          {selectedLabel || '\u00A0'}
        </span>
        <select
          id={selectId}
          className="dash-select"
          value={selectedAccountId ?? ''}
          title={selectedLabel || undefined}
          disabled={isDisabled}
          onChange={(event) => {
            if (event.target.value) {
              onSelectAccount(event.target.value)
            }
          }}
        >
          {status === 'loading' && <option value="">Loading accounts...</option>}
          {status === 'error' && <option value="">Accounts unavailable</option>}
          {status === 'success' && accounts.length === 0 && (
            <option value="">No accounts found</option>
          )}
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {formatAccountOptionLabel(account)}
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
  )
}
