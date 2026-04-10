export type MarginMode = 'cross' | 'isolated'

export type AmountMode = 'base' | 'quote'

export type Market = {
  coin: string
  szDecimals: number
  maxLeverage: number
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
  positions: Array<{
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
  }>
  fills: Array<{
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
  }>
  equityHistory: Array<{
    time: number
    equity: number
  }>
}
