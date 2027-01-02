export type TradingAccountType =
  | 'LIVE'
  | 'PAPER'
  | 'FUNDED'
  | 'BACKTEST'

export interface TradingAccount {
  id: string
  name: string
  broker: string | null
  accountType: TradingAccountType
  currency: string
  initialBalance: string
  archived: boolean
  createdAt: string
  updatedAt: string
}

export interface TradingAccountListResponse {
  accounts: TradingAccount[]
}

export type DashboardDateRange =
  | 'TODAY'
  | 'THIS_WEEK'
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'LAST_90_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'THIS_YEAR'
  | 'ALL_TIME'
  | 'CUSTOM'

export interface DashboardQueryParams {
  accountId: string
  dateRange?: DashboardDateRange
  timezone?: string
  fromDate?: string
  toDate?: string
}

export interface ResolvedDashboardPeriod {
  dateRange: DashboardDateRange
  timezone: string
  from: string | null
  to: string | null
}

export interface PerformanceSummary {
  startingBalance: string
  endingBalance: string
  expectancy: string | null
  returnPercent: string | null
  maxDrawdownAmount: string
  maxDrawdownPercent: string | null
}

export interface DashboardSummaryResponse {
  accountId: string
  currency: string
  period: ResolvedDashboardPeriod
  netPnl: string
  grossPnl: string
  totalFees: string
  totalSwapFees: string
  winRate: string | null
  riskRewardRatio: string | null
  profitFactor: string | null
  profitFactorInfinite: boolean
  totalTrades: number
  totalClosedTrades: number
  openTradesCount: number
  performance: PerformanceSummary
}

export interface PnlCurvePoint {
  date: string
  tradeCount: number
  dailyNetPnl: string
  cumulativeNetPnl: string
  equity: string
}

export interface PnlCurveResponse {
  accountId: string
  currency: string
  period: ResolvedDashboardPeriod
  startingBalance: string
  endingBalance: string
  points: PnlCurvePoint[]
}

export interface TradePnlCurveItem {
  id: string
  instrument: string
  netPnl: string
  closedAt: string | null
}

export interface TradePnlCurveResponse {
  accountId: string
  currency: string
  period: ResolvedDashboardPeriod
  trades: TradePnlCurveItem[]
}

export interface TradeOutcomesResponse {
  accountId: string
  currency: string
  period: ResolvedDashboardPeriod
  totalClosedTrades: number
  wins: number
  losses: number
  breakEven: number
  winPercent: string | null
  lossPercent: string | null
  breakEvenPercent: string | null
  averageWin: string | null
  averageLoss: string | null
  grossProfit: string
  grossLoss: string
}

export type AssetClass =
  | 'STOCK'
  | 'OPTIONS'
  | 'FOREX'
  | 'CRYPTO'
  | 'FUTURES'
  | 'COMMODITY'
  | 'INDEX'
  | 'OTHER'

export type TradeSide = 'BUY' | 'SELL'

export type TradeStatus = 'OPEN' | 'CLOSED'

export interface RecentTradeItem {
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
  fees: string | null
  swapFee: string | null
  plannedRisk: string | null
  netPnl: string | null
  rMultiple: string | null
  openedAt: string | null
  closedAt: string | null
}

export interface RecentTradesResponse {
  accountId: string
  currency: string
  trades: RecentTradeItem[]
}
