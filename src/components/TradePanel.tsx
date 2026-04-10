import { useState } from 'react'

import { formatCompactCurrency, formatCurrency, formatNumber, formatPrice } from '../lib/format.ts'
import type { Market, WalletSummary } from '../lib/types.ts'

export function TradePanel(props: {
  market: Market | null
  wallet: WalletSummary
  isPending: boolean
  error: string | null
  onTrade: (payload: { coin: string; side: 'buy' | 'sell'; size: number; leverage: number }) => void
}) {
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [size, setSize] = useState('0.01')
  const [leverage, setLeverage] = useState(() => Math.min(5, props.market?.maxLeverage ?? 5))

  if (!props.market) {
    return <div className="trade-panel-empty">Loading market...</div>
  }

  const numericSize = Number(size) || 0
  const orderValue = numericSize * props.market.markPx
  const requiredMargin = leverage > 0 ? orderValue / leverage : 0
  const estimatedFee = orderValue * 0.000432
  const existingPosition = props.wallet.positions.find((position) => position.coin === props.market?.coin)

  return (
    <div className="trade-panel-shell">
      <div className="panel-header">
        <div>
          <h2>Market Order</h2>
          <p>Perps only, taker-style paper fills at the best visible price.</p>
        </div>
      </div>

      <div className="trade-side-toggle">
        <button className={side === 'buy' ? 'buy is-active' : 'buy'} onClick={() => setSide('buy')} type="button">
          Buy / Long
        </button>
        <button className={side === 'sell' ? 'sell is-active' : 'sell'} onClick={() => setSide('sell')} type="button">
          Sell / Short
        </button>
      </div>

      <label className="field">
        <span>Size ({props.market.coin})</span>
        <input
          min="0"
          onChange={(event) => setSize(event.target.value)}
          placeholder="0.01"
          step="any"
          type="number"
          value={size}
        />
      </label>

      <label className="field">
        <span>Leverage</span>
        <input
          max={props.market.maxLeverage}
          min={1}
          onChange={(event) => setLeverage(Number(event.target.value))}
          type="range"
          value={leverage}
        />
        <div className="slider-labels">
          <span>1x</span>
          <strong>{leverage}x</strong>
          <span>{props.market.maxLeverage}x</span>
        </div>
      </label>

      <div className="trade-metrics">
        <Metric label="Mark Price" value={`$${formatPrice(props.market.markPx)}`} />
        <Metric label="Order Value" value={formatCompactCurrency(orderValue)} />
        <Metric label="Initial Margin" value={formatCurrency(requiredMargin)} />
        <Metric label="Taker Fee Est." value={formatCurrency(estimatedFee)} />
        <Metric label="Available" value={formatCurrency(props.wallet.availableBalance)} />
        <Metric label="Exposure" value={formatCompactCurrency(props.wallet.exposure)} />
      </div>

      {existingPosition ? (
        <div className="position-highlight">
          <strong>Open position</strong>
          <p>
            {existingPosition.side} {formatNumber(existingPosition.size, props.market.szDecimals)} {props.market.coin}
            {' '}at ${formatPrice(existingPosition.entryPrice)} with {existingPosition.leverage.toFixed(1)}x effective leverage.
          </p>
        </div>
      ) : null}

      {props.error ? <p className="form-error">{props.error}</p> : null}

      <button
        className={`submit-order ${side}`}
        disabled={props.isPending || numericSize <= 0}
        onClick={() =>
          props.onTrade({
            coin: props.market!.coin,
            side,
            size: numericSize,
            leverage,
          })
        }
        type="button"
      >
        {props.isPending ? 'Submitting...' : `${side === 'buy' ? 'Open / Add Long' : 'Open / Add Short'}`}
      </button>
    </div>
  )
}

function Metric(props: { label: string; value: string }) {
  return (
    <div className="metric-row">
      <span>{props.label}</span>
      <strong>{props.value}</strong>
    </div>
  )
}
