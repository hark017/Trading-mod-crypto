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

export type PositionRecord = {
  walletAddress: string
  coin: string
  size: number
  entryPrice: number
  marginUsed: number
  updatedAt: number
}

export type FillRecord = {
  id: string
  walletAddress: string
  coin: string
  side: 'buy' | 'sell'
  size: number
  price: number
  notional: number
  leverage: number
  realizedPnl: number
  fee: number
  createdAt: number
}

export type WalletSummary = {
  address: string
  cashBalance: number
  availableBalance: number
  usedMargin: number
  openPnl: number
  accountValue: number
  exposure: number
  volume14d: number
  totalFeesPaid: number
  positions: Array<{
    coin: string
    side: 'Long' | 'Short'
    size: number
    entryPrice: number
    markPrice: number
    notional: number
    leverage: number
    marginUsed: number
    unrealizedPnl: number
    roePct: number
  }>
  fills: FillRecord[]
  equityHistory: Array<{
    time: number
    equity: number
  }>
}
