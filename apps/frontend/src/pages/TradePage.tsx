import { PriceChart } from '../components/PriceChart.tsx'
import { TradePanel } from '../components/TradePanel.tsx'
import { PositionsTable } from '../components/PositionsTable.tsx'
import { AssetSelector } from '../components/AssetSelector.tsx'
import { formatCompactCurrency, formatPrice } from '../lib/format.ts'
import type { AmountMode, MarginMode, Market, WalletSummary, Candle } from '../lib/types.ts'

export function TradePage(props: {
  markets: Market[]
  selectedCoin: string
  selectedMarket: Market | null
  candles: Candle[]
  wallet: WalletSummary
  walletAddress: string | null
  interval: string
  onSelectCoin: (coin: string) => void
  onIntervalChange: (interval: string) => void
  onTrade: (payload: {
    coin: string
    side: 'buy' | 'sell'
    amount: number
    amountMode: AmountMode
    leverage: number
    marginMode: MarginMode
  }) => void
  tradeError: string | null
  tradePending: boolean
  streamStatus: 'connecting' | 'open' | 'closed'
}) {
  const market = props.selectedMarket

  return (
    <div className="trade-page">
      <section className="trade-page-header">
        <div>
          <p className="eyebrow">Trade</p>
          <h1>{market ? `${market.coin}/USDC Perps` : 'Perps'}</h1>
          <p className="portfolio-copy">
            Live Hyperliquid pricing for charting, local paper execution for practice.
          </p>
        </div>
        <div className="trade-header-controls">
          <AssetSelector
            markets={props.markets}
            selectedCoin={props.selectedCoin}
            onSelectCoin={props.onSelectCoin}
          />
          <span className="latency-pill">
            {props.streamStatus === 'open' ? 'Live market stream' : 'Reconnecting stream'}
          </span>
        </div>
      </section>

      <section className="stats-strip">
        <Stat label="Price" value={market ? `$${formatPrice(market.markPx)}` : '--'} />
        <Stat
          label="24h Volume"
          value={market ? formatCompactCurrency(market.dayNtlVlm) : '--'}
        />
        <Stat label="Open Interest" value={market ? formatCompactCurrency(market.openInterest * market.markPx) : '--'} />
        <Stat label="Funding" value={market ? `${(market.funding * 100).toFixed(4)}%` : '--'} />
        <Stat label="Wallet Value" value={formatCompactCurrency(props.wallet.accountValue)} />
        <Stat label="Available" value={formatCompactCurrency(props.wallet.availableBalance)} />
      </section>

      <div className="trade-layout">
        <section className="panel panel-chart">
          <div className="panel-header">
            <div>
              <h2>Price Chart</h2>
              <p>Streaming candlesticks for the selected perp.</p>
            </div>
            <div className="segmented-control">
              {['15m', '1h', '4h', '1d'].map((option) => (
                <button
                  key={option}
                  className={props.interval === option ? 'is-active' : ''}
                  onClick={() => props.onIntervalChange(option)}
                  type="button"
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
          <PriceChart coin={props.selectedCoin} candles={props.candles} />
        </section>

        <section className="panel panel-trade">
          <TradePanel
            market={market}
            wallet={props.wallet}
            walletAddress={props.walletAddress}
            error={props.tradeError}
            isPending={props.tradePending}
            onTrade={props.onTrade}
          />
        </section>
      </div>

      <section className="panel panel-activity">
        <div className="panel-header">
          <div>
            <h2>Open Positions</h2>
            <p>Cross and isolated positions are monitored for liquidation server-side.</p>
          </div>
        </div>
        <PositionsTable wallet={props.wallet} />
      </section>
    </div>
  )
}

function Stat(props: { label: string; value: string }) {
  return (
    <div className="stat-card">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
    </div>
  )
}
