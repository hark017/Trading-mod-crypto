import type { Candle, MarginTier, Market, OrderBookSnapshot, RecentTrade } from '../types.ts'

const API_URL = 'https://api.hyperliquid.xyz/info'
const META_CACHE_TTL_MS = 60_000

type UniverseEntry = {
  name: string
  szDecimals: number
  maxLeverage: number
  marginTableId: number
  isDelisted?: boolean
  onlyIsolated?: boolean
}

type AssetCtx = {
  markPx?: string
  midPx?: string
  oraclePx?: string
  prevDayPx?: string
  dayNtlVlm?: string
  dayBaseVlm?: string
  openInterest?: string
  funding?: string
}

type MarginTierConfig = {
  lowerBound: string
  maxLeverage: number
}

type MetaResponse = {
  universe: UniverseEntry[]
  marginTables?: Array<[number, { marginTiers: MarginTierConfig[] }]>
}

type CachedMeta = {
  fetchedAt: number
  value: MetaResponse
}

let cachedMeta: CachedMeta | null = null

const parseNumber = (value: string | number | undefined) => {
  const parsed = typeof value === 'number' ? value : Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

async function hyperliquidInfo<T>(payload: Record<string, unknown>) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(`Hyperliquid request failed with ${response.status}`)
  }

  return (await response.json()) as T
}

async function getMeta() {
  if (cachedMeta && Date.now() - cachedMeta.fetchedAt < META_CACHE_TTL_MS) {
    return cachedMeta.value
  }

  const meta = await hyperliquidInfo<MetaResponse>({
    type: 'meta',
  })
  cachedMeta = {
    fetchedAt: Date.now(),
    value: meta,
  }
  return meta
}

export async function getMarkets(): Promise<Market[]> {
  const [meta, contexts] = await Promise.all([
    getMeta(),
    hyperliquidInfo<[{ universe: UniverseEntry[] }, AssetCtx[]]>({
      type: 'metaAndAssetCtxs',
    }),
  ])

  const [, assetCtxs] = contexts
  const marginTables = new Map(meta.marginTables ?? [])

  return meta.universe
    .map((asset, index) => {
      const ctx = assetCtxs[index]

      if (asset.isDelisted || !ctx) {
        return null
      }

      const markPx = parseNumber(ctx.markPx)
      const prevDayPx = parseNumber(ctx.prevDayPx)
      const dayChangePct = prevDayPx > 0 ? ((markPx - prevDayPx) / prevDayPx) * 100 : 0

      return {
        coin: asset.name,
        szDecimals: asset.szDecimals,
        maxLeverage: asset.maxLeverage,
        marginTableId: asset.marginTableId,
        marginTiers: buildMarginTiers(asset, marginTables),
        markPx,
        midPx: parseNumber(ctx.midPx),
        oraclePx: parseNumber(ctx.oraclePx),
        prevDayPx,
        dayChangePct,
        dayNtlVlm: parseNumber(ctx.dayNtlVlm),
        dayBaseVlm: parseNumber(ctx.dayBaseVlm),
        openInterest: parseNumber(ctx.openInterest),
        funding: parseNumber(ctx.funding),
      } satisfies Market
    })
    .filter((market): market is Market => market !== null)
    .sort((left, right) => right.dayNtlVlm - left.dayNtlVlm)
}

export async function getMarketByCoin(coin: string) {
  const markets = await getMarkets()
  return markets.find((market) => market.coin === coin.toUpperCase()) ?? null
}

export async function getCandles(coin: string, interval: string, lookback = 168) {
  const endTime = Date.now()
  const intervalMillis = getIntervalMillis(interval)
  const startTime = endTime - intervalMillis * lookback

  const candles = await hyperliquidInfo<
    Array<{
      t: number
      T: number
      s: string
      i: string
      o: string
      h: string
      l: string
      c: string
      v: string
      n: number
    }>
  >({
    type: 'candleSnapshot',
    req: {
      coin: coin.toUpperCase(),
      interval,
      startTime,
      endTime,
    },
  })

  return candles.map(
    (candle) =>
      ({
        ...candle,
        o: parseNumber(candle.o),
        h: parseNumber(candle.h),
        l: parseNumber(candle.l),
        c: parseNumber(candle.c),
        v: parseNumber(candle.v),
      }) satisfies Candle,
  )
}

export async function getOrderBook(coin: string): Promise<OrderBookSnapshot> {
  const snapshot = await hyperliquidInfo<{
    coin: string
    time: number
    levels: Array<Array<{ px: string; sz: string; n: number }>>
  }>({
    type: 'l2Book',
    coin: coin.toUpperCase(),
  })

  const bids = (snapshot.levels[0] ?? []).map((level) => ({
    px: parseNumber(level.px),
    sz: parseNumber(level.sz),
    orders: level.n,
  }))
  const asks = (snapshot.levels[1] ?? []).map((level) => ({
    px: parseNumber(level.px),
    sz: parseNumber(level.sz),
    orders: level.n,
  }))
  const bestBid = bids[0]?.px ?? 0
  const bestAsk = asks[0]?.px ?? 0
  const spread = bestAsk - bestBid
  const spreadPct = bestAsk > 0 ? (spread / bestAsk) * 100 : 0

  return {
    coin: snapshot.coin,
    time: snapshot.time,
    bids,
    asks,
    spread,
    spreadPct,
  }
}

export async function getRecentTrades(coin: string) {
  const trades = await hyperliquidInfo<
    Array<{
      coin: string
      side: 'B' | 'A'
      px: string
      sz: string
      time: number
      hash: string
      tid: number
    }>
  >({
    type: 'recentTrades',
    coin: coin.toUpperCase(),
  })

  return trades.map(
    (trade) =>
      ({
        ...trade,
        px: parseNumber(trade.px),
        sz: parseNumber(trade.sz),
      }) satisfies RecentTrade,
  )
}

function buildMarginTiers(
  asset: UniverseEntry,
  marginTables: Map<number, { marginTiers: MarginTierConfig[] }>,
) {
  const rawTiers =
    marginTables.get(asset.marginTableId)?.marginTiers ??
    [{ lowerBound: '0', maxLeverage: asset.maxLeverage }]

  let previousRate = 0
  let maintenanceDeduction = 0

  return rawTiers
    .map((tier, index) => {
      const lowerBound = parseNumber(tier.lowerBound)
      const maintenanceMarginRate = 1 / (2 * tier.maxLeverage)

      if (index > 0) {
        maintenanceDeduction += lowerBound * (maintenanceMarginRate - previousRate)
      }

      previousRate = maintenanceMarginRate

      return {
        lowerBound,
        maxLeverage: tier.maxLeverage,
        maintenanceMarginRate,
        maintenanceDeduction,
      } satisfies MarginTier
    })
    .sort((left, right) => left.lowerBound - right.lowerBound)
}

function getIntervalMillis(interval: string) {
  const map: Record<string, number> = {
    '1m': 60_000,
    '3m': 180_000,
    '5m': 300_000,
    '15m': 900_000,
    '30m': 1_800_000,
    '1h': 3_600_000,
    '2h': 7_200_000,
    '4h': 14_400_000,
    '8h': 28_800_000,
    '12h': 43_200_000,
    '1d': 86_400_000,
    '3d': 259_200_000,
    '1w': 604_800_000,
    '1M': 2_592_000_000,
  }

  return map[interval] ?? map['1h']
}
