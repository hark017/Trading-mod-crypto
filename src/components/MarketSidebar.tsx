import { useDeferredValue, useState } from 'react'

import { formatCompactCurrency, formatPercent, formatPrice } from '../lib/format.ts'
import type { Market } from '../lib/types.ts'

export function MarketSidebar(props: {
  markets: Market[]
  selectedCoin: string
  onSelectCoin: (coin: string) => void
}) {
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const filteredMarkets = props.markets.filter((market) =>
    market.coin.toLowerCase().includes(deferredQuery.toLowerCase()),
  )

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <p className="eyebrow">Perp universe</p>
        <h2>Tradeable Markets</h2>
        <input
          className="sidebar-search"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search BTC, SOL, HYPE..."
          type="search"
          value={query}
        />
      </div>

      <div className="market-list">
        {filteredMarkets.map((market) => {
          const isActive = market.coin === props.selectedCoin

          return (
            <button
              key={market.coin}
              className={`market-card ${isActive ? 'is-active' : ''}`}
              onClick={() => props.onSelectCoin(market.coin)}
              type="button"
            >
              <div className="market-card-top">
                <div>
                  <strong>{market.coin}</strong>
                  <span>{market.maxLeverage}x max</span>
                </div>
                <div className={market.dayChangePct >= 0 ? 'tone-positive' : 'tone-negative'}>
                  {formatPercent(market.dayChangePct)}
                </div>
              </div>
              <div className="market-card-bottom">
                <span>${formatPrice(market.markPx)}</span>
                <span>{formatCompactCurrency(market.dayNtlVlm)} vol</span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
