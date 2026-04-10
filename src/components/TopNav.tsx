import { NavLink } from 'react-router-dom'

import { formatAddress } from '../lib/format.ts'

export function TopNav(props: {
  address: string
  isDemo: boolean
  isConnecting: boolean
  connectError: string | null
  onConnect: () => void
  onUseDemo: () => void
}) {
  return (
    <header className="topnav">
      <div className="brand-lockup">
        <div className="brand-mark">
          <span></span>
          <span></span>
        </div>
        <div>
          <strong>Paperliquid</strong>
          <p>Hyperliquid-inspired perp practice, fully local.</p>
        </div>
      </div>

      <nav className="nav-links" aria-label="Primary">
        <NavLink to="/trade">Trade</NavLink>
        <NavLink to="/portfolio">Portfolio</NavLink>
      </nav>

      <div className="wallet-cluster">
        <div className="wallet-pill">
          <span className={`status-dot ${props.isDemo ? 'demo' : 'live'}`}></span>
          <strong>{formatAddress(props.address)}</strong>
          <small>{props.isDemo ? 'Local demo ledger' : 'Connected wallet ledger'}</small>
        </div>

        <button className="ghost-button" onClick={props.onUseDemo} type="button">
          Demo
        </button>
        <button className="primary-button" onClick={props.onConnect} type="button">
          {props.isConnecting ? 'Connecting...' : 'Connect Wallet'}
        </button>
      </div>

      {props.connectError ? <p className="topnav-error">{props.connectError}</p> : null}
    </header>
  )
}
