import { useEffect, useState } from 'react'

const STORAGE_KEY = 'paper-trader.wallet-address'
const DEMO_ADDRESS = 'demo-trader'

type EthereumProvider = {
  request(args: { method: string }): Promise<unknown>
  on(event: 'accountsChanged', listener: (accounts: string[]) => void): void
  removeListener(event: 'accountsChanged', listener: (accounts: string[]) => void): void
}

declare global {
  interface Window {
    ethereum?: EthereumProvider
  }
}

export function useWallet() {
  const [address, setAddress] = useState(
    () => window.localStorage.getItem(STORAGE_KEY)?.toLowerCase() ?? DEMO_ADDRESS,
  )
  const [isConnecting, setIsConnecting] = useState(false)

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, address)
  }, [address])

  useEffect(() => {
    if (!window.ethereum) {
      return
    }

    const handleAccountsChanged = (accounts: string[]) => {
      setAddress(accounts[0]?.toLowerCase() ?? DEMO_ADDRESS)
    }

    window.ethereum.on('accountsChanged', handleAccountsChanged)
    return () => {
      window.ethereum?.removeListener('accountsChanged', handleAccountsChanged)
    }
  }, [])

  return {
    address,
    isConnecting,
    isDemo: address === DEMO_ADDRESS,
    async connectInjected() {
      if (!window.ethereum) {
        throw new Error('No injected wallet found. Open MetaMask or use the demo wallet.')
      }

      setIsConnecting(true)

      try {
        const accounts = (await window.ethereum.request({
          method: 'eth_requestAccounts',
        })) as string[]

        if (!accounts[0]) {
          throw new Error('No wallet account was returned.')
        }

        setAddress(accounts[0].toLowerCase())
      } finally {
        setIsConnecting(false)
      }
    },
    useDemoWallet() {
      setAddress(DEMO_ADDRESS)
    },
  }
}
