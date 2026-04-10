import { WalletActivity } from '../components/WalletActivity.tsx'
import { formatCompactCurrency, formatCurrency, formatPercent } from '../lib/format.ts'
import type { WalletSummary } from '../lib/types.ts'

export function PortfolioPage(props: {
  wallet: WalletSummary
  walletAddress: string | null
  onReset: () => void
}) {
  const startingBalance = 10_000
  const netReturnPct =
    startingBalance > 0 ? ((props.wallet.accountValue - startingBalance) / startingBalance) * 100 : 0

  return (
    <div className="portfolio-page">
      <section className="portfolio-hero">
        <div>
          <p className="eyebrow">Portfolio</p>
          <h1>{props.walletAddress ? 'Wallet-Scoped Progress' : 'Connect a Wallet'}</h1>
          <p className="portfolio-copy">
            {props.walletAddress
              ? 'Trade history, account value, and equity snapshots for the connected wallet only.'
              : 'Connect your wallet from the top-right button to start a local paper-trading ledger.'}
          </p>
        </div>
        {props.walletAddress ? (
          <div className="portfolio-actions">
            <button className="ghost-button" onClick={props.onReset} type="button">
              Reset Account
            </button>
          </div>
        ) : null}
      </section>

      <section className="portfolio-summary-grid">
        <SummaryCard label="Account Value" value={formatCurrency(props.wallet.accountValue)} />
        <SummaryCard
          label="Open PNL"
          value={formatCurrency(props.wallet.openPnl)}
          tone={props.wallet.openPnl >= 0 ? 'positive' : 'negative'}
        />
        <SummaryCard label="14 Day Volume" value={formatCompactCurrency(props.wallet.volume14d)} />
        <SummaryCard label="Fees Paid" value={formatCurrency(props.wallet.totalFeesPaid)} />
        <SummaryCard label="Cross Margin Used" value={formatCurrency(props.wallet.crossMarginUsed)} />
        <SummaryCard
          label="Return Since Reset"
          value={formatPercent(netReturnPct)}
          tone={netReturnPct >= 0 ? 'positive' : 'negative'}
        />
      </section>

      <section className="portfolio-content-grid">
        <div className="panel equity-panel">
          <div className="panel-header">
            <div>
              <h2>Equity Curve</h2>
              <p>Snapshots are stored locally while the wallet is active in the app.</p>
            </div>
          </div>
          <EquityCurve wallet={props.wallet} />
        </div>

        <div className="panel account-panel">
          <div className="panel-header">
            <div>
              <h2>Account Breakdown</h2>
              <p>Cross and isolated margin are tracked separately.</p>
            </div>
          </div>
          <div className="account-stack">
            <Metric label="Available Balance" value={formatCurrency(props.wallet.availableBalance)} />
            <Metric label="Cash Balance" value={formatCurrency(props.wallet.cashBalance)} />
            <Metric label="Open Exposure" value={formatCompactCurrency(props.wallet.exposure)} />
            <Metric label="Isolated Margin Used" value={formatCurrency(props.wallet.isolatedMarginUsed)} />
          </div>
        </div>
      </section>

      <section className="panel panel-activity">
        <div className="panel-header">
          <div>
            <h2>History</h2>
            <p>Filled orders and any liquidation events for this connected wallet.</p>
          </div>
        </div>
        <WalletActivity wallet={props.wallet} />
      </section>
    </div>
  )
}

function SummaryCard(props: { label: string; value: string; tone?: 'positive' | 'negative' }) {
  return (
    <div className="summary-card">
      <span>{props.label}</span>
      <strong className={props.tone ? `tone-${props.tone}` : ''}>{props.value}</strong>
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

function EquityCurve(props: { wallet: WalletSummary }) {
  const points = props.wallet.equityHistory
  const values = points.map((entry) => entry.equity)
  const min = values.length > 0 ? Math.min(...values) : 0
  const max = values.length > 0 ? Math.max(...values) : 1
  const range = Math.max(max - min, 1)
  const path =
    points.length > 1
      ? points
          .map((point, index) => {
            const x = (index / (points.length - 1)) * 100
            const y = 100 - ((point.equity - min) / range) * 100
            return `${index === 0 ? 'M' : 'L'} ${x} ${y}`
          })
          .join(' ')
      : ''

  return (
    <div className="equity-curve">
      {points.length < 2 ? (
        <div className="table-empty">Make a few paper trades to build the equity curve.</div>
      ) : (
        <svg preserveAspectRatio="none" viewBox="0 0 100 100">
          <path d={path} fill="none" stroke="#56dcc9" strokeWidth="2.25"></path>
        </svg>
      )}
    </div>
  )
}
