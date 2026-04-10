import { randomUUID } from 'node:crypto'

import { db } from './db.ts'
import { getMarketByCoin, getMarkets, getOrderBook } from './hyperliquid.ts'
import type { FillRecord, WalletSummary } from './types.ts'

const STARTING_BALANCE = 10_000
const TAKER_FEE_RATE = 0.000432
const SNAPSHOT_INTERVAL = 60_000

type WalletRow = {
  address: string
  cash_balance: number
  created_at: number
  updated_at: number
}

type PositionRow = {
  wallet_address: string
  coin: string
  size: number
  entry_price: number
  margin_used: number
  updated_at: number
}

type SnapshotRow = {
  created_at: number
  equity: number
}

const getWalletStatement = db.prepare<[string], WalletRow>(
  'SELECT * FROM wallets WHERE address = ?',
)
const insertWalletStatement = db.prepare(
  'INSERT INTO wallets (address, cash_balance, created_at, updated_at) VALUES (?, ?, ?, ?)',
)
const updateWalletStatement = db.prepare(
  'UPDATE wallets SET cash_balance = ?, updated_at = ? WHERE address = ?',
)
const getPositionsStatement = db.prepare<[string], PositionRow>(
  'SELECT * FROM positions WHERE wallet_address = ? ORDER BY updated_at DESC',
)
const getPositionStatement = db.prepare<[string, string], PositionRow>(
  'SELECT * FROM positions WHERE wallet_address = ? AND coin = ?',
)
const upsertPositionStatement = db.prepare(
  `INSERT INTO positions (wallet_address, coin, size, entry_price, margin_used, updated_at)
   VALUES (?, ?, ?, ?, ?, ?)
   ON CONFLICT(wallet_address, coin)
   DO UPDATE SET size = excluded.size,
                 entry_price = excluded.entry_price,
                 margin_used = excluded.margin_used,
                 updated_at = excluded.updated_at`,
)
const deletePositionStatement = db.prepare(
  'DELETE FROM positions WHERE wallet_address = ? AND coin = ?',
)
const insertFillStatement = db.prepare(
  `INSERT INTO fills (
      id, wallet_address, coin, side, size, price, notional, leverage, realized_pnl, fee, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
)
const getFillsStatement = db.prepare<[string], FillRecord>(
  'SELECT id, wallet_address as walletAddress, coin, side, size, price, notional, leverage, realized_pnl as realizedPnl, fee, created_at as createdAt FROM fills WHERE wallet_address = ? ORDER BY created_at DESC LIMIT 40',
)
const getRecentVolumeStatement = db.prepare<[string, number], { volume: number; fees: number }>(
  `SELECT
      COALESCE(SUM(notional), 0) AS volume,
      COALESCE(SUM(fee), 0) AS fees
    FROM fills
    WHERE wallet_address = ? AND created_at >= ?`,
)
const getSnapshotsStatement = db.prepare<[string], SnapshotRow>(
  'SELECT created_at, equity FROM equity_snapshots WHERE wallet_address = ? ORDER BY created_at ASC LIMIT 240',
)
const getLastSnapshotStatement = db.prepare<[string], SnapshotRow>(
  'SELECT created_at, equity FROM equity_snapshots WHERE wallet_address = ? ORDER BY created_at DESC LIMIT 1',
)
const insertSnapshotStatement = db.prepare(
  'INSERT INTO equity_snapshots (wallet_address, equity, created_at) VALUES (?, ?, ?)',
)
const clearWalletData = db.transaction((address: string) => {
  db.prepare('DELETE FROM positions WHERE wallet_address = ?').run(address)
  db.prepare('DELETE FROM fills WHERE wallet_address = ?').run(address)
  db.prepare('DELETE FROM equity_snapshots WHERE wallet_address = ?').run(address)
  const now = Date.now()
  db.prepare(
    'INSERT INTO wallets (address, cash_balance, created_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(address) DO UPDATE SET cash_balance = excluded.cash_balance, created_at = excluded.created_at, updated_at = excluded.updated_at',
  ).run(address, STARTING_BALANCE, now, now)
})

const saveTradeTransaction = db.transaction(
  (options: {
    address: string
    cashBalance: number
    position:
      | {
          coin: string
          size: number
          entryPrice: number
          marginUsed: number
        }
      | null
    fill: {
      coin: string
      side: 'buy' | 'sell'
      size: number
      price: number
      notional: number
      leverage: number
      realizedPnl: number
      fee: number
      createdAt: number
    }
  }) => {
    updateWalletStatement.run(options.cashBalance, options.fill.createdAt, options.address)

    if (options.position && Math.abs(options.position.size) > 0) {
      upsertPositionStatement.run(
        options.address,
        options.position.coin,
        options.position.size,
        options.position.entryPrice,
        options.position.marginUsed,
        options.fill.createdAt,
      )
    } else {
      deletePositionStatement.run(options.address, options.fill.coin)
    }

    insertFillStatement.run(
      randomUUID(),
      options.address,
      options.fill.coin,
      options.fill.side,
      options.fill.size,
      options.fill.price,
      options.fill.notional,
      options.fill.leverage,
      options.fill.realizedPnl,
      options.fill.fee,
      options.fill.createdAt,
    )
  },
)

function normalizeAddress(address: string) {
  return address.trim().toLowerCase()
}

function getOrCreateWallet(address: string) {
  const normalized = normalizeAddress(address)
  const existing = getWalletStatement.get(normalized)

  if (existing) {
    return existing
  }

  const now = Date.now()
  insertWalletStatement.run(normalized, STARTING_BALANCE, now, now)
  return getWalletStatement.get(normalized)!
}

function calculateExecutionPrice(levels: { px: number }[], side: 'buy' | 'sell') {
  const bestLevel = levels[0]

  if (!bestLevel) {
    throw new Error(`No ${side === 'buy' ? 'ask' : 'bid'} liquidity available`)
  }

  return bestLevel.px
}

export function resetWallet(address: string) {
  const normalized = normalizeAddress(address)
  clearWalletData(normalized)
  return normalized
}

export async function executePaperTrade(input: {
  address: string
  coin: string
  side: 'buy' | 'sell'
  size: number
  leverage: number
}) {
  const coin = input.coin.toUpperCase()
  const address = normalizeAddress(input.address)
  const wallet = getOrCreateWallet(address)
  const market = await getMarketByCoin(coin)

  if (!market) {
    throw new Error(`Unsupported market ${coin}`)
  }

  if (input.leverage <= 0 || input.leverage > market.maxLeverage) {
    throw new Error(`Leverage for ${coin} must be between 1 and ${market.maxLeverage}x`)
  }

  if (input.size <= 0) {
    throw new Error('Order size must be greater than 0')
  }

  const book = await getOrderBook(coin)
  const executionPrice =
    input.side === 'buy'
      ? calculateExecutionPrice(book.asks, input.side)
      : calculateExecutionPrice(book.bids, input.side)
  const existingPosition = getPositionStatement.get(address, coin)
  const signedOrderSize = input.side === 'buy' ? input.size : -input.size
  let cashBalance = wallet.cash_balance
  let nextPosition = existingPosition
    ? {
        coin,
        size: existingPosition.size,
        entryPrice: existingPosition.entry_price,
        marginUsed: existingPosition.margin_used,
      }
    : null
  let realizedPnl = 0
  let remainingToOpen = Math.abs(signedOrderSize)

  if (nextPosition && Math.sign(nextPosition.size) !== Math.sign(signedOrderSize)) {
    const closeSize = Math.min(Math.abs(nextPosition.size), remainingToOpen)
    const releasedMargin = nextPosition.marginUsed * (closeSize / Math.abs(nextPosition.size))
    const closeFee = closeSize * executionPrice * TAKER_FEE_RATE
    const positionDirection = Math.sign(nextPosition.size)
    const closePnl =
      positionDirection > 0
        ? closeSize * (executionPrice - nextPosition.entryPrice)
        : closeSize * (nextPosition.entryPrice - executionPrice)

    realizedPnl += closePnl
    cashBalance += releasedMargin + closePnl - closeFee
    remainingToOpen -= closeSize

    const leftoverSize = Math.abs(nextPosition.size) - closeSize

    if (leftoverSize <= 0) {
      nextPosition = null
    } else {
      nextPosition = {
        ...nextPosition,
        size: Math.sign(positionDirection) * leftoverSize,
        marginUsed: nextPosition.marginUsed - releasedMargin,
      }
    }
  }

  if (remainingToOpen > 0) {
    const openNotional = remainingToOpen * executionPrice
    const requiredMargin = openNotional / input.leverage
    const openFee = openNotional * TAKER_FEE_RATE

    if (cashBalance < requiredMargin + openFee) {
      throw new Error('Insufficient paper balance for this order')
    }

    cashBalance -= requiredMargin + openFee

    const signedOpenSize = Math.sign(signedOrderSize) * remainingToOpen

    if (nextPosition && Math.sign(nextPosition.size) === Math.sign(signedOpenSize)) {
      const existingSize = Math.abs(nextPosition.size)
      const combinedSize = existingSize + remainingToOpen
      nextPosition = {
        ...nextPosition,
        size: nextPosition.size + signedOpenSize,
        entryPrice:
          combinedSize > 0
            ? (existingSize * nextPosition.entryPrice + remainingToOpen * executionPrice) /
              combinedSize
            : executionPrice,
        marginUsed: nextPosition.marginUsed + requiredMargin,
      }
    } else {
      nextPosition = {
        coin,
        size: signedOpenSize,
        entryPrice: executionPrice,
        marginUsed: requiredMargin,
      }
    }

  }

  const totalNotional = input.size * executionPrice
  saveTradeTransaction({
    address,
    cashBalance,
    position: nextPosition,
    fill: {
      coin,
      side: input.side,
      size: input.size,
      price: executionPrice,
      notional: totalNotional,
      leverage: input.leverage,
      realizedPnl,
      fee: totalNotional * TAKER_FEE_RATE,
      createdAt: Date.now(),
    },
  })

  return {
    price: executionPrice,
    realizedPnl,
    fee: totalNotional * TAKER_FEE_RATE,
  }
}

export async function getWalletSummary(address: string): Promise<WalletSummary> {
  const normalized = getOrCreateWallet(address).address
  const wallet = getWalletStatement.get(normalized)!
  const positions = getPositionsStatement.all(normalized)
  const markets = await getMarkets()
  const marketMap = new Map(markets.map((market) => [market.coin, market]))

  const positionSummaries = positions.map((position) => {
    const market = marketMap.get(position.coin)
    const markPrice = market?.markPx ?? position.entry_price
    const notional = Math.abs(position.size) * markPrice
    const unrealizedPnl =
      position.size >= 0
        ? position.size * (markPrice - position.entry_price)
        : Math.abs(position.size) * (position.entry_price - markPrice)

    return {
      coin: position.coin,
      side: position.size >= 0 ? ('Long' as const) : ('Short' as const),
      size: Math.abs(position.size),
      entryPrice: position.entry_price,
      markPrice,
      notional,
      leverage: position.margin_used > 0 ? notional / position.margin_used : 0,
      marginUsed: position.margin_used,
      unrealizedPnl,
      roePct: position.margin_used > 0 ? (unrealizedPnl / position.margin_used) * 100 : 0,
    }
  })

  const usedMargin = positionSummaries.reduce((sum, position) => sum + position.marginUsed, 0)
  const openPnl = positionSummaries.reduce((sum, position) => sum + position.unrealizedPnl, 0)
  const exposure = positionSummaries.reduce((sum, position) => sum + position.notional, 0)
  const accountValue = wallet.cash_balance + usedMargin + openPnl
  const recentVolume = getRecentVolumeStatement.get(
    normalized,
    Date.now() - 14 * 24 * 60 * 60 * 1000,
  ) ?? { volume: 0, fees: 0 }

  maybeRecordSnapshot(normalized, accountValue)

  return {
    address: normalized,
    cashBalance: wallet.cash_balance,
    availableBalance: wallet.cash_balance,
    usedMargin,
    openPnl,
    accountValue,
    exposure,
    volume14d: recentVolume.volume,
    totalFeesPaid: recentVolume.fees,
    positions: positionSummaries,
    fills: getFillsStatement.all(normalized),
    equityHistory: getSnapshotsStatement.all(normalized).map((snapshot) => ({
      time: snapshot.created_at,
      equity: snapshot.equity,
    })),
  }
}

function maybeRecordSnapshot(address: string, equity: number) {
  const lastSnapshot = getLastSnapshotStatement.get(address)
  const now = Date.now()

  if (lastSnapshot && now - lastSnapshot.created_at < SNAPSHOT_INTERVAL) {
    return
  }

  insertSnapshotStatement.run(address, equity, now)
}
