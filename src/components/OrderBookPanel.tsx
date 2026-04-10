import { useState } from 'react'

import { formatNumber, formatPrice, formatRelativeTime } from '../lib/format.ts'
import type { OrderBookSnapshot, RecentTrade } from '../lib/types.ts'

export function OrderBookPanel(props: {
  coin: string
  orderBook: OrderBookSnapshot | null
  trades: RecentTrade[]
}) {
  const [tab, setTab] = useState<'book' | 'trades'>('book')

  return (
    <div className="book-panel">
      <div className="panel-header">
        <div>
          <h2>Flow</h2>
          <p>Live book and tape for {props.coin}.</p>
        </div>
        <div className="segmented-control">
          <button className={tab === 'book' ? 'is-active' : ''} onClick={() => setTab('book')} type="button">
            Order Book
          </button>
          <button
            className={tab === 'trades' ? 'is-active' : ''}
            onClick={() => setTab('trades')}
            type="button"
          >
            Trades
          </button>
        </div>
      </div>

      {tab === 'book' ? (
        <div className="book-table">
          <div className="book-head">
            <span>Price</span>
            <span>Size</span>
            <span>Orders</span>
          </div>

          <div className="book-side book-asks">
            {(props.orderBook?.asks ?? []).slice(0, 12).reverse().map((level) => (
              <div className="book-row ask" key={`ask-${level.px}`}>
                <span>{formatPrice(level.px)}</span>
                <span>{formatNumber(level.sz, 4)}</span>
                <span>{level.orders}</span>
              </div>
            ))}
          </div>

          <div className="book-spread">
            <strong>{props.orderBook ? `$${formatPrice(props.orderBook.spread)}` : '--'}</strong>
            <span>{props.orderBook ? `${props.orderBook.spreadPct.toFixed(3)}% spread` : 'Waiting for depth...'}</span>
          </div>

          <div className="book-side book-bids">
            {(props.orderBook?.bids ?? []).slice(0, 12).map((level) => (
              <div className="book-row bid" key={`bid-${level.px}`}>
                <span>{formatPrice(level.px)}</span>
                <span>{formatNumber(level.sz, 4)}</span>
                <span>{level.orders}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="trades-feed">
          {props.trades.slice(0, 18).map((trade) => (
            <div className="trade-tape-row" key={`${trade.hash}-${trade.tid}-${trade.time}`}>
              <div>
                <strong className={trade.side === 'B' ? 'tone-positive' : 'tone-negative'}>
                  {trade.side === 'B' ? 'Buy' : 'Sell'}
                </strong>
                <span>{formatRelativeTime(trade.time)}</span>
              </div>
              <div>
                <strong>${formatPrice(trade.px)}</strong>
                <span>{formatNumber(trade.sz, 4)} {trade.coin}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
