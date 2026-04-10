import { useState } from 'react'

import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatPrice,
} from '../lib/format.ts'
import type { WalletSummary } from '../lib/types.ts'

export function WalletActivity(props: { wallet: WalletSummary }) {
  const [tab, setTab] = useState<'positions' | 'fills'>('fills')

  return (
    <div>
      <div className="segmented-control activity-tabs">
        <button className={tab === 'fills' ? 'is-active' : ''} onClick={() => setTab('fills')} type="button">
          Trade History
        </button>
        <button className={tab === 'positions' ? 'is-active' : ''} onClick={() => setTab('positions')} type="button">
          Positions
        </button>
      </div>

      {tab === 'positions' ? (
        <div className="data-table">
          <div className="table-head positions-table-head">
            <span>Market</span>
            <span>Mode</span>
            <span>Size</span>
            <span>Entry</span>
            <span>Liq.</span>
            <span>PNL</span>
          </div>
          {props.wallet.positions.length === 0 ? (
            <div className="table-empty">No open positions for this wallet.</div>
          ) : (
            props.wallet.positions.map((position) => (
              <div className="table-row positions-table-head" key={`${position.coin}-${position.marginMode}`}>
                <span>{position.coin}</span>
                <span>{position.marginMode}</span>
                <span>{formatNumber(position.size, 4)}</span>
                <span>${formatPrice(position.entryPrice)}</span>
                <span>{position.liquidationPrice ? `$${formatPrice(position.liquidationPrice)}` : 'N/A'}</span>
                <span className={position.unrealizedPnl >= 0 ? 'tone-positive' : 'tone-negative'}>
                  {formatCurrency(position.unrealizedPnl)} · {formatPercent(position.roePct)}
                </span>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="data-table">
          <div className="table-head history-table-head">
            <span>Market</span>
            <span>Type</span>
            <span>Direction</span>
            <span>Price</span>
            <span>Value</span>
            <span>Realized</span>
          </div>
          {props.wallet.fills.length === 0 ? (
            <div className="table-empty">Your filled orders will show here.</div>
          ) : (
            props.wallet.fills.map((fill) => (
              <div className="table-row history-table-head" key={fill.id}>
                <span>{fill.coin}</span>
                <span>{fill.eventType === 'liquidation' ? 'Liquidation' : fill.marginMode}</span>
                <span className={fill.side === 'buy' ? 'tone-positive' : 'tone-negative'}>
                  {fill.side === 'buy' ? 'Buy' : 'Sell'}
                </span>
                <span>${formatPrice(fill.price)}</span>
                <span>{formatCompactCurrency(fill.notional)}</span>
                <span className={fill.realizedPnl - fill.fee >= 0 ? 'tone-positive' : 'tone-negative'}>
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
