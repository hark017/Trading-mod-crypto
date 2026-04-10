import { useMemo, useState } from 'react'

import { formatCompactCurrency, formatPercent, formatPrice } from '../lib/format.ts'
import type { Market } from '../lib/types.ts'

export function AssetSelector(props: {
  markets: Market[]
  selectedCoin: string
  onSelectCoin: (coin: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const selectedMarket = props.markets.find((market) => market.coin === props.selectedCoin) ?? null
  const filteredMarkets = useMemo(
    () =>
      props.markets.filter((market) =>
        market.coin.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [props.markets, query],
  )

  return (
    <div className="asset-selector">
      <button className="asset-trigger" onClick={() => setOpen((value) => !value)} type="button">
        <div>
          <strong>{selectedMarket ? `${selectedMarket.coin}/USDC` : 'Select market'}</strong>
          <span>{selectedMarket ? `${selectedMarket.maxLeverage}x max` : 'Choose an asset'}</span>
        </div>
        <span>{open ? '▴' : '▾'}</span>
      </button>

      {open ? (
        <div className="asset-popover">
          <input
            className="sidebar-search"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search assets"
            type="search"
            value={query}
          />
          <div className="asset-option-list">
            {filteredMarkets.slice(0, 40).map((market) => (
              <button
                className={`asset-option ${market.coin === props.selectedCoin ? 'is-active' : ''}`}
                key={market.coin}
                onClick={() => {
                  props.onSelectCoin(market.coin)
                  setOpen(false)
                }}
                type="button"
              >
                <div>
                  <strong>{market.coin}</strong>
                  <span>{market.maxLeverage}x max</span>
                </div>
                <div>
                  <strong>${formatPrice(market.markPx)}</strong>
                  <span className={market.dayChangePct >= 0 ? 'tone-positive' : 'tone-negative'}>
                    {formatPercent(market.dayChangePct)} · {formatCompactCurrency(market.dayNtlVlm)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
