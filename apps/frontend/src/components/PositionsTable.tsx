import { formatCurrency, formatNumber, formatPrice } from '../lib/format.ts'
import type { WalletSummary } from '../lib/types.ts'

export function PositionsTable(props: { wallet: WalletSummary }) {
  return (
    <div className="data-table">
      <div className="table-head live-positions-head">
        <span>Market</span>
        <span>Mode</span>
        <span>Side</span>
        <span>Size</span>
        <span>Entry</span>
        <span>Mark</span>
        <span>Value</span>
        <span>Liq. Price</span>
        <span>PNL</span>
      </div>

      {props.wallet.positions.length === 0 ? (
        <div className="table-empty">Open a paper position and it will appear here with liquidation tracking.</div>
      ) : (
        props.wallet.positions.map((position) => (
          <div className="table-row live-positions-head" key={`${position.coin}-${position.marginMode}`}>
            <span>{position.coin}</span>
            <span>{position.marginMode}</span>
            <span>{position.side}</span>
            <span>{formatNumber(position.size, 4)}</span>
            <span>${formatPrice(position.entryPrice)}</span>
            <span>${formatPrice(position.markPrice)}</span>
            <span>{formatCurrency(position.notional)}</span>
            <span>{position.liquidationPrice ? `$${formatPrice(position.liquidationPrice)}` : 'N/A'}</span>
            <span className={position.unrealizedPnl >= 0 ? 'tone-positive' : 'tone-negative'}>
              {formatCurrency(position.unrealizedPnl)}
            </span>
          </div>
        ))
      )}
    </div>
  )
}
