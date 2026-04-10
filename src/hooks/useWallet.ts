import { useEffect, useState } from 'react'

const STORAGE_KEY = 'paper-trader.connected-wallet'

type EthereumProvider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>
  on(event: 'accountsChanged', listener: (accounts: string[]) => void): void
  removeListener(event: 'accountsChanged', listener: (accounts: string[]) => void): void
}

declare global {
  interface Window {
    ethereum?: EthereumProvider
  }
}

export function useWallet() {
  const [address, setAddress] = useState<string | null>(null)
  const [isConnecting, setIsConnecting] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function hydrateWallet() {
      if (!window.ethereum || window.localStorage.getItem(STORAGE_KEY) !== '1') {
        return
      }

      try {
        const accounts = (await window.ethereum.request({
          method: 'eth_accounts',
        })) as string[]

        if (!cancelled) {
          setAddress(accounts[0]?.toLowerCase() ?? null)
        }
      } catch {
        if (!cancelled) {
          setAddress(null)
        }
      }
    }

    void hydrateWallet()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!window.ethereum) {
      return
    }

    const handleAccountsChanged = (accounts: string[]) => {
      const nextAddress = accounts[0]?.toLowerCase() ?? null
      setAddress(nextAddress)

      if (nextAddress) {
        window.localStorage.setItem(STORAGE_KEY, '1')
      } else {
        window.localStorage.removeItem(STORAGE_KEY)
      }
    }

    window.ethereum.on('accountsChanged', handleAccountsChanged)
    return () => {
      window.ethereum?.removeListener('accountsChanged', handleAccountsChanged)
    }
  }, [])

  return {
    address,
    isConnecting,
    async connectInjected() {
      if (!window.ethereum) {
        throw new Error('No injected wallet found. Open MetaMask and try again.')
      }

      setIsConnecting(true)

      try {
        const accounts = (await window.ethereum.request({
          method: 'eth_requestAccounts',
        })) as string[]

        if (!accounts[0]) {
          throw new Error('No wallet account was returned.')
        }

        window.localStorage.setItem(STORAGE_KEY, '1')
        setAddress(accounts[0].toLowerCase())
      } finally {
        setIsConnecting(false)
      }
    },
    async disconnectInjected() {
      if (window.ethereum) {
        try {
          await window.ethereum.request({
            method: 'wallet_revokePermissions',
            params: [{ eth_accounts: {} }],
          })
        } catch {
          // Some injected wallets do not support explicit permission revocation.
        }
      }

      window.localStorage.removeItem(STORAGE_KEY)
      setAddress(null)
    },
  }
}
