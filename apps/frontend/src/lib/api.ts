import type { AmountMode, Candle, MarginMode, Market, WalletSummary } from './types.ts'

const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')

async function apiFetch<T>(path: string, init?: RequestInit) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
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

export async function getWallet(address: string) {
  const payload = await apiFetch<{ wallet: WalletSummary }>(`/api/wallets/${address}`)
  return payload.wallet
}

export async function placeTrade(
  address: string,
  input: {
    coin: string
    side: 'buy' | 'sell'
    amount: number
    amountMode: AmountMode
    leverage: number
    marginMode: MarginMode
  },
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
