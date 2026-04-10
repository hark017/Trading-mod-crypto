import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'

import { formatAddress } from '../lib/format.ts'

export function TopNav(props: {
  address: string | null
  isConnecting: boolean
  connectError: string | null
  onConnect: () => void
  onDisconnect: () => Promise<void>
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setIsMenuOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
    }
  }, [])

  const handleCopy = async () => {
    if (!props.address) {
      return
    }

    await window.navigator.clipboard.writeText(props.address)
    setIsMenuOpen(false)
  }

  const handleDisconnect = async () => {
    await props.onDisconnect()
    setIsMenuOpen(false)
  }

  return (
    <header className="topnav">
      <div className="brand-lockup">
        <div className="brand-mark">
          <span></span>
          <span></span>
        </div>
        <div>
          <strong>Paperliquid</strong>
          <p>Local Hyperliquid-style perp practice.</p>
        </div>
      </div>

      <nav className="nav-links" aria-label="Primary">
        <NavLink to="/trade">Trade</NavLink>
        <NavLink to="/portfolio">Portfolio</NavLink>
      </nav>

      <div className="wallet-anchor" ref={menuRef}>
        {props.address ? (
          <>
            <button className="wallet-trigger" onClick={() => setIsMenuOpen((open) => !open)} type="button">
              {formatAddress(props.address)}
              <span className="wallet-trigger-caret">{isMenuOpen ? '▴' : '▾'}</span>
            </button>
            {isMenuOpen ? (
              <div className="wallet-menu">
                <button onClick={() => void handleCopy()} type="button">
                  Copy address
                </button>
                <button onClick={() => void handleDisconnect()} type="button">
                  Disconnect
                </button>
              </div>
            ) : null}
          </>
        ) : (
          <button className="primary-button" onClick={props.onConnect} type="button">
            {props.isConnecting ? 'Connecting...' : 'Connect Wallet'}
          </button>
        )}
      </div>

      {props.connectError ? <p className="topnav-error">{props.connectError}</p> : null}
    </header>
  )
}
