import { WalletActivity } from '../components/WalletActivity.tsx'
import { formatCompactCurrency, formatCurrency, formatPercent } from '../lib/format.ts'
import type { WalletSummary } from '../lib/types.ts'

export function PortfolioPage(props: { wallet: WalletSummary; onReset: () => void }) {
  const startingBalance = 10_000
  const netReturnPct =
    startingBalance > 0 ? ((props.wallet.accountValue - startingBalance) / startingBalance) * 100 : 0

  return (
    <div className="portfolio-page">
      <section className="portfolio-hero">
        <div>
          <p className="eyebrow">Portfolio</p>
          <h1>Wallet-Scoped Progress</h1>
          <p className="portfolio-copy">
            Every connected wallet gets its own local paper ledger, positions, and PNL history.
          </p>
        </div>
        <div className="portfolio-actions">
          <button className="ghost-button" onClick={props.onReset} type="button">
            Reset Account
          </button>
        </div>
      </section>

      <section className="portfolio-summary-grid">
        <SummaryCard label="Account Value" value={formatCurrency(props.wallet.accountValue)} />
        <SummaryCard label="Open PNL" value={formatCurrency(props.wallet.openPnl)} tone={props.wallet.openPnl >= 0 ? 'positive' : 'negative'} />
        <SummaryCard label="14 Day Volume" value={formatCompactCurrency(props.wallet.volume14d)} />
        <SummaryCard label="Fees Paid" value={formatCurrency(props.wallet.totalFeesPaid)} />
        <SummaryCard label="Used Margin" value={formatCurrency(props.wallet.usedMargin)} />
        <SummaryCard label="Return Since Reset" value={formatPercent(netReturnPct)} tone={netReturnPct >= 0 ? 'positive' : 'negative'} />
      </section>

      <section className="portfolio-content-grid">
        <div className="panel equity-panel">
          <div className="panel-header">
            <div>
              <h2>Equity Curve</h2>
              <p>Snapshots are stored locally each minute while the app is active.</p>
            </div>
          </div>
          <EquityCurve wallet={props.wallet} />
        </div>

        <div className="panel account-panel">
          <div className="panel-header">
            <div>
              <h2>Account Breakdown</h2>
              <p>A compact view of current paper margin health.</p>
            </div>
          </div>
          <div className="account-stack">
            <Metric label="Available Balance" value={formatCurrency(props.wallet.availableBalance)} />
            <Metric label="Cash Balance" value={formatCurrency(props.wallet.cashBalance)} />
            <Metric label="Open Exposure" value={formatCompactCurrency(props.wallet.exposure)} />
            <Metric label="Live Positions" value={String(props.wallet.positions.length)} />
          </div>
        </div>
      </section>

      <section className="panel panel-activity">
        <div className="panel-header">
          <div>
            <h2>Positions & History</h2>
            <p>Performance and activity for this wallet only.</p>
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
  const path =
    points.length > 1
      ? points
          .map((point, index) => {
            const x = (index / (points.length - 1)) * 100
            const values = points.map((entry) => entry.equity)
            const min = Math.min(...values)
            const max = Math.max(...values)
            const range = Math.max(max - min, 1)
            const y = 100 - ((point.equity - min) / range) * 100
            return `${index === 0 ? 'M' : 'L'} ${x} ${y}`
          })
          .join(' ')
      : ''

  return (
    <div className="equity-curve">
      {points.length < 2 ? (
        <div className="table-empty">Make a few paper trades to start building the equity curve.</div>
      ) : (
        <svg preserveAspectRatio="none" viewBox="0 0 100 100">
          <defs>
            <linearGradient id="equityGradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="rgba(86,220,201,0.82)" />
              <stop offset="100%" stopColor="rgba(86,220,201,0.06)" />
            </linearGradient>
          </defs>
          <path d={path} fill="none" stroke="#56dcc9" strokeWidth="2.25"></path>
        </svg>
      )}
    </div>
  )
}
