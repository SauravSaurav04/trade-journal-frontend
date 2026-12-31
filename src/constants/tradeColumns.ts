import type { TradeSortField } from '../types/trades.ts'

export type TradeDataColumnKey =
  | 'tradeNumber'
  | 'instrument'
  | 'tradeDate'
  | 'side'
  | 'quantity'
  | 'fees'
  | 'swapFee'
  | 'entryPrice'
  | 'exitPrice'
  | 'plannedRisk'
  | 'rMultiple'
  | 'netPnl'
  | 'status'
  | 'assetClass'
  | 'strategyName'
  | 'grossPnl'
  | 'stopLoss'
  | 'takeProfit'

export interface TradeColumnDefinition {
  key: TradeDataColumnKey
  label: string
  menuLabel: string
  sortField: TradeSortField
  align: 'left' | 'center' | 'right'
  defaultVisible: boolean
  optional: boolean
}

/**
 * Exact 12 default columns matching 05 Trades.jpeg, followed by 6 optional columns.
 * The Actions column is fixed and intentionally excluded from this toggleable list.
 */
export const TRADE_COLUMN_DEFINITIONS: readonly TradeColumnDefinition[] = [
  { key: 'tradeNumber', label: '#', menuLabel: 'Trade #', sortField: 'TRADE_NUMBER', align: 'left', defaultVisible: true, optional: false },
  { key: 'instrument', label: 'INSTRUMENT', menuLabel: 'Instrument', sortField: 'INSTRUMENT', align: 'left', defaultVisible: true, optional: false },
  { key: 'tradeDate', label: 'DATE', menuLabel: 'Date', sortField: 'TRADE_DATE', align: 'left', defaultVisible: true, optional: false },
  { key: 'side', label: 'SIDE', menuLabel: 'Side', sortField: 'SIDE', align: 'center', defaultVisible: true, optional: false },
  { key: 'quantity', label: 'QTY', menuLabel: 'Quantity', sortField: 'QUANTITY', align: 'right', defaultVisible: true, optional: false },
  { key: 'fees', label: 'FEE', menuLabel: 'Fee', sortField: 'FEES', align: 'right', defaultVisible: true, optional: false },
  { key: 'swapFee', label: 'SWAP FEE', menuLabel: 'Swap Fee', sortField: 'SWAP_FEE', align: 'right', defaultVisible: true, optional: false },
  { key: 'entryPrice', label: 'ENTRY', menuLabel: 'Entry', sortField: 'ENTRY_PRICE', align: 'right', defaultVisible: true, optional: false },
  { key: 'exitPrice', label: 'EXIT', menuLabel: 'Exit', sortField: 'EXIT_PRICE', align: 'right', defaultVisible: true, optional: false },
  { key: 'plannedRisk', label: 'RISK', menuLabel: 'Risk', sortField: 'PLANNED_RISK', align: 'right', defaultVisible: true, optional: false },
  { key: 'rMultiple', label: 'AVG R:R', menuLabel: 'Avg R:R', sortField: 'R_MULTIPLE', align: 'right', defaultVisible: true, optional: false },
  { key: 'netPnl', label: 'NET P&L', menuLabel: 'Net P&L', sortField: 'NET_PNL', align: 'right', defaultVisible: true, optional: false },
  { key: 'status', label: 'STATUS', menuLabel: 'Status', sortField: 'STATUS', align: 'center', defaultVisible: false, optional: true },
  { key: 'assetClass', label: 'ASSET CLASS', menuLabel: 'Asset Class', sortField: 'ASSET_CLASS', align: 'left', defaultVisible: false, optional: true },
  { key: 'strategyName', label: 'STRATEGY', menuLabel: 'Strategy', sortField: 'STRATEGY', align: 'left', defaultVisible: false, optional: true },
  { key: 'grossPnl', label: 'GROSS P&L', menuLabel: 'Gross P&L', sortField: 'GROSS_PNL', align: 'right', defaultVisible: false, optional: true },
  { key: 'stopLoss', label: 'STOP LOSS', menuLabel: 'Stop Loss', sortField: 'STOP_LOSS', align: 'right', defaultVisible: false, optional: true },
  { key: 'takeProfit', label: 'TAKE PROFIT', menuLabel: 'Take Profit', sortField: 'TAKE_PROFIT', align: 'right', defaultVisible: false, optional: true },
] as const

export const DEFAULT_VISIBLE_TRADE_COLUMNS: readonly TradeDataColumnKey[] =
  TRADE_COLUMN_DEFINITIONS.filter((col) => col.defaultVisible).map((col) => col.key)

export function createDefaultVisibleColumns(): TradeDataColumnKey[] {
  return [...DEFAULT_VISIBLE_TRADE_COLUMNS]
}

/**
 * Toggles a data column while preserving canonical column order and guaranteeing
 * that at least one data column remains visible.
 */
export function toggleVisibleColumn(
  current: readonly TradeDataColumnKey[],
  key: TradeDataColumnKey,
): TradeDataColumnKey[] {
  const activeSet = new Set(current)
  if (activeSet.has(key)) {
    if (activeSet.size <= 1) {
      return [...current]
    }
    activeSet.delete(key)
  } else {
    activeSet.add(key)
  }
  return TRADE_COLUMN_DEFINITIONS.filter((col) => activeSet.has(col.key)).map((col) => col.key)
}

export function getVisibleColumnDefinitions(
  visibleKeys: readonly TradeDataColumnKey[],
): TradeColumnDefinition[] {
  const activeSet = new Set(visibleKeys)
  return TRADE_COLUMN_DEFINITIONS.filter((col) => activeSet.has(col.key))
}
