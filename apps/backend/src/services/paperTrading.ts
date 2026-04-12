import { randomUUID } from 'node:crypto'

import { db } from '../db.ts'
import { getMarketByCoin, getMarkets } from './hyperliquid.ts'
import type { AmountMode, FillRecord, MarginMode, Market, WalletSummary } from '../types.ts'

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
  leverage: number
  margin_mode: MarginMode
  updated_at: number
}

type SnapshotRow = {
  created_at: number
  equity: number
}

type FillInsert = {
  id: string
  walletAddress: string
  coin: string
  side: 'buy' | 'sell'
  marginMode: MarginMode
  eventType: 'trade' | 'liquidation'
  size: number
  price: number
  notional: number
  leverage: number
  realizedPnl: number
  fee: number
  createdAt: number
}

const getWalletStatement = db.prepare<[string], WalletRow>('SELECT * FROM wallets WHERE address = ?')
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
  `INSERT INTO positions (wallet_address, coin, size, entry_price, margin_used, leverage, margin_mode, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?)
   ON CONFLICT(wallet_address, coin)
   DO UPDATE SET size = excluded.size,
                 entry_price = excluded.entry_price,
                 margin_used = excluded.margin_used,
                 leverage = excluded.leverage,
                 margin_mode = excluded.margin_mode,
                 updated_at = excluded.updated_at`,
)
const deletePositionsForWalletStatement = db.prepare('DELETE FROM positions WHERE wallet_address = ?')
const deletePositionStatement = db.prepare(
  'DELETE FROM positions WHERE wallet_address = ? AND coin = ?',
)
const insertFillStatement = db.prepare(
  `INSERT INTO fills (
      id, wallet_address, coin, side, margin_mode, event_type, size, price, notional, leverage, realized_pnl, fee, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
)
const getFillsStatement = db.prepare<[string], FillRecord>(
  `SELECT
      id,
      wallet_address as walletAddress,
      coin,
      side,
      margin_mode as marginMode,
      event_type as eventType,
      size,
      price,
      notional,
      leverage,
      realized_pnl as realizedPnl,
      fee,
      created_at as createdAt
    FROM fills
    WHERE wallet_address = ?
    ORDER BY created_at DESC
    LIMIT 60`,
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
  deletePositionsForWalletStatement.run(address)
  db.prepare('DELETE FROM fills WHERE wallet_address = ?').run(address)
  db.prepare('DELETE FROM equity_snapshots WHERE wallet_address = ?').run(address)
  const now = Date.now()
  db.prepare(
    'INSERT INTO wallets (address, cash_balance, created_at, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(address) DO UPDATE SET cash_balance = excluded.cash_balance, created_at = excluded.created_at, updated_at = excluded.updated_at',
  ).run(address, STARTING_BALANCE, now, now)
})

const saveWalletMutation = db.transaction(
  (options: {
    address: string
    cashBalance: number
    position: PositionRow | null
    fill: FillInsert
  }) => {
    updateWalletStatement.run(options.cashBalance, options.fill.createdAt, options.address)

    if (options.position && Math.abs(options.position.size) > 0) {
      upsertPositionStatement.run(
        options.position.wallet_address,
        options.position.coin,
        options.position.size,
        options.position.entry_price,
        options.position.margin_used,
        options.position.leverage,
        options.position.margin_mode,
        options.position.updated_at,
      )
    } else {
      deletePositionStatement.run(options.address, options.fill.coin)
    }

    insertFillStatement.run(
      options.fill.id,
      options.fill.walletAddress,
      options.fill.coin,
      options.fill.side,
      options.fill.marginMode,
      options.fill.eventType,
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

const applyLiquidationsTransaction = db.transaction(
  (options: {
    address: string
    cashBalance: number
    remainingPositions: PositionRow[]
    fills: FillInsert[]
    updatedAt: number
  }) => {
    updateWalletStatement.run(options.cashBalance, options.updatedAt, options.address)
    deletePositionsForWalletStatement.run(options.address)

    for (const position of options.remainingPositions) {
      upsertPositionStatement.run(
        position.wallet_address,
        position.coin,
        position.size,
        position.entry_price,
        position.margin_used,
        position.leverage,
        position.margin_mode,
        position.updated_at,
      )
    }

    for (const fill of options.fills) {
      insertFillStatement.run(
        fill.id,
        fill.walletAddress,
        fill.coin,
        fill.side,
        fill.marginMode,
        fill.eventType,
        fill.size,
        fill.price,
        fill.notional,
        fill.leverage,
        fill.realizedPnl,
        fill.fee,
        fill.createdAt,
      )
    }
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

function getSignedOrderSize(side: 'buy' | 'sell', size: number) {
  return side === 'buy' ? size : -size
}

function calculateExecutionPrice(market: Market, side: 'buy' | 'sell') {
  return side === 'buy' ? market.markPx * 1.0002 : market.markPx * 0.9998
}

function roundSize(value: number, decimals: number) {
  return Number(value.toFixed(decimals))
}

function getUnrealizedPnl(position: PositionRow, markPrice: number) {
  return position.size >= 0
    ? Math.abs(position.size) * (markPrice - position.entry_price)
    : Math.abs(position.size) * (position.entry_price - markPrice)
}

function getNotional(position: PositionRow, markPrice: number) {
  return Math.abs(position.size) * markPrice
}

function getMaintenanceMargin(notional: number, market: Market) {
  const activeTier =
    [...market.marginTiers].reverse().find((tier) => notional >= tier.lowerBound) ??
    market.marginTiers[0]

  return Math.max(0, notional * activeTier.maintenanceMarginRate - activeTier.maintenanceDeduction)
}

function getEffectiveLeverage(size: number, markPrice: number, marginUsed: number) {
  if (marginUsed <= 0) {
    return 0
  }

  return (Math.abs(size) * markPrice) / marginUsed
}

function computeCrossOpenPnl(
  positions: PositionRow[],
  marketMap: Map<string, Market>,
  overrides = new Map<string, number>(),
) {
  return positions
    .filter((position) => position.margin_mode === 'cross')
    .reduce((sum, position) => {
      const market = marketMap.get(position.coin)

      if (!market) {
        return sum
      }

      return sum + getUnrealizedPnl(position, overrides.get(position.coin) ?? market.markPx)
    }, 0)
}

function buildPositionSummary(
  position: PositionRow,
  market: Market,
  wallet: WalletRow,
  allPositions: PositionRow[],
  marketMap: Map<string, Market>,
) {
  const markPrice = market.markPx
  const notional = getNotional(position, markPrice)
  const unrealizedPnl = getUnrealizedPnl(position, markPrice)
  const maintenanceMargin = getMaintenanceMargin(notional, market)
  const liquidationPrice = getLiquidationPrice(position, wallet, allPositions, marketMap)

  return {
    coin: position.coin,
    marginMode: position.margin_mode,
    side: position.size >= 0 ? ('Long' as const) : ('Short' as const),
    size: Math.abs(position.size),
    entryPrice: position.entry_price,
    markPrice,
    notional,
    leverage: getEffectiveLeverage(position.size, markPrice, position.margin_used),
    marginUsed: position.margin_used,
    maintenanceMargin,
    liquidationPrice,
    unrealizedPnl,
    roePct: position.margin_used > 0 ? (unrealizedPnl / position.margin_used) * 100 : 0,
  }
}

function getLiquidationPrice(
  target: PositionRow,
  wallet: WalletRow,
  positions: PositionRow[],
  marketMap: Map<string, Market>,
) {
  const market = marketMap.get(target.coin)

  if (!market) {
    return null
  }

  if (target.margin_mode === 'isolated') {
    return solveLiquidationPrice(target, (price) => {
      const notional = Math.abs(target.size) * price
      const maintenanceMargin = getMaintenanceMargin(notional, market)
      const equity = target.margin_used + getUnrealizedPnl(target, price)
      return equity - maintenanceMargin
    }, market.markPx)
  }

  const crossPositions = positions.filter((position) => position.margin_mode === 'cross')
  const otherCrossPositions = crossPositions.filter((position) => position.coin !== target.coin)
  const otherUpnl = otherCrossPositions.reduce((sum, position) => {
    const positionMarket = marketMap.get(position.coin)
    return positionMarket ? sum + getUnrealizedPnl(position, positionMarket.markPx) : sum
  }, 0)
  const otherMaintenance = otherCrossPositions.reduce((sum, position) => {
    const positionMarket = marketMap.get(position.coin)
    return positionMarket ? sum + getMaintenanceMargin(getNotional(position, positionMarket.markPx), positionMarket) : sum
  }, 0)
  const crossMargin = crossPositions.reduce((sum, position) => sum + position.margin_used, 0)

  return solveLiquidationPrice(target, (price) => {
    const targetNotional = Math.abs(target.size) * price
    const targetMaintenance = getMaintenanceMargin(targetNotional, market)
    const targetUpnl = getUnrealizedPnl(target, price)
    const equity = wallet.cash_balance + crossMargin + otherUpnl + targetUpnl
    return equity - (otherMaintenance + targetMaintenance)
  }, market.markPx)
}

function solveLiquidationPrice(
  position: PositionRow,
  distanceFromThreshold: (price: number) => number,
  currentPrice: number,
) {
  const side = Math.sign(position.size)
  const currentDistance = distanceFromThreshold(currentPrice)

  if (currentDistance <= 0) {
    return currentPrice
  }

  if (side > 0) {
    let low = 0
    let high = currentPrice

    if (distanceFromThreshold(low) > 0) {
      return null
    }

    for (let index = 0; index < 70; index += 1) {
      const mid = (low + high) / 2
      const distance = distanceFromThreshold(mid)

      if (distance <= 0) {
        low = mid
      } else {
        high = mid
      }
    }

    return high
  }

  let low = currentPrice
  let high = Math.max(position.entry_price * 1.5, currentPrice * 1.5, 1)

  while (distanceFromThreshold(high) > 0 && high < currentPrice * 100) {
    high *= 1.5
  }

  if (distanceFromThreshold(high) > 0) {
    return null
  }

  for (let index = 0; index < 70; index += 1) {
    const mid = (low + high) / 2
    const distance = distanceFromThreshold(mid)

    if (distance > 0) {
      low = mid
    } else {
      high = mid
    }
  }

  return high
}

function getAvailableCollateral(
  marginMode: MarginMode,
  cashBalance: number,
  positions: PositionRow[],
  marketMap: Map<string, Market>,
) {
  if (marginMode === 'isolated') {
    return cashBalance
  }

  return cashBalance + computeCrossOpenPnl(positions, marketMap)
}

async function settleLiquidations(address: string, marketMap: Map<string, Market>) {
  const wallet = getOrCreateWallet(address)
  const positions = getPositionsStatement.all(address)

  if (positions.length === 0) {
    return
  }

  let cashBalance = wallet.cash_balance
  let remainingPositions = [...positions]
  const fills: FillInsert[] = []
  const now = Date.now()

  for (const position of positions.filter((entry) => entry.margin_mode === 'isolated')) {
    const market = marketMap.get(position.coin)

    if (!market) {
      continue
    }

    const markPrice = market.markPx
    const notional = getNotional(position, markPrice)
    const maintenanceMargin = getMaintenanceMargin(notional, market)
    const equity = position.margin_used + getUnrealizedPnl(position, markPrice)

    if (equity > maintenanceMargin) {
      continue
    }

    remainingPositions = remainingPositions.filter((entry) => entry.coin !== position.coin)
    cashBalance += Math.max(0, equity)
    fills.push({
      id: randomUUID(),
      walletAddress: address,
      coin: position.coin,
      side: position.size > 0 ? 'sell' : 'buy',
      marginMode: position.margin_mode,
      eventType: 'liquidation',
      size: Math.abs(position.size),
      price: markPrice,
      notional,
      leverage: getEffectiveLeverage(position.size, markPrice, position.margin_used),
      realizedPnl: getUnrealizedPnl(position, markPrice),
      fee: 0,
      createdAt: now,
    })
  }

  const crossPositions = remainingPositions.filter((entry) => entry.margin_mode === 'cross')

  if (crossPositions.length > 0) {
    const crossOpenPnl = computeCrossOpenPnl(crossPositions, marketMap)
    const crossMarginUsed = crossPositions.reduce((sum, position) => sum + position.margin_used, 0)
    const maintenanceRequirement = crossPositions.reduce((sum, position) => {
      const market = marketMap.get(position.coin)
      return market ? sum + getMaintenanceMargin(getNotional(position, market.markPx), market) : sum
    }, 0)
    const crossAccountValue = cashBalance + crossMarginUsed + crossOpenPnl

    if (crossAccountValue <= maintenanceRequirement) {
      remainingPositions = remainingPositions.filter((entry) => entry.margin_mode !== 'cross')
      cashBalance = Math.max(0, crossAccountValue)

      for (const position of crossPositions) {
        const market = marketMap.get(position.coin)

        if (!market) {
          continue
        }

        fills.push({
          id: randomUUID(),
          walletAddress: address,
          coin: position.coin,
          side: position.size > 0 ? 'sell' : 'buy',
          marginMode: position.margin_mode,
          eventType: 'liquidation',
          size: Math.abs(position.size),
          price: market.markPx,
          notional: getNotional(position, market.markPx),
          leverage: getEffectiveLeverage(position.size, market.markPx, position.margin_used),
          realizedPnl: getUnrealizedPnl(position, market.markPx),
          fee: 0,
          createdAt: now,
        })
      }
    }
  }

  if (fills.length === 0) {
    return
  }

  applyLiquidationsTransaction({
    address,
    cashBalance,
    remainingPositions,
    fills,
    updatedAt: now,
  })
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
  amount: number
  amountMode: AmountMode
  leverage: number
  marginMode: MarginMode
}) {
  const coin = input.coin.toUpperCase()
  const address = normalizeAddress(input.address)
  const markets = await getMarkets()
  const marketMap = new Map(markets.map((market) => [market.coin, market]))

  await settleLiquidations(address, marketMap)

  const wallet = getOrCreateWallet(address)
  const market = marketMap.get(coin) ?? (await getMarketByCoin(coin))

  if (!market) {
    throw new Error(`Unsupported market ${coin}`)
  }

  if (input.leverage <= 0 || input.leverage > market.maxLeverage) {
    throw new Error(`Leverage for ${coin} must be between 1 and ${market.maxLeverage}x`)
  }

  if (input.amount <= 0) {
    throw new Error('Order amount must be greater than 0')
  }

  const executionPrice = calculateExecutionPrice(market, input.side)
  const requestedSize =
    input.amountMode === 'quote'
      ? roundSize(input.amount / executionPrice, market.szDecimals)
      : roundSize(input.amount, market.szDecimals)

  if (requestedSize <= 0) {
    throw new Error('Order amount is too small for this market')
  }

  const allPositions = getPositionsStatement.all(address)
  const existingPosition = getPositionStatement.get(address, coin)
  const signedOrderSize = getSignedOrderSize(input.side, requestedSize)
  let cashBalance = wallet.cash_balance
  let nextPosition = existingPosition ? { ...existingPosition } : null
  let realizedPnl = 0
  let totalFee = 0
  let remainingToOpen = Math.abs(signedOrderSize)

  if (
    existingPosition &&
    Math.sign(existingPosition.size) === Math.sign(signedOrderSize) &&
    existingPosition.margin_mode !== input.marginMode
  ) {
    throw new Error(`Close the existing ${existingPosition.margin_mode} position before switching margin mode.`)
  }

  if (nextPosition && Math.sign(nextPosition.size) !== Math.sign(signedOrderSize)) {
    const closeSize = Math.min(Math.abs(nextPosition.size), remainingToOpen)
    const releasedMargin = nextPosition.margin_used * (closeSize / Math.abs(nextPosition.size))
    const closePnl =
      nextPosition.size > 0
        ? closeSize * (executionPrice - nextPosition.entry_price)
        : closeSize * (nextPosition.entry_price - executionPrice)
    const closeFee = closeSize * executionPrice * TAKER_FEE_RATE

    realizedPnl += closePnl
    totalFee += closeFee
    cashBalance += releasedMargin + closePnl - closeFee
    remainingToOpen -= closeSize

    const leftoverSize = Math.abs(nextPosition.size) - closeSize

    if (leftoverSize <= 0) {
      nextPosition = null
    } else {
      nextPosition = {
        ...nextPosition,
        size: Math.sign(nextPosition.size) * leftoverSize,
        margin_used: nextPosition.margin_used - releasedMargin,
        leverage: getEffectiveLeverage(
          Math.sign(nextPosition.size) * leftoverSize,
          executionPrice,
          nextPosition.margin_used - releasedMargin,
        ),
      }
    }
  }

  if (remainingToOpen > 0) {
    const signedOpenSize = Math.sign(signedOrderSize) * remainingToOpen
    const openNotional = remainingToOpen * executionPrice
    const requiredMargin = openNotional / input.leverage
    const openFee = openNotional * TAKER_FEE_RATE
    const positionsForCollateral = allPositions
      .filter((position) => position.coin !== coin)
      .concat(nextPosition ? [nextPosition] : [])
    const availableCollateral = getAvailableCollateral(
      input.marginMode,
      cashBalance,
      positionsForCollateral,
      marketMap,
    )

    if (availableCollateral < requiredMargin + openFee) {
      throw new Error('Not enough margin available for this order')
    }

    cashBalance -= requiredMargin + openFee
    totalFee += openFee

    if (nextPosition && Math.sign(nextPosition.size) === Math.sign(signedOpenSize)) {
      const existingAbsSize = Math.abs(nextPosition.size)
      const combinedSize = existingAbsSize + remainingToOpen
      const combinedMargin = nextPosition.margin_used + requiredMargin
      nextPosition = {
        ...nextPosition,
        size: nextPosition.size + signedOpenSize,
        entry_price:
          combinedSize > 0
            ? (existingAbsSize * nextPosition.entry_price + remainingToOpen * executionPrice) / combinedSize
            : executionPrice,
        margin_used: combinedMargin,
        leverage: getEffectiveLeverage(nextPosition.size + signedOpenSize, executionPrice, combinedMargin),
        margin_mode: input.marginMode,
      }
    } else {
      nextPosition = {
        wallet_address: address,
        coin,
        size: signedOpenSize,
        entry_price: executionPrice,
        margin_used: requiredMargin,
        leverage: input.leverage,
        margin_mode: input.marginMode,
        updated_at: Date.now(),
      }
    }
  }

  const finalPosition = nextPosition
    ? {
        ...nextPosition,
        updated_at: Date.now(),
        leverage: getEffectiveLeverage(nextPosition.size, executionPrice, nextPosition.margin_used),
      }
    : null

  saveWalletMutation({
    address,
    cashBalance,
    position: finalPosition,
    fill: {
      id: randomUUID(),
      walletAddress: address,
      coin,
      side: input.side,
      marginMode: input.marginMode,
      eventType: 'trade',
      size: requestedSize,
      price: executionPrice,
      notional: requestedSize * executionPrice,
      leverage: input.leverage,
      realizedPnl,
      fee: totalFee,
      createdAt: Date.now(),
    },
  })

  return {
    price: executionPrice,
    realizedPnl,
    fee: totalFee,
  }
}

export async function getWalletSummary(address: string): Promise<WalletSummary> {
  const normalized = getOrCreateWallet(address).address
  const markets = await getMarkets()
  const marketMap = new Map(markets.map((market) => [market.coin, market]))

  await settleLiquidations(normalized, marketMap)

  const wallet = getWalletStatement.get(normalized)!
  const positions = getPositionsStatement.all(normalized)
  const positionSummaries = positions
    .map((position) => {
      const market = marketMap.get(position.coin)
      return market ? buildPositionSummary(position, market, wallet, positions, marketMap) : null
    })
    .filter((position): position is NonNullable<typeof position> => position !== null)

  const crossMarginUsed = positionSummaries
    .filter((position) => position.marginMode === 'cross')
    .reduce((sum, position) => sum + position.marginUsed, 0)
  const isolatedMarginUsed = positionSummaries
    .filter((position) => position.marginMode === 'isolated')
    .reduce((sum, position) => sum + position.marginUsed, 0)
  const openPnl = positionSummaries.reduce((sum, position) => sum + position.unrealizedPnl, 0)
  const crossOpenPnl = positionSummaries
    .filter((position) => position.marginMode === 'cross')
    .reduce((sum, position) => sum + position.unrealizedPnl, 0)
  const exposure = positionSummaries.reduce((sum, position) => sum + position.notional, 0)
  const accountValue = wallet.cash_balance + crossMarginUsed + isolatedMarginUsed + openPnl
  const recentVolume =
    getRecentVolumeStatement.get(normalized, Date.now() - 14 * 24 * 60 * 60 * 1000) ?? {
      volume: 0,
      fees: 0,
    }

  maybeRecordSnapshot(normalized, accountValue)

  return {
    address: normalized,
    cashBalance: wallet.cash_balance,
    availableBalance: Math.max(0, wallet.cash_balance + crossOpenPnl),
    usedMargin: crossMarginUsed + isolatedMarginUsed,
    crossMarginUsed,
    isolatedMarginUsed,
    openPnl,
    crossOpenPnl,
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
