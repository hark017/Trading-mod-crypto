import type { Candle, Market, OrderBookSnapshot, RecentTrade, WalletSummary } from './types.ts'

async function apiFetch<T>(path: string, init?: RequestInit) {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...init,
  })
  const payload = (await response.json()) as { error?: string } & T

  if (!response.ok) {
    throw new Error(payload.error ?? 'Request failed')
  }

  return payload
}

export async function getMarkets() {
  const payload = await apiFetch<{ markets: Market[] }>('/api/markets')
  return payload.markets
}

export async function getCandles(coin: string, interval: string, lookback = 180) {
  const payload = await apiFetch<{ candles: Candle[] }>(
    `/api/markets/${coin}/candles?interval=${interval}&lookback=${lookback}`,
  )
  return payload.candles
}

export async function getOrderBook(coin: string) {
  const payload = await apiFetch<{ orderBook: OrderBookSnapshot }>(`/api/markets/${coin}/order-book`)
  return payload.orderBook
}

export async function getRecentTrades(coin: string) {
  const payload = await apiFetch<{ trades: RecentTrade[] }>(`/api/markets/${coin}/recent-trades`)
  return payload.trades
}

export async function getWallet(address: string) {
  const payload = await apiFetch<{ wallet: WalletSummary }>(`/api/wallets/${address}`)
  return payload.wallet
}

export async function placeTrade(
  address: string,
  input: { coin: string; side: 'buy' | 'sell'; size: number; leverage: number },
) {
  const payload = await apiFetch<{ wallet: WalletSummary }>(`/api/wallets/${address}/trades`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return payload.wallet
}

export async function resetWallet(address: string) {
  const payload = await apiFetch<{ wallet: WalletSummary }>(`/api/wallets/${address}/reset`, {
    method: 'POST',
  })
  return payload.wallet
}
