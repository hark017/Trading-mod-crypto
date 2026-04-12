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
  const [tab, setTab] = useState<'balances' | 'positions' | 'fills'>('positions')

  return (
    <div className="portfolio-table-shell">
      <div className="portfolio-table-toolbar">
        <div className="portfolio-table-tabs" role="tablist" aria-label="Portfolio data tabs">
          <button className={tab === 'balances' ? 'is-active' : ''} onClick={() => setTab('balances')} type="button">
            Balances
          </button>
          <button className={tab === 'positions' ? 'is-active' : ''} onClick={() => setTab('positions')} type="button">
            Positions
          </button>
          <button className={tab === 'fills' ? 'is-active' : ''} onClick={() => setTab('fills')} type="button">
            Trade History
          </button>
          <button type="button">Funding History</button>
          <button type="button">Order History</button>
        </div>

        <div className="portfolio-table-tools">
          <button className="portfolio-filter-button" type="button">
            Filter
          </button>
          <label className="portfolio-local-toggle">
            <input checked readOnly type="checkbox" />
            <span>Local Only</span>
          </label>
        </div>
      </div>

      {tab === 'balances' ? (
        <div className="data-table">
          <div className="table-head balance-table-head">
            <span>Section</span>
            <span>Balance</span>
            <span>Available</span>
            <span>Open PNL</span>
            <span>Exposure</span>
            <span>Margin Used</span>
          </div>
          <div className="table-row balance-table-head">
            <span>Portfolio</span>
            <span>{formatCurrency(props.wallet.accountValue)}</span>
            <span>{formatCurrency(props.wallet.availableBalance)}</span>
            <span className={props.wallet.openPnl >= 0 ? 'tone-positive' : 'tone-negative'}>
              {formatCurrency(props.wallet.openPnl)}
            </span>
            <span>{formatCompactCurrency(props.wallet.exposure)}</span>
            <span>{formatCurrency(props.wallet.usedMargin)}</span>
          </div>
          <div className="table-row balance-table-head">
            <span>Cross Margin</span>
            <span>{formatCurrency(props.wallet.cashBalance + props.wallet.crossOpenPnl)}</span>
            <span>{formatCurrency(Math.max(props.wallet.availableBalance - props.wallet.isolatedMarginUsed, 0))}</span>
            <span className={props.wallet.crossOpenPnl >= 0 ? 'tone-positive' : 'tone-negative'}>
              {formatCurrency(props.wallet.crossOpenPnl)}
            </span>
            <span>{formatCompactCurrency(props.wallet.exposure)}</span>
            <span>{formatCurrency(props.wallet.crossMarginUsed)}</span>
          </div>
          <div className="table-row balance-table-head">
            <span>Isolated Margin</span>
            <span>{formatCurrency(props.wallet.isolatedMarginUsed)}</span>
            <span>{formatCurrency(0)}</span>
            <span>{formatCurrency(props.wallet.openPnl - props.wallet.crossOpenPnl)}</span>
            <span>{formatCompactCurrency(props.wallet.positions.filter((position) => position.marginMode === 'isolated').reduce((sum, position) => sum + position.notional, 0))}</span>
            <span>{formatCurrency(props.wallet.isolatedMarginUsed)}</span>
          </div>
        </div>
      ) : tab === 'positions' ? (
        <div className="data-table">
          <div className="table-head positions-table-head">
            <span>Market</span>
            <span>Side</span>
            <span>Mode</span>
            <span>Size</span>
            <span>Position Value</span>
            <span>Entry Price</span>
            <span>Mark Price</span>
            <span>PNL (ROE %)</span>
            <span>Liq. Price</span>
            <span>Margin</span>
          </div>
          {props.wallet.positions.length === 0 ? (
            <div className="table-empty">No open positions for this wallet.</div>
          ) : (
            props.wallet.positions.map((position) => (
              <div className="table-row positions-table-head" key={`${position.coin}-${position.marginMode}`}>
                <span>{position.coin}</span>
                <span className={position.side === 'Long' ? 'tone-positive' : 'tone-negative'}>{position.side}</span>
                <span>{position.marginMode}</span>
                <span>{formatNumber(position.size, 4)}</span>
                <span>{formatCompactCurrency(position.notional)}</span>
                <span>${formatPrice(position.entryPrice)}</span>
                <span>${formatPrice(position.markPrice)}</span>
                <span className={position.unrealizedPnl >= 0 ? 'tone-positive' : 'tone-negative'}>
                  {formatCurrency(position.unrealizedPnl)} · {formatPercent(position.roePct)}
                </span>
                <span>{position.liquidationPrice ? `$${formatPrice(position.liquidationPrice)}` : 'N/A'}</span>
                <span>{formatCurrency(position.marginUsed)}</span>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="data-table">
          <div className="table-head history-table-head">
            <span>Time</span>
            <span>Market</span>
            <span>Direction</span>
            <span>Price</span>
            <span>Size</span>
            <span>Value</span>
            <span>Fee</span>
            <span>Closed PNL</span>
          </div>
          {props.wallet.fills.length === 0 ? (
            <div className="table-empty">Your filled orders will show here.</div>
          ) : (
            props.wallet.fills.map((fill) => (
              <div className="table-row history-table-head" key={fill.id}>
                <span>{new Date(fill.createdAt).toLocaleString()}</span>
                <span>{fill.coin}</span>
                <span className={fill.side === 'buy' ? 'tone-positive' : 'tone-negative'}>
                  {fill.eventType === 'liquidation'
                    ? 'Liquidated'
                    : fill.side === 'buy'
                      ? 'Buy'
                      : 'Sell'}
                </span>
                <span>${formatPrice(fill.price)}</span>
                <span>{formatNumber(fill.size, 4)}</span>
                <span>{formatCompactCurrency(fill.notional)}</span>
                <span>{formatCurrency(fill.fee)}</span>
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
