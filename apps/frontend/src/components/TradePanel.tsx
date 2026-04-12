import { useMemo, useState } from 'react'

import { formatCurrency, formatNumber, formatPrice } from '../lib/format.ts'
import type { AmountMode, MarginMode, Market, WalletSummary } from '../lib/types.ts'

export function TradePanel(props: {
  market: Market | null
  wallet: WalletSummary
  walletAddress: string | null
  isPending: boolean
  error: string | null
  onTrade: (payload: {
    coin: string
    side: 'buy' | 'sell'
    amount: number
    amountMode: AmountMode
    leverage: number
    marginMode: MarginMode
  }) => void
}) {
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [amount, setAmount] = useState('100')
  const [amountMode, setAmountMode] = useState<AmountMode>('quote')
  const [marginMode, setMarginMode] = useState<MarginMode>('cross')
  const [leverage, setLeverage] = useState(5)

  const currentPosition = props.wallet.positions.find((position) => position.coin === props.market?.coin)
  const effectiveLeverage = props.market ? Math.min(leverage, props.market.maxLeverage) : leverage

  const derived = useMemo(() => {
    if (!props.market) {
      return {
        baseSize: 0,
        orderValue: 0,
        marginRequired: 0,
        feeEstimate: 0,
      }
    }

    const numericAmount = Number(amount) || 0
    const baseSize =
      amountMode === 'quote' ? numericAmount / Math.max(props.market.markPx, 1e-9) : numericAmount
    const orderValue = amountMode === 'quote' ? numericAmount : numericAmount * props.market.markPx
    const marginRequired = effectiveLeverage > 0 ? orderValue / effectiveLeverage : 0
    const feeEstimate = orderValue * 0.000432

    return {
      baseSize,
      orderValue,
      marginRequired,
      feeEstimate,
    }
  }, [amount, amountMode, effectiveLeverage, props.market])

  if (!props.market) {
    return <div className="trade-panel-empty">Loading market...</div>
  }

  const isDisabled = props.isPending || !props.walletAddress || Number(amount) <= 0

  return (
    <div className="trade-panel-shell">
      <div className="panel-header">
        <div>
          <h2>Market Order</h2>
          <p>Cross and isolated margin backed by the local paper engine.</p>
        </div>
      </div>

      <div className="segmented-control full-width">
        <button
          className={marginMode === 'cross' ? 'is-active' : ''}
          onClick={() => setMarginMode('cross')}
          type="button"
        >
          Cross
        </button>
        <button
          className={marginMode === 'isolated' ? 'is-active' : ''}
          onClick={() => setMarginMode('isolated')}
          type="button"
        >
          Isolated
        </button>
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
        <span>Amount</span>
        <div className="amount-row">
          <input
            min="0"
            onChange={(event) => setAmount(event.target.value)}
            placeholder="100"
            step="any"
            type="number"
            value={amount}
          />
          <select value={amountMode} onChange={(event) => setAmountMode(event.target.value as AmountMode)}>
            <option value="quote">USDC</option>
            <option value="base">{props.market.coin}</option>
          </select>
        </div>
      </label>

      <label className="field">
        <span>Leverage</span>
        <input
          max={props.market.maxLeverage}
          min={1}
          onChange={(event) => setLeverage(Number(event.target.value))}
          type="range"
          value={effectiveLeverage}
        />
        <div className="slider-labels">
          <span>1x</span>
          <strong>{effectiveLeverage}x</strong>
          <span>{props.market.maxLeverage}x</span>
        </div>
      </label>

      <div className="trade-metrics">
        <Metric label="Available To Trade" value={formatCurrency(props.wallet.availableBalance)} />
        <Metric label="Mark Price" value={`$${formatPrice(props.market.markPx)}`} />
        <Metric
          label={`Order Size (${props.market.coin})`}
          value={formatNumber(derived.baseSize, props.market.szDecimals)}
        />
        <Metric label="Order Value" value={formatCurrency(derived.orderValue)} />
        <Metric label="Margin Required" value={formatCurrency(derived.marginRequired)} />
        <Metric label="Fees" value={formatCurrency(derived.feeEstimate)} />
        <Metric
          label="Current Liq. Price"
          value={currentPosition?.liquidationPrice ? `$${formatPrice(currentPosition.liquidationPrice)}` : 'N/A'}
        />
      </div>

      {currentPosition ? (
        <div className="position-highlight">
          <strong>{currentPosition.marginMode === 'cross' ? 'Cross' : 'Isolated'} position</strong>
          <p>
            {currentPosition.side} {formatNumber(currentPosition.size, props.market.szDecimals)} {props.market.coin}
            {' '}at ${formatPrice(currentPosition.entryPrice)} with {currentPosition.leverage.toFixed(1)}x effective leverage.
          </p>
        </div>
      ) : null}

      {props.error ? <p className="form-error">{props.error}</p> : null}

      <button
        className={`submit-order ${side}`}
        disabled={isDisabled}
        onClick={() =>
          props.onTrade({
            coin: props.market!.coin,
            side,
            amount: Number(amount),
            amountMode,
            leverage: effectiveLeverage,
            marginMode,
          })
        }
        type="button"
      >
        {!props.walletAddress
          ? 'Connect wallet to trade'
          : props.isPending
            ? 'Submitting...'
            : side === 'buy'
              ? 'Place Buy / Long'
              : 'Place Sell / Short'}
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
