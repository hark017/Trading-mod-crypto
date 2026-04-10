import { useState } from 'react'

import { formatCompactCurrency, formatCurrency, formatNumber, formatPercent, formatPrice } from '../lib/format.ts'
import type { WalletSummary } from '../lib/types.ts'

export function WalletActivity(props: { wallet: WalletSummary }) {
  const [tab, setTab] = useState<'positions' | 'fills'>('positions')

  return (
    <div>
      <div className="segmented-control activity-tabs">
        <button className={tab === 'positions' ? 'is-active' : ''} onClick={() => setTab('positions')} type="button">
          Positions
        </button>
        <button className={tab === 'fills' ? 'is-active' : ''} onClick={() => setTab('fills')} type="button">
          Trade History
        </button>
      </div>

      {tab === 'positions' ? (
        <div className="data-table">
          <div className="table-head">
            <span>Market</span>
            <span>Side</span>
            <span>Size</span>
            <span>Entry</span>
            <span>Mark</span>
            <span>PNL</span>
          </div>
          {props.wallet.positions.length === 0 ? (
            <div className="table-empty">No open paper positions yet.</div>
          ) : (
            props.wallet.positions.map((position) => (
              <div className="table-row" key={position.coin}>
                <span>{position.coin}</span>
                <span>{position.side}</span>
                <span>{formatNumber(position.size, 4)}</span>
                <span>${formatPrice(position.entryPrice)}</span>
                <span>${formatPrice(position.markPrice)}</span>
                <span className={position.unrealizedPnl >= 0 ? 'tone-positive' : 'tone-negative'}>
                  {formatCurrency(position.unrealizedPnl)} · {formatPercent(position.roePct)}
                </span>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="data-table">
          <div className="table-head">
            <span>Market</span>
            <span>Side</span>
            <span>Size</span>
            <span>Price</span>
            <span>Notional</span>
            <span>Realized</span>
          </div>
          {props.wallet.fills.length === 0 ? (
            <div className="table-empty">Your local trade log will appear here after the first fill.</div>
          ) : (
            props.wallet.fills.map((fill) => (
              <div className="table-row" key={fill.id}>
                <span>{fill.coin}</span>
                <span className={fill.side === 'buy' ? 'tone-positive' : 'tone-negative'}>
                  {fill.side === 'buy' ? 'Buy' : 'Sell'}
                </span>
                <span>{formatNumber(fill.size, 4)}</span>
                <span>${formatPrice(fill.price)}</span>
                <span>{formatCompactCurrency(fill.notional)}</span>
                <span className={fill.realizedPnl >= 0 ? 'tone-positive' : 'tone-negative'}>
                  {formatCurrency(fill.realizedPnl - fill.fee)}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  )
}
