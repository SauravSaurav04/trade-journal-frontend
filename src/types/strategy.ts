export interface StrategyResponse {
  id: string
  name: string
  description: string | null
  archived: boolean
  createdAt: string
  updatedAt: string
}

export interface StrategyListResponse {
  strategies: StrategyResponse[]
}
