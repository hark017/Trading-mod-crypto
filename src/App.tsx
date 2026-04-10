import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { startTransition, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { TopNav } from './components/TopNav.tsx'
import { useHyperliquidStream } from './hooks/useHyperliquidStream.ts'
import { useWallet } from './hooks/useWallet.ts'
import { getCandles, getMarkets, getWallet, placeTrade, resetWallet } from './lib/api.ts'
import type { Candle, Market, WalletSummary } from './lib/types.ts'
import { PortfolioPage } from './pages/PortfolioPage.tsx'
import { TradePage } from './pages/TradePage.tsx'

const DEFAULT_COIN = 'BTC'
const DEFAULT_INTERVAL = '1h'
const COIN_KEY = 'paper-trader.selected-coin'

function App() {
  const [selectedCoin, setSelectedCoin] = useState(
    () => window.localStorage.getItem(COIN_KEY) ?? DEFAULT_COIN,
  )
  const [interval, setInterval] = useState(DEFAULT_INTERVAL)
  const [connectError, setConnectError] = useState<string | null>(null)
  const queryClient = useQueryClient()
  const wallet = useWallet()

  useEffect(() => {
    window.localStorage.setItem(COIN_KEY, selectedCoin)
  }, [selectedCoin])

  const marketsQuery = useQuery({
    queryKey: ['markets'],
    queryFn: getMarkets,
    refetchInterval: 30_000,
  })

  const candlesQuery = useQuery({
    queryKey: ['candles', selectedCoin, interval],
    queryFn: () => getCandles(selectedCoin, interval, 180),
    enabled: Boolean(selectedCoin),
  })

  const walletQuery = useQuery({
    queryKey: ['wallet', wallet.address],
    queryFn: () => getWallet(wallet.address!),
    enabled: Boolean(wallet.address),
    refetchInterval: 10_000,
  })

  const stream = useHyperliquidStream(selectedCoin, interval)

  const tradeMutation = useMutation({
    mutationFn: (input: {
      coin: string
      side: 'buy' | 'sell'
      amount: number
      amountMode: 'base' | 'quote'
      leverage: number
      marginMode: 'cross' | 'isolated'
    }) => placeTrade(wallet.address!, input),
    onSuccess: (result) => {
      queryClient.setQueryData(['wallet', wallet.address], result)
      queryClient.invalidateQueries({ queryKey: ['wallet', wallet.address] })
    },
  })

  const resetMutation = useMutation({
    mutationFn: () => resetWallet(wallet.address!),
    onSuccess: (updatedWallet) => {
      queryClient.setQueryData(['wallet', wallet.address], updatedWallet)
      queryClient.invalidateQueries({ queryKey: ['wallet', wallet.address] })
    },
  })

  const markets = marketsQuery.data ?? []
  const selectedMarket = enhanceSelectedMarket(
    markets.find((market) => market.coin === selectedCoin) ?? null,
    stream.activeContext,
  )
  const walletSummary = walletQuery.data ?? emptyWallet(wallet.address)
  const candles = mergeCandles(candlesQuery.data ?? [], stream.liveCandle)

  const handleConnect = async () => {
    try {
      setConnectError(null)
      await wallet.connectInjected()
    } catch (error) {
      setConnectError(error instanceof Error ? error.message : 'Unable to connect wallet')
    }
  }

  const handleDisconnect = async () => {
    await wallet.disconnectInjected()
    queryClient.removeQueries({ queryKey: ['wallet'] })
  }

  return (
    <div className="app-shell">
      <TopNav
        address={wallet.address}
        connectError={connectError}
        isConnecting={wallet.isConnecting}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
      />

      <main className="page-shell">
        <Routes>
          <Route path="/" element={<Navigate replace to="/trade" />} />
          <Route
            path="/trade"
            element={
              <TradePage
                markets={markets}
                selectedCoin={selectedCoin}
                selectedMarket={selectedMarket}
                candles={candles}
                wallet={walletSummary}
                walletAddress={wallet.address}
                interval={interval}
                onSelectCoin={(coin) => {
                  startTransition(() => {
                    setSelectedCoin(coin)
                  })
                }}
                onIntervalChange={setInterval}
                onTrade={(payload) => tradeMutation.mutate(payload)}
                tradeError={tradeMutation.error instanceof Error ? tradeMutation.error.message : null}
                tradePending={tradeMutation.isPending}
                streamStatus={stream.status}
              />
            }
          />
          <Route
            path="/portfolio"
            element={
              <PortfolioPage
                wallet={walletSummary}
                walletAddress={wallet.address}
                onReset={() => resetMutation.mutate()}
              />
            }
          />
        </Routes>
      </main>
    </div>
  )
}

function mergeCandles(baseCandles: Candle[], liveCandle: Candle | null) {
  if (!liveCandle) {
    return baseCandles
  }

  const next = [...baseCandles]
  const currentIndex = next.findIndex((candle) => candle.t === liveCandle.t)

  if (currentIndex >= 0) {
    next[currentIndex] = liveCandle
    return next
  }

  return [...next, liveCandle].slice(-220)
}

function enhanceSelectedMarket(
  market: Market | null,
  activeContext: {
    markPx: number
    midPx: number
    funding: number
    openInterest: number
    oraclePx: number
  } | null,
) {
  if (!market || !activeContext) {
    return market
  }

  return {
    ...market,
    markPx: activeContext.markPx,
    midPx: activeContext.midPx,
    funding: activeContext.funding,
    openInterest: activeContext.openInterest,
    oraclePx: activeContext.oraclePx,
  }
}

function emptyWallet(address: string | null): WalletSummary {
  return {
    address: address ?? '',
    cashBalance: 0,
    availableBalance: 0,
    usedMargin: 0,
    crossMarginUsed: 0,
    isolatedMarginUsed: 0,
    openPnl: 0,
    crossOpenPnl: 0,
    accountValue: 0,
    exposure: 0,
    volume14d: 0,
    totalFeesPaid: 0,
    positions: [],
    fills: [],
    equityHistory: [],
  }
}

export default App
