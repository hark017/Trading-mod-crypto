import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { startTransition, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'

import { MarketSidebar } from './components/MarketSidebar.tsx'
import { OrderBookPanel } from './components/OrderBookPanel.tsx'
import { PriceChart } from './components/PriceChart.tsx'
import { TopNav } from './components/TopNav.tsx'
import { TradePanel } from './components/TradePanel.tsx'
import { WalletActivity } from './components/WalletActivity.tsx'
import { useHyperliquidStream } from './hooks/useHyperliquidStream.ts'
import { useWallet } from './hooks/useWallet.ts'
import {
  getCandles,
  getMarkets,
  getOrderBook,
  getRecentTrades,
  getWallet,
  placeTrade,
  resetWallet,
} from './lib/api.ts'
import type { Candle, Market, WalletSummary } from './lib/types.ts'
import { PortfolioPage } from './pages/PortfolioPage.tsx'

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

  const orderBookQuery = useQuery({
    queryKey: ['order-book', selectedCoin],
    queryFn: () => getOrderBook(selectedCoin),
    enabled: Boolean(selectedCoin),
    refetchInterval: 5_000,
  })

  const recentTradesQuery = useQuery({
    queryKey: ['recent-trades', selectedCoin],
    queryFn: () => getRecentTrades(selectedCoin),
    enabled: Boolean(selectedCoin),
    refetchInterval: 10_000,
  })

  const walletQuery = useQuery({
    queryKey: ['wallet', wallet.address],
    queryFn: () => getWallet(wallet.address),
    enabled: Boolean(wallet.address),
    refetchInterval: 15_000,
  })

  const stream = useHyperliquidStream(selectedCoin, interval)

  const tradeMutation = useMutation({
    mutationFn: (input: { coin: string; side: 'buy' | 'sell'; size: number; leverage: number }) =>
      placeTrade(wallet.address, input),
    onSuccess: (result) => {
      queryClient.setQueryData(['wallet', wallet.address], result)
      queryClient.invalidateQueries({ queryKey: ['wallet', wallet.address] })
      queryClient.invalidateQueries({ queryKey: ['markets'] })
    },
  })

  const resetMutation = useMutation({
    mutationFn: () => resetWallet(wallet.address),
    onSuccess: (updatedWallet) => {
      queryClient.setQueryData(['wallet', wallet.address], updatedWallet)
      queryClient.invalidateQueries({ queryKey: ['wallet', wallet.address] })
    },
  })

  const markets = marketsQuery.data ?? []
  const selectedMarket = markets.find((market) => market.coin === selectedCoin) ?? null
  const market = enhanceSelectedMarket(selectedMarket, stream.activeContext)
  const candles = mergeCandles(candlesQuery.data ?? [], stream.liveCandle)
  const orderBook = stream.orderBook ?? orderBookQuery.data ?? null
  const trades = stream.trades.length > 0 ? stream.trades : recentTradesQuery.data ?? []
  const currentWallet = walletQuery.data ?? emptyWallet(wallet.address)

  const marketPrice = stream.activeContext?.markPx ?? stream.liveCandle?.c ?? market?.markPx ?? 0
  const headerPrice = market
    ? {
        ...market,
        markPx: marketPrice || market.markPx,
        midPx: stream.activeContext?.midPx ?? market.midPx,
      }
    : null

  const handleSelectCoin = (coin: string) => {
    startTransition(() => {
      setSelectedCoin(coin)
    })
  }

  const handleConnect = async () => {
    try {
      setConnectError(null)
      await wallet.connectInjected()
    } catch (error) {
      setConnectError(error instanceof Error ? error.message : 'Unable to connect wallet')
    }
  }

  return (
    <div className="app-shell">
      <TopNav
        address={wallet.address}
        connectError={connectError}
        isConnecting={wallet.isConnecting}
        isDemo={wallet.isDemo}
        onConnect={handleConnect}
        onUseDemo={wallet.useDemoWallet}
      />

      <div className="workspace-shell">
        <aside className="sidebar-shell">
          <MarketSidebar
            markets={markets}
            selectedCoin={selectedCoin}
            onSelectCoin={handleSelectCoin}
          />
        </aside>

        <main className="page-shell">
          <Routes>
            <Route path="/" element={<Navigate replace to="/trade" />} />
            <Route
              path="/trade"
              element={
                <>
                  <div className="hero-strip">
                    <div>
                      <p className="eyebrow">Local-first paper trading</p>
                      <h1>{headerPrice ? `${headerPrice.coin}/USDC Perps` : 'Paper Trading'}</h1>
                    </div>
                    <div className="hero-actions">
                      <button
                        className="ghost-button"
                        onClick={() => resetMutation.mutate()}
                        disabled={resetMutation.isPending}
                        type="button"
                      >
                        Reset Paper Balance
                      </button>
                      <span className="latency-pill">
                        {stream.status === 'open' ? 'Live via Hyperliquid WS' : 'Polling fallback'}
                      </span>
                    </div>
                  </div>

                  <div className="stats-strip">
                    <Stat
                      label="Price"
                      value={headerPrice ? `$${formatPrecise(headerPrice.markPx)}` : '--'}
                    />
                    <Stat
                      label="24h Change"
                      value={headerPrice ? `${formatSigned(headerPrice.dayChangePct)}%` : '--'}
                      tone={headerPrice && headerPrice.dayChangePct >= 0 ? 'positive' : 'negative'}
                    />
                    <Stat
                      label="24h Volume"
                      value={headerPrice ? `$${formatCompact(headerPrice.dayNtlVlm)}` : '--'}
                    />
                    <Stat
                      label="Open Interest"
                      value={
                        headerPrice
                          ? `$${formatCompact(headerPrice.openInterest * headerPrice.markPx)}`
                          : '--'
                      }
                    />
                    <Stat
                      label="Funding"
                      value={headerPrice ? `${formatSigned(headerPrice.funding * 100)}%` : '--'}
                    />
                    <Stat label="Max Leverage" value={headerPrice ? `${headerPrice.maxLeverage}x` : '--'} />
                  </div>

                  <div className="trade-grid">
                    <section className="panel panel-chart">
                      <div className="panel-header">
                        <div>
                          <h2>Market View</h2>
                          <p>Streaming candles rendered with Lightweight Charts.</p>
                        </div>
                        <div className="segmented-control">
                          {['15m', '1h', '4h', '1d'].map((option) => (
                            <button
                              key={option}
                              className={interval === option ? 'is-active' : ''}
                              onClick={() => setInterval(option)}
                              type="button"
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                      </div>
                      <PriceChart coin={selectedCoin} candles={candles} />
                    </section>

                    <section className="panel panel-book">
                      <OrderBookPanel coin={selectedCoin} orderBook={orderBook} trades={trades} />
                    </section>

                    <section className="panel panel-trade">
                      <TradePanel
                        key={selectedCoin}
                        market={headerPrice}
                        wallet={currentWallet}
                        error={tradeMutation.error instanceof Error ? tradeMutation.error.message : null}
                        isPending={tradeMutation.isPending}
                        onTrade={(payload) => tradeMutation.mutate(payload)}
                      />
                    </section>
                  </div>

                  <section className="panel panel-activity">
                    <div className="panel-header">
                      <div>
                        <h2>Wallet Activity</h2>
                        <p>Everything is stored locally per connected wallet address.</p>
                      </div>
                    </div>
                    <WalletActivity wallet={currentWallet} />
                  </section>
                </>
              }
            />
            <Route
              path="/portfolio"
              element={<PortfolioPage wallet={currentWallet} onReset={() => resetMutation.mutate()} />}
            />
          </Routes>
        </main>
      </div>
    </div>
  )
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

function emptyWallet(address: string): WalletSummary {
  return {
    address,
    cashBalance: 0,
    availableBalance: 0,
    usedMargin: 0,
    openPnl: 0,
    accountValue: 0,
    exposure: 0,
    volume14d: 0,
    totalFeesPaid: 0,
    positions: [],
    fills: [],
    equityHistory: [],
  }
}

function Stat(props: { label: string; value: string; tone?: 'positive' | 'negative' }) {
  return (
    <div className="stat-card">
      <span>{props.label}</span>
      <strong className={props.tone ? `tone-${props.tone}` : ''}>{props.value}</strong>
    </div>
  )
}

function formatCompact(value: number) {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(value)
}

function formatSigned(value: number) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}`
}

function formatPrecise(value: number) {
  return value >= 1000 ? value.toLocaleString('en-US', { maximumFractionDigits: 2 }) : value.toFixed(4)
}

export default App
