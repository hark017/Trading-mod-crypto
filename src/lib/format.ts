export function formatCurrency(value: number, digits = 2) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatCompactCurrency(value: number) {
  return `${value < 0 ? '-' : ''}$${new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(Math.abs(value))}`
}

export function formatNumber(value: number, digits = 2) {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: digits,
  }).format(value)
}

export function formatPrice(value: number) {
  if (value >= 1000) {
    return value.toLocaleString('en-US', { maximumFractionDigits: 2 })
  }

  if (value >= 1) {
    return value.toFixed(3)
  }

  return value.toFixed(5)
}

export function formatPercent(value: number) {
  return `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`
}

export function formatAddress(address: string) {
  if (address === 'demo-trader') {
    return 'Demo Wallet'
  }

  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

export function formatRelativeTime(timestamp: number) {
  const deltaSeconds = Math.round((timestamp - Date.now()) / 1000)
  const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

  if (Math.abs(deltaSeconds) < 60) {
    return formatter.format(deltaSeconds, 'seconds')
  }

  const deltaMinutes = Math.round(deltaSeconds / 60)

  if (Math.abs(deltaMinutes) < 60) {
    return formatter.format(deltaMinutes, 'minutes')
  }

  const deltaHours = Math.round(deltaMinutes / 60)

  return formatter.format(deltaHours, 'hours')
}
