export type MarginMode = 'cross' | 'isolated'

export type AmountMode = 'base' | 'quote'

export type MarginTier = {
  lowerBound: number
  maxLeverage: number
  maintenanceMarginRate: number
  maintenanceDeduction: number
}

export type Market = {
  coin: string
  szDecimals: number
  maxLeverage: number
  marginTableId: number
  marginTiers: MarginTier[]
  markPx: number
  midPx: number
  oraclePx: number
  prevDayPx: number
  dayChangePct: number
  dayNtlVlm: number
  dayBaseVlm: number
  openInterest: number
  funding: number
}

export type BookLevel = {
  px: number
  sz: number
  orders: number
}

export type OrderBookSnapshot = {
  coin: string
  time: number
  bids: BookLevel[]
  asks: BookLevel[]
  spread: number
  spreadPct: number
}

export type Candle = {
  t: number
  T: number
  s: string
  i: string
  o: number
  h: number
  l: number
  c: number
  v: number
  n: number
}

export type RecentTrade = {
  coin: string
  side: 'B' | 'A'
  px: number
  sz: number
  time: number
  hash: string
  tid: number
}

export type FillRecord = {
  id: string
  walletAddress: string
  coin: string
  side: 'buy' | 'sell'
  marginMode: MarginMode
  eventType: 'trade' | 'liquidation'
  size: number
  price: number
  notional: number
  leverage: number
  realizedPnl: number
  fee: number
  createdAt: number
}

export type PositionSummary = {
  coin: string
  marginMode: MarginMode
  side: 'Long' | 'Short'
  size: number
  entryPrice: number
  markPrice: number
  notional: number
  leverage: number
  marginUsed: number
  maintenanceMargin: number
  liquidationPrice: number | null
  unrealizedPnl: number
  roePct: number
}

export type WalletSummary = {
  address: string
  cashBalance: number
  availableBalance: number
  usedMargin: number
  crossMarginUsed: number
  isolatedMarginUsed: number
  openPnl: number
  crossOpenPnl: number
  accountValue: number
  exposure: number
  volume14d: number
  totalFeesPaid: number
  positions: PositionSummary[]
  fills: FillRecord[]
  equityHistory: Array<{
    time: number
    equity: number
  }>
}
