import type {
  AssetClass,
  DashboardDateRange,
  ResolvedDashboardPeriod,
  TradeSide,
  TradeStatus,
} from './dashboard.ts'

export type TradeSortField =
  | 'TRADE_NUMBER'
  | 'INSTRUMENT'
  | 'TRADE_DATE'
  | 'SIDE'
  | 'QUANTITY'
  | 'FEES'
  | 'SWAP_FEE'
  | 'ENTRY_PRICE'
  | 'EXIT_PRICE'
  | 'PLANNED_RISK'
  | 'R_MULTIPLE'
  | 'NET_PNL'
  | 'STATUS'
  | 'ASSET_CLASS'
  | 'STRATEGY'
  | 'GROSS_PNL'
  | 'STOP_LOSS'
  | 'TAKE_PROFIT'

export type TradeSortDirection = 'ASC' | 'DESC'

export interface TradeListItem {
  id: string
  tradeNumber: number
  instrument: string
  assetClass: AssetClass
  side: TradeSide
  status: TradeStatus
  strategyId: string | null
  strategyName: string | null
  entryPrice: string | null
  exitPrice: string | null
  quantity: string
  stopLoss: string | null
  takeProfit: string | null
  fees: string | null
  swapFee: string | null
  plannedRisk: string | null
  grossPnl: string | null
  netPnl: string | null
  rMultiple: string | null
  openedAt: string | null
  closedAt: string | null
  tradeDate: string | null
}

export interface TradesPageResponse {
  accountId: string
  currency: string
  accountArchived: boolean
  period: ResolvedDashboardPeriod
  search: string | null
  sortBy: TradeSortField
  sortDir: TradeSortDirection
  page: number
  size: number
  totalElements: number
  totalPages: number
  trades: TradeListItem[]
}

export interface TradeDetailResponse {
  id: string
  accountId: string
  accountName: string
  accountArchived: boolean
  currency: string
  tradeNumber: number
  instrument: string
  assetClass: AssetClass
  side: TradeSide
  status: TradeStatus
  strategyId: string | null
  strategyName: string | null
  entryPrice: string | null
  exitPrice: string | null
  quantity: string
  stopLoss: string | null
  takeProfit: string | null
  fees: string | null
  swapFee: string | null
  plannedRisk: string | null
  grossPnl: string | null
  netPnl: string | null
  rMultiple: string | null
  openedAt: string | null
  closedAt: string | null
  tradeDate: string | null
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface TradesQueryParams {
  accountId: string
  dateRange?: DashboardDateRange
  timezone?: string
  fromDate?: string
  toDate?: string
  search?: string
  sortBy?: TradeSortField
  sortDir?: TradeSortDirection
  page?: number
  size?: number
}

export type TradesExportParams = Omit<TradesQueryParams, 'page' | 'size'>

/**
 * Creation payload matching backend POST /api/v1/trades (V4 schema contract).
 * Required: accountId, instrument, side, status, quantity (> 0).
 * userId is derived from the authenticated session, tradeNumber is generated server-side,
 * and assetClass is classified server-side.
 * Realized metrics (grossPnl, netPnl, rMultiple) are optional manual inputs — never auto-calculated.
 * For OPEN trades, all five closing fields must be omitted.
 */
export interface TradeCreateRequest {
  accountId: string
  strategyId?: string
  instrument: string
  side: TradeSide
  status: TradeStatus
  entryPrice?: string
  exitPrice?: string
  quantity: string
  stopLoss?: string
  takeProfit?: string
  fees?: string
  swapFee?: string
  plannedRisk?: string
  grossPnl?: string
  netPnl?: string
  rMultiple?: string
  openedAt?: string
  closedAt?: string
  notes?: string
}

/**
 * Partial-update payload matching backend PATCH /api/v1/trades/{tradeId}.
 * Only tradeNumber (and userId) remain immutable.
 * Omitted fields preserve their persisted values; explicit null clears nullable fields.
 */
export interface TradeUpdateRequest {
  accountId?: string
  strategyId?: string | null
  instrument?: string
  assetClass?: AssetClass
  side?: TradeSide
  status?: TradeStatus
  entryPrice?: string | null
  exitPrice?: string | null
  quantity?: string
  stopLoss?: string | null
  takeProfit?: string | null
  fees?: string | null
  swapFee?: string | null
  plannedRisk?: string | null
  grossPnl?: string | null
  netPnl?: string | null
  rMultiple?: string | null
  openedAt?: string | null
  closedAt?: string | null
  notes?: string | null
}
