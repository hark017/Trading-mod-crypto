import { useMemo, useState } from 'react'

import { WalletActivity } from '../components/WalletActivity.tsx'
import { formatCompactCurrency, formatCurrency, formatPercent } from '../lib/format.ts'
import type { WalletSummary } from '../lib/types.ts'

export function PortfolioPage(props: {
  wallet: WalletSummary
  walletAddress: string | null
  onReset: () => void
}) {
  const [chartMode, setChartMode] = useState<'accountValue' | 'pnl' | 'perpsPnl'>('pnl')
  const startingBalance = 10_000
  const maxDrawdownPct = useMemo(() => getMaxDrawdownPct(props.wallet.equityHistory), [props.wallet.equityHistory])
  const totalEquity = props.wallet.cashBalance + props.wallet.openPnl
  const chartSeries = useMemo(
    () => buildChartSeries(props.wallet, chartMode, startingBalance),
    [chartMode, props.wallet, startingBalance],
  )

  return (
    <div className="portfolio-page">
      <section className="portfolio-hero portfolio-hero-hl">
        <div className="portfolio-title-block">
          <h1>Portfolio</h1>
          <p className="portfolio-copy">
            {props.walletAddress
              ? 'Paper trading performance for the connected wallet. All positions, fills, and snapshots stay local to this device.'
              : 'Connect a wallet from the top-right button to start tracking a local paper portfolio.'}
          </p>
        </div>

        <div className="portfolio-action-row">
          <div className="portfolio-pill-row" aria-label="Portfolio context">
            <span className="portfolio-action-pill">Perps</span>
            <span className="portfolio-action-pill">Local Ledger</span>
            <span className="portfolio-action-pill">Cross + Isolated</span>
          </div>
          {props.walletAddress ? (
            <button className="primary-button portfolio-reset-button" onClick={props.onReset} type="button">
              Reset Account
            </button>
          ) : null}
        </div>
      </section>

      <section className="portfolio-overview-grid">
        <div className="portfolio-side-stack">
          <SummaryCard label="14 Day Volume" value={formatCompactCurrency(props.wallet.volume14d)} />
          <SummaryCard
            label="Fees (Taker / Maker)"
            value={props.wallet.totalFeesPaid > 0 ? formatCurrency(props.wallet.totalFeesPaid) : '0.0432% / 0.0144%'}
            helper={props.wallet.totalFeesPaid > 0 ? 'Fees paid so far' : 'Paper fee model reference'}
          />
        </div>

        <div className="panel portfolio-stats-panel">
          <div className="portfolio-panel-head">
            <button className="portfolio-panel-trigger" type="button">
              Perps + Spot + Vaults
            </button>
            <button className="portfolio-range-trigger" type="button">
              30D
            </button>
          </div>
          <div className="portfolio-metrics-grid">
            <Metric
              label="PNL"
              value={formatCurrency(props.wallet.openPnl)}
              tone={props.wallet.openPnl >= 0 ? 'positive' : 'negative'}
            />
            <Metric label="Volume" value={formatCompactCurrency(props.wallet.volume14d)} />
            <Metric
              label="Max Drawdown"
              value={formatPercent(-Math.abs(maxDrawdownPct))}
              tone={maxDrawdownPct === 0 ? undefined : 'negative'}
            />
            <Metric label="Total Equity" value={formatCurrency(totalEquity)} />
            <Metric label="Perps Account Equity" value={formatCurrency(props.wallet.accountValue)} />
            <Metric label="Spot Account Equity" value={formatCurrency(props.wallet.cashBalance)} />
            <Metric label="Vault Equity" value={formatCurrency(0)} />
            <Metric label="Earn Balance" value={formatCurrency(0)} />
            <Metric label="Available Balance" value={formatCurrency(props.wallet.availableBalance)} />
          </div>
        </div>

        <div className="panel portfolio-chart-panel">
          <div className="portfolio-panel-head portfolio-chart-head">
            <div className="portfolio-chart-tabs">
              <button
                className={chartMode === 'accountValue' ? 'is-active' : ''}
                onClick={() => setChartMode('accountValue')}
                type="button"
              >
                Account Value
              </button>
              <button
                className={chartMode === 'pnl' ? 'is-active' : ''}
                onClick={() => setChartMode('pnl')}
                type="button"
              >
                PNL
              </button>
              <button
                className={chartMode === 'perpsPnl' ? 'is-active' : ''}
                onClick={() => setChartMode('perpsPnl')}
                type="button"
              >
                Perps PNL
              </button>
            </div>
            <button className="portfolio-range-trigger" type="button">
              30D
            </button>
          </div>

          <EquityCurve
            emptyLabel="Make a few paper trades to build your local portfolio curve."
            mode={chartMode}
            series={chartSeries}
          />
        </div>
      </section>

      <section className="panel panel-activity portfolio-ledger-panel">
        <WalletActivity wallet={props.wallet} />
      </section>
    </div>
  )
}

function SummaryCard(props: {
  label: string
  value: string
  helper?: string
  tone?: 'positive' | 'negative'
}) {
  return (
    <div className="summary-card portfolio-summary-card">
      <span>{props.label}</span>
      <strong className={props.tone ? `tone-${props.tone}` : ''}>{props.value}</strong>
      {props.helper ? <small>{props.helper}</small> : null}
    </div>
  )
}

function Metric(props: { label: string; value: string; tone?: 'positive' | 'negative' }) {
  return (
    <div className="metric-row">
      <span>{props.label}</span>
      <strong className={props.tone ? `tone-${props.tone}` : ''}>{props.value}</strong>
    </div>
  )
}

function EquityCurve(props: {
  series: Array<{ time: number; value: number }>
  mode: 'accountValue' | 'pnl' | 'perpsPnl'
  emptyLabel: string
}) {
  const values = props.series.map((entry) => entry.value)
  const min = values.length > 0 ? Math.min(...values) : -1
  const max = values.length > 0 ? Math.max(...values) : 1
  const range = Math.max(max - min, 1)
  const path =
    props.series.length > 1
      ? props.series
          .map((point, index) => {
            const x = (index / (props.series.length - 1)) * 100
            const y = 100 - ((point.value - min) / range) * 100
            return `${index === 0 ? 'M' : 'L'} ${x} ${y}`
          })
          .join(' ')
      : ''
  const areaPath = path ? `${path} L 100 100 L 0 100 Z` : ''
  const seriesLabel =
    props.mode === 'accountValue' ? 'Account value' : props.mode === 'perpsPnl' ? 'Perps PNL' : 'PNL'
  const latest = values.at(-1) ?? 0
  const latestTone = props.mode === 'accountValue' ? '' : latest >= 0 ? 'tone-positive' : 'tone-negative'

  return (
    <div className="equity-curve">
      {props.series.length < 2 ? (
        <div className="table-empty">{props.emptyLabel}</div>
      ) : (
        <>
          <div className="portfolio-chart-overlay">
            <span>{seriesLabel}</span>
            <strong className={latestTone}>{formatCurrency(latest)}</strong>
          </div>
          <svg preserveAspectRatio="none" viewBox="0 0 100 100">
            <defs>
              <linearGradient id="equityFill" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="rgba(86, 220, 201, 0.22)"></stop>
                <stop offset="100%" stopColor="rgba(86, 220, 201, 0.02)"></stop>
              </linearGradient>
            </defs>
            <path d={areaPath} fill="url(#equityFill)"></path>
            <path d={path} fill="none" stroke="#56dcc9" strokeWidth="1.6"></path>
          </svg>
        </>
      )}
    </div>
  )
}

function buildChartSeries(
  wallet: WalletSummary,
  mode: 'accountValue' | 'pnl' | 'perpsPnl',
  startingBalance: number,
) {
  if (wallet.equityHistory.length === 0) {
    return []
  }

  return wallet.equityHistory.map((entry) => ({
    time: entry.time,
    value:
      mode === 'accountValue'
        ? entry.equity
        : mode === 'perpsPnl'
          ? entry.equity - startingBalance
          : entry.equity - startingBalance,
  }))
}

function getMaxDrawdownPct(history: WalletSummary['equityHistory']) {
  let peak = 0
  let maxDrawdown = 0

  for (const point of history) {
    peak = Math.max(peak, point.equity)

    if (peak <= 0) {
      continue
    }

    const drawdown = ((peak - point.equity) / peak) * 100
    maxDrawdown = Math.max(maxDrawdown, drawdown)
  }

  return maxDrawdown
}
